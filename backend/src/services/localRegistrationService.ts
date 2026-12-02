import { createHash, randomBytes } from "node:crypto";
import { db } from "../db/database.js";
import { createUser } from "./userCodeService.js";
import { RegistrationError } from "./googleRegistrationService.js";

const SESSION_DURATION_DAYS = 30;

function sha256(value: string): string {
    return createHash("sha256").update(value).digest("hex");
}

export interface LocalRegistrationInput {
    deviceId: string;
    fullName: string;
    deviceName?: string;
}

export interface LocalRegistrationResult {
    user: {
        id: number;
        userCode: string;
        fullName: string;
    };
    sessionToken: string;
    expiresAt: string;
    isNewUser: boolean;
}

interface ExistingDeviceUser {
    id: number;
    user_code: string;
    status: "active" | "suspended" | "deleted";
    revoked_at: string | null;
}

export function registerLocally(
    input: LocalRegistrationInput
): LocalRegistrationResult {
    if (
        typeof input?.deviceId !== "string" ||
        input.deviceId.length < 16 ||
        input.deviceId.length > 256 ||
        input.deviceId.trim() !== input.deviceId
    ) {
        throw new RegistrationError("A valid device ID is required.", 400);
    }

    if (typeof input.fullName !== "string") {
        throw new RegistrationError("Full name is required.", 400);
    }

    const fullName = input.fullName.trim();
    if (fullName.length < 1 || fullName.length > 100) {
        throw new RegistrationError(
            "Full name must be between 1 and 100 characters.",
            400
        );
    }

    if (
        input.deviceName !== undefined &&
        (typeof input.deviceName !== "string" ||
            input.deviceName.length > 100)
    ) {
        throw new RegistrationError("Invalid device name.", 400);
    }

    const deviceIdHash = sha256(input.deviceId);
    const deviceName = input.deviceName?.trim() || null;

    const transaction = db.transaction((): LocalRegistrationResult => {
        const existing = db.prepare(`
            SELECT u.id, u.user_code, u.status, d.revoked_at
            FROM user_devices d
            JOIN users u ON u.id = d.user_id
            WHERE d.device_id_hash = ?
            LIMIT 1
        `).get(deviceIdHash) as ExistingDeviceUser | undefined;

        let userId: number;
        let userCode: string;
        let isNewUser: boolean;

        if (existing) {
            if (existing.status !== "active") {
                throw new RegistrationError(
                    "This account is unavailable.",
                    403
                );
            }

            if (existing.revoked_at !== null) {
                throw new RegistrationError(
                    "This device binding has been revoked. Request a device reset.",
                    403
                );
            }

            userId = existing.id;
            userCode = existing.user_code;
            isNewUser = false;

            db.prepare(`
                UPDATE user_devices
                SET device_name = ?,
                    last_seen_at = CURRENT_TIMESTAMP
                WHERE user_id = ?
            `).run(deviceName, userId);

            db.prepare(`
                UPDATE users
                SET full_name = ?
                WHERE id = ?
            `).run(fullName, userId);
        } else {
            const createdUser = createUser(fullName);

            userId = createdUser.id;
            userCode = createdUser.user_code;
            isNewUser = true;

            db.prepare(`
                INSERT INTO user_devices (
                    user_id,
                    device_id_hash,
                    device_name,
                    last_seen_at
                )
                VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            `).run(userId, deviceIdHash, deviceName);
        }

        const sessionToken = randomBytes(32).toString("base64url");
        const tokenHash = sha256(sessionToken);
        const expiresAt = new Date(
            Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
        ).toISOString();

        db.prepare(`
            INSERT INTO user_sessions (user_id, token_hash, expires_at)
            VALUES (?, ?, ?)
        `).run(userId, tokenHash, expiresAt);

        return {
            user: {
                id: userId,
                userCode,
                fullName
            },
            sessionToken,
            expiresAt,
            isNewUser
        };
    });

    try {
        return transaction();
    } catch (error) {
        if (error instanceof RegistrationError) {
            throw error;
        }

        console.error("Local registration failed:", error);

        throw new RegistrationError(
            "Unable to complete local registration. Please try again.",
            500
        );
    }
}
