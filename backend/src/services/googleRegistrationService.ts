import { createHash, randomBytes } from "node:crypto";
import { db } from "../db/database.js";
import { createUser } from "./userCodeService.js";
import { verifyGoogleIdToken } from "./googleAuthService.js";

const SESSION_DURATION_DAYS = 30;

export interface GoogleRegistrationInput {
    idToken: string;
    deviceId: string;
    deviceName?: string;
}

export interface GoogleRegistrationResult {
    user: {
        id: number;
        userCode: string;
        email: string;
        name: string | null;
        picture: string | null;
    };
    sessionToken: string;
    expiresAt: string;
    isNewUser: boolean;
}

export class RegistrationError extends Error {
    constructor(
        message: string,
        public readonly statusCode: number
    ) {
        super(message);
        this.name = "RegistrationError";
    }
}

function sha256(value: string): string {
    return createHash("sha256").update(value).digest("hex");
}

interface ExistingProvider {
    user_id: number;
}

interface ExistingUser {
    id: number;
    user_code: string;
    status: "active" | "suspended" | "deleted";
}

interface ExistingDevice {
    device_id_hash: string;
    revoked_at: string | null;
}

function createSession(
    userId: number,
    deviceIdHash: string,
    deviceName: string | null
): { sessionToken: string; expiresAt: string } {
    const sessionToken = randomBytes(32).toString("base64url");
    const tokenHash = sha256(sessionToken);
    const expiresAt = new Date(
        Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();

    const device = db.prepare(`
        SELECT device_id_hash, revoked_at
        FROM user_devices
        WHERE user_id = ?
    `).get(userId) as ExistingDevice | undefined;

    if (device) {
        if (device.revoked_at !== null) {
            throw new RegistrationError(
                "This device binding has been revoked. Request a device reset.",
                403
            );
        }

        if (device.device_id_hash !== deviceIdHash) {
            throw new RegistrationError(
                "This account is already bound to another device.",
                409
            );
        }

        db.prepare(`
            UPDATE user_devices
            SET device_name = ?,
                last_seen_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
        `).run(deviceName, userId);
    } else {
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

    db.prepare(`
        INSERT INTO user_sessions (user_id, token_hash, expires_at)
        VALUES (?, ?, ?)
    `).run(userId, tokenHash, expiresAt);

    return { sessionToken, expiresAt };
}

export async function registerWithGoogle(
    input: GoogleRegistrationInput
): Promise<GoogleRegistrationResult> {
    if (
        typeof input?.idToken !== "string" ||
        !input.idToken.trim()
    ) {
        throw new RegistrationError("Google ID token is required.", 400);
    }

    if (
        typeof input.deviceId !== "string" ||
        input.deviceId.length < 16 ||
        input.deviceId.length > 256 ||
        input.deviceId.trim() !== input.deviceId
    ) {
        throw new RegistrationError("A valid device ID is required.", 400);
    }

    if (
        input.deviceName !== undefined &&
        (typeof input.deviceName !== "string" ||
            input.deviceName.length > 100)
    ) {
        throw new RegistrationError("Invalid device name.", 400);
    }

    let identity;

    try {
        identity = await verifyGoogleIdToken(input.idToken);
    } catch {
        throw new RegistrationError(
            "Google authentication failed. Please sign in again.",
            401
        );
    }

    const deviceIdHash = sha256(input.deviceId);
    const deviceName = input.deviceName?.trim() || null;

    const transaction = db.transaction(() => {
        const existingProvider = db.prepare(`
            SELECT user_id
            FROM user_auth_providers
            WHERE provider = 'google' AND provider_user_id = ?
        `).get(identity.providerUserId) as ExistingProvider | undefined;

        let user: ExistingUser;
        let isNewUser = false;

        if (existingProvider) {
            const existingUser = db.prepare(`
                SELECT id, user_code, status
                FROM users
                WHERE id = ?
            `).get(existingProvider.user_id) as ExistingUser | undefined;

            if (!existingUser || existingUser.status !== "active") {
                throw new RegistrationError(
                    "This account is unavailable.",
                    403
                );
            }

            user = existingUser;
        } else {
            const createdUser = createUser();

            db.prepare(`
                INSERT INTO user_auth_providers (
                    user_id,
                    provider,
                    provider_user_id
                )
                VALUES (?, 'google', ?)
            `).run(createdUser.id, identity.providerUserId);

            user = {
                id: createdUser.id,
                user_code: createdUser.user_code,
                status: "active"
            };

            isNewUser = true;
        }

        const session = createSession(
            user.id,
            deviceIdHash,
            deviceName
        );

        return {
            user: {
                id: user.id,
                userCode: user.user_code,
                email: identity.email,
                name: identity.name,
                picture: identity.picture
            },
            sessionToken: session.sessionToken,
            expiresAt: session.expiresAt,
            isNewUser
        };
    });

    try {
        return transaction();
    } catch (error) {
        if (error instanceof RegistrationError) {
            throw error;
        }

        throw new RegistrationError(
            "Unable to complete registration. Please try again.",
            500
        );
    }
}
