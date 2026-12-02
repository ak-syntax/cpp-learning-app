import { Router, type Request, type Response } from "express";
import {
    registerWithGoogle,
    RegistrationError
} from "../services/googleRegistrationService.js";
import { registerLocally } from "../services/localRegistrationService.js";
import { createHash } from "node:crypto";
import { db } from "../db/database.js";

const router = Router();

router.post("/session", (req: Request, res: Response) => {
    try {
        const { sessionToken, deviceId } = req.body ?? {};

        if (
            typeof sessionToken !== "string" ||
            !sessionToken.trim() ||
            typeof deviceId !== "string" ||
            deviceId.length < 16 ||
            deviceId.length > 256
        ) {
            res.status(400).json({
                error: "A valid session token and device ID are required."
            });
            return;
        }

        const tokenHash = createHash("sha256")
            .update(sessionToken)
            .digest("hex");

        const deviceIdHash = createHash("sha256")
            .update(deviceId)
            .digest("hex");

        const user = db.prepare(`
            SELECT u.id, u.user_code, u.full_name
            FROM user_sessions s
            JOIN users u ON u.id = s.user_id
            JOIN user_devices d ON d.user_id = u.id
            WHERE s.token_hash = ?
              AND s.revoked_at IS NULL
              AND julianday(s.expires_at) > julianday('now')
              AND u.status = 'active'
              AND d.device_id_hash = ?
              AND d.revoked_at IS NULL
            LIMIT 1
        `).get(tokenHash, deviceIdHash) as
            | {
                id: number;
                user_code: string;
                full_name: string | null;
            }
            | undefined;

        if (!user) {
            res.status(401).json({
                error: "Your session is invalid or expired. Please register again."
            });
            return;
        }

        res.json({
            valid: true,
            user: {
                id: user.id,
                userCode: user.user_code,
                fullName: user.full_name
            }
        });
    } catch (error) {
        console.error("Session validation error:", error);

        res.status(500).json({
            error: "Unable to validate your session."
        });
    }
});

router.post("/logout", (req: Request, res: Response) => {
    try {
        const { sessionToken, deviceId } = req.body ?? {};

        if (
            typeof sessionToken !== "string" ||
            !sessionToken.trim() ||
            typeof deviceId !== "string" ||
            deviceId.length < 16 ||
            deviceId.length > 256
        ) {
            res.status(400).json({
                error: "A valid session token and device ID are required."
            });
            return;
        }

        const tokenHash = createHash("sha256")
            .update(sessionToken)
            .digest("hex");
        const deviceIdHash = createHash("sha256")
            .update(deviceId)
            .digest("hex");

        const result = db.prepare(`
            UPDATE user_sessions
            SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP)
            WHERE token_hash = ?
              AND user_id = (
                  SELECT user_id
                  FROM user_devices
                  WHERE device_id_hash = ?
                    AND revoked_at IS NULL
              )
        `).run(tokenHash, deviceIdHash);

        if (result.changes === 0) {
            res.status(401).json({
                error: "The current session could not be found."
            });
            return;
        }

        res.status(204).end();
    } catch (error) {
        console.error("Session revocation error:", error);

        res.status(500).json({
            error: "Unable to log out."
        });
    }
});

router.post("/local", (req: Request, res: Response) => {
    try {
        const { deviceId, deviceName, fullName } = req.body ?? {};

        if (typeof deviceId !== "string") {
            res.status(400).json({
                error: "Device ID is required."
            });
            return;
        }

        if (
            deviceName !== undefined &&
            typeof deviceName !== "string"
        ) {
            res.status(400).json({
                error: "Device name must be a string."
            });
            return;
        }

        const result = registerLocally({
            deviceId,
            deviceName,
            fullName
        });

        res.status(result.isNewUser ? 201 : 200).json(result);
    } catch (error) {
        if (error instanceof RegistrationError) {
            res.status(error.statusCode).json({
                error: error.message
            });
            return;
        }

        console.error("Local registration route error:", error);

        res.status(500).json({
            error: "An unexpected registration error occurred."
        });
    }
});

router.post("/google", async (req: Request, res: Response) => {
    try {
        const { idToken, deviceId, deviceName } = req.body ?? {};

        if (
            typeof idToken !== "string" ||
            typeof deviceId !== "string"
        ) {
            res.status(400).json({
                error: "Google ID token and device ID are required."
            });
            return;
        }

        if (
            deviceName !== undefined &&
            typeof deviceName !== "string"
        ) {
            res.status(400).json({
                error: "Device name must be a string."
            });
            return;
        }

        const result = await registerWithGoogle({
            idToken,
            deviceId,
            deviceName
        });

        res.status(result.isNewUser ? 201 : 200).json(result);
    } catch (error) {
        if (error instanceof RegistrationError) {
            res.status(error.statusCode).json({
                error: error.message
            });
            return;
        }

        console.error("Google authentication route error:", error);

        res.status(500).json({
            error: "An unexpected authentication error occurred."
        });
    }
});

export default router;
