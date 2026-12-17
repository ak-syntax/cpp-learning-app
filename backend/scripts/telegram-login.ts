import "dotenv/config";
import { createCipheriv, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { TelegramClient } from "teleproto";
import { StringSession } from "teleproto/sessions";

const apiId = Number(process.env.TELEGRAM_API_ID);
const apiHash = process.env.TELEGRAM_API_HASH;
const keyText = process.env.TELEGRAM_SESSION_ENCRYPTION_KEY;
if (!Number.isInteger(apiId) || !apiHash || !keyText) throw new Error("Set TELEGRAM_API_ID, TELEGRAM_API_HASH, and TELEGRAM_SESSION_ENCRYPTION_KEY in backend/.env first.");
const key = Buffer.from(keyText, "base64");
if (key.length !== 32) throw new Error("TELEGRAM_SESSION_ENCRYPTION_KEY must be base64 for exactly 32 random bytes.");

const rl = createInterface({ input, output });
const ask = (label: string) => rl.question(label);
const client = new TelegramClient(new StringSession(""), apiId, apiHash, { connectionRetries: 5 });
try {
    await client.start({
        phoneNumber: () => ask("Dedicated Telegram account phone number: "),
        phoneCode: () => ask("Telegram login code: "),
        password: () => ask("Telegram two-step verification password (if enabled): "),
        onError: error => { console.error("Telegram sign-in failed:", error.message); }
    });
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(client.session.save(), "utf8"), cipher.final()]);
    const target = path.resolve(process.env.TELEGRAM_SESSION_FILE || "storage/telegram-session.enc");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, `${iv.toString("base64")}.${cipher.getAuthTag().toString("base64")}.${encrypted.toString("base64")}\n`, { mode: 0o600 });
    console.log("Encrypted Telegram user session saved locally.");
} finally { rl.close(); await client.disconnect(); }
