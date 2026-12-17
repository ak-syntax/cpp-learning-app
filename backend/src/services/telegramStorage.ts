import { createDecipheriv, createHmac, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { TelegramClient } from "teleproto";
import { StringSession } from "teleproto/sessions";

let clientPromise: Promise<TelegramClient> | undefined;
const sessionPath = path.resolve(process.env.TELEGRAM_SESSION_FILE || "storage/telegram-session.enc");

function readSession(): string {
    const keyText = process.env.TELEGRAM_SESSION_ENCRYPTION_KEY;
    if (!keyText) throw new Error("Telegram storage is not configured.");
    const key = Buffer.from(keyText, "base64");
    if (key.length !== 32) throw new Error("Telegram session encryption key must be 32 bytes (base64).");
    const [ivText, tagText, dataText] = fs.readFileSync(sessionPath, "utf8").trim().split(".");
    if (!ivText || !tagText || !dataText) throw new Error("Encrypted Telegram session file is invalid.");
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivText, "base64"));
    decipher.setAuthTag(Buffer.from(tagText, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(dataText, "base64")), decipher.final()]).toString("utf8");
}

export async function getTelegramClient(): Promise<TelegramClient> {
    if (!clientPromise) clientPromise = (async () => {
        const apiId = Number(process.env.TELEGRAM_API_ID);
        const apiHash = process.env.TELEGRAM_API_HASH;
        if (!Number.isInteger(apiId) || !apiHash) throw new Error("Telegram API ID and hash are not configured.");
        const client = new TelegramClient(new StringSession(readSession()), apiId, apiHash, { connectionRetries: 5 });
        await client.connect();
        if (!(await client.checkAuthorization())) throw new Error("Telegram account session is not authorized; run telegram:login.");
        return client;
    })().catch(error => { clientPromise = undefined; throw error; });
    return clientPromise;
}

let channelPeer: unknown;
export async function telegramChannel(): Promise<unknown> {
    if (channelPeer) return channelPeer;
    const configured = process.env.TELEGRAM_PRIVATE_CHANNEL_ID;
    if (!configured || !/^-100\d+$/.test(configured)) throw new Error("Set TELEGRAM_PRIVATE_CHANNEL_ID to the private channel's -100… ID.");
    const client = await getTelegramClient();
    for await (const dialog of client.iterDialogs({ limit: 5000 })) {
        if (dialog.isChannel && String(dialog.id) === configured) {
            channelPeer = dialog.inputEntity;
            return channelPeer;
        }
    }
    throw new Error("Private video channel is not present in this account's Telegram dialogs; open it with the configured account first.");
}

export function signedPlaybackToken(payload: { videoId: string; lessonId: number; userId: number; sessionId: number; expires: number }): string {
    const secret = process.env.VIDEO_PLAYBACK_SECRET;
    if (!secret || secret.length < 32) throw new Error("VIDEO_PLAYBACK_SECRET must be configured with at least 32 characters.");
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = createHmac("sha256", secret).update(body).digest("base64url");
    return `${body}.${signature}`;
}

export function verifyPlaybackToken(token: string): { videoId: string; lessonId: number; userId: number; sessionId: number; expires: number } | null {
    const secret = process.env.VIDEO_PLAYBACK_SECRET;
    const [body, signature] = token.split(".");
    if (!secret || !body || !signature) return null;
    const expected = createHmac("sha256", secret).update(body).digest("base64url");
    const a = Buffer.from(signature); const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    try {
        const value = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
        if (typeof value.videoId !== "string" || !Number.isInteger(value.lessonId) || !Number.isInteger(value.userId) || !Number.isInteger(value.sessionId) || value.expires < Date.now()) return null;
        return value;
    } catch { return null; }
}
