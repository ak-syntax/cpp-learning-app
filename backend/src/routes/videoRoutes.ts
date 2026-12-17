import { Router, type Request, type Response } from "express";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { CustomFile } from "teleproto/client/uploads";
import { db } from "../db/database.js";
import { getLesson } from "../services/lessonStorage.js";
import { getTelegramClient, signedPlaybackToken, telegramChannel, verifyPlaybackToken } from "../services/telegramStorage.js";

const router = Router();
const uploadDir = path.resolve("storage/video-upload-tmp");
fs.mkdirSync(uploadDir, { recursive: true });

function adminTokenValid(token: string): boolean {
    const secret = process.env.ADMIN_VIDEO_SESSION_SECRET;
    const [payload, signature] = token.split(".");
    if (!secret || !payload || !signature) return false;
    const expected = createHmac("sha256", secret).update(payload).digest("base64url");
    const a = Buffer.from(signature); const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
    try { return JSON.parse(Buffer.from(payload, "base64url").toString()).exp > Date.now(); } catch { return false; }
}

function requireAdmin(req: Request, res: Response): boolean {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
    if (adminTokenValid(token)) return true;
    res.status(401).json({ error: "Admin video authorization required." });
    return false;
}

function nodeHasVideo(value: any, id: string): boolean {
    if (!value || typeof value !== "object") return false;
    if (value.type === "videoBlock" && value.attrs?.videoId === id) return true;
    return Array.isArray(value.content) && value.content.some((child: any) => nodeHasVideo(child, id));
}

router.post("/admin/session", (req, res) => {
    const pass = req.body?.password;
    const expected = process.env.ADMIN_VIDEO_PASSWORD;
    if (typeof pass !== "string" || !expected || pass.length !== expected.length || !timingSafeEqual(Buffer.from(pass), Buffer.from(expected)))
        return res.status(401).json({ error: "Invalid Admin password." });
    const secret = process.env.ADMIN_VIDEO_SESSION_SECRET;
    if (!secret || secret.length < 32) return res.status(503).json({ error: "Admin video session secret is not configured." });
    const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 30 * 60_000 })).toString("base64url");
    const signature = createHmac("sha256", secret).update(payload).digest("base64url");
    return res.json({ token: `${payload}.${signature}`, expiresIn: 1800 });
});

router.post("/upload", async (req, res) => {
    if (!requireAdmin(req, res)) return;
    const fileName = decodeURIComponent(req.header("x-video-filename") || "video.mp4").replace(/[\\/\0]/g, "_").slice(0, 180);
    const mime = req.header("content-type") || "application/octet-stream";
    const ext = path.extname(fileName).toLowerCase();
    const mimeByExt: Record<string, string> = { ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".m4v": "video/x-m4v" };
    if (!mimeByExt[ext] || (mime !== "application/octet-stream" && mime !== mimeByExt[ext])) return res.status(415).json({ error: "Upload a supported MP4, WebM, MOV, or M4V video." });
    const client = await getTelegramClient().catch(error => { console.error("Telegram connection unavailable:", error instanceof Error ? error.message : "error"); return null; });
    if (!client) return res.status(503).json({ error: "Telegram video storage is not available." });
    const maxParts = Number(await (client as any)._files.maxUploadParts());
    const maxBytes = Number.isFinite(maxParts) && maxParts > 0 ? maxParts * 512 * 1024 : 0;
    const size = Number(req.header("content-length"));
    if (!Number.isSafeInteger(size) || size <= 0 || (maxBytes > 0 && size > maxBytes)) return res.status(413).json({ error: "The file exceeds Telegram's current upload limit or has no valid size." });
    const tmp = path.join(uploadDir, `${randomUUID()}${ext}`);
    try {
        await pipeline(req, fs.createWriteStream(tmp, { flags: "wx" }));
        const sig = Buffer.alloc(16);
        const fd = fs.openSync(tmp, "r"); fs.readSync(fd, sig, 0, sig.length, 0); fs.closeSync(fd);
        const valid = ext === ".mp4" || ext === ".m4v" ? sig.toString("ascii", 4, 8) === "ftyp" : ext === ".webm" ? sig.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) : sig.toString("ascii", 4, 8) === "ftyp";
        if (!valid) return res.status(415).json({ error: "The uploaded file signature does not match a supported video." });
        const message = await client.sendFile(await telegramChannel() as any, { file: new CustomFile(fileName, size, tmp), forceDocument: true, supportsStreaming: ext === ".mp4" || ext === ".m4v", workers: 4 });
        const document = (message.media as any)?.document;
        if (!document) throw new Error("Telegram did not return uploaded document metadata.");
        const id = randomUUID();
        db.prepare(`INSERT INTO video_assets(id,telegram_message_id,telegram_document_id,telegram_access_hash,telegram_file_reference,size_bytes,mime_type,filename)
            VALUES(?,?,?,?,?,?,?,?)`).run(id, message.id, String(document.id), String(document.accessHash), Buffer.from(document.fileReference).toString("base64"), size, mimeByExt[ext], fileName);
        return res.status(201).json({ id, filename: fileName, sizeBytes: size, mimeType: mimeByExt[ext] });
    } catch (error) {
        console.error("Video upload failed:", error instanceof Error ? error.message : "unknown error");
        return res.status(502).json({ error: "Video could not be uploaded to storage." });
    } finally { fs.rmSync(tmp, { force: true }); }
});

router.get("/metadata/:id", (req, res) => {
    if (!requireAdmin(req, res)) return;
    const row = db.prepare("SELECT id, filename, size_bytes AS sizeBytes, mime_type AS mimeType, created_at AS createdAt FROM video_assets WHERE id=?").get(req.params.id);
    if (!row) return res.status(404).json({ error: "Video not found." });
    return res.json(row);
});

router.get("/availability/:id", async (req, res) => {
    if (!requireAdmin(req, res)) return;
    const row = db.prepare("SELECT telegram_message_id, telegram_document_id FROM video_assets WHERE id=?").get(req.params.id) as { telegram_message_id: number; telegram_document_id: string } | undefined;
    if (!row) return res.json({ available: false });
    try { const client = await getTelegramClient(); const messages = await client.getMessages(await telegramChannel() as any, { ids: [row.telegram_message_id] }); const document = (messages[0]?.media as any)?.document; return res.json({ available: Boolean(document && String(document.id) === row.telegram_document_id) }); }
    catch { return res.status(503).json({ available: false, error: "Telegram storage is unavailable." }); }
});

router.post("/admin/playback/:id", (req, res) => {
    if (!requireAdmin(req, res)) return;
    const row = db.prepare("SELECT mime_type AS mimeType FROM video_assets WHERE id=?").get(req.params.id) as { mimeType: string } | undefined;
    if (!row) return res.status(404).json({ error: "Video not found." });
    const token = signedPlaybackToken({ videoId: req.params.id, lessonId: 0, userId: -1, sessionId: 0, expires: Date.now() + 5 * 60_000 });
    return res.json({ url: `/api/videos/stream/${token}?type=${encodeURIComponent(row.mimeType)}` });
});

router.delete("/:id", async (req, res) => {
    if (!requireAdmin(req, res)) return;
    const row = db.prepare("SELECT telegram_message_id FROM video_assets WHERE id=?").get(req.params.id) as { telegram_message_id: number } | undefined;
    if (!row) return res.status(404).json({ error: "Video not found." });
    try { const client = await getTelegramClient(); await client.deleteMessages(await telegramChannel() as any, [row.telegram_message_id], { revoke: true }); db.prepare("DELETE FROM video_assets WHERE id=?").run(req.params.id); return res.status(204).end(); }
    catch { return res.status(502).json({ error: "Video could not be deleted from Telegram." }); }
});

router.post("/playback/:lessonId/:id", (req, res) => {
    const lessonId = Number(req.params.lessonId);
    const videoId = req.params.id;
    const lesson = Number.isInteger(lessonId) ? getLesson(lessonId) : null;
    if (!lesson || !nodeHasVideo(lesson.content, videoId)) return res.status(403).json({ error: "This video is not available in that lesson." });
    const row = db.prepare("SELECT mime_type AS mimeType FROM video_assets WHERE id=?").get(videoId) as { mimeType: string } | undefined;
    if (!row) return res.status(404).json({ error: "Video not found." });
    const token = signedPlaybackToken({ videoId, lessonId, userId: -1, sessionId: 0, expires: Date.now() + 4 * 60 * 60_000 });
    return res.json({ url: `/api/videos/stream/${token}?type=${encodeURIComponent(row.mimeType)}`, expiresIn: 14400 });
});

router.get("/stream/:token", async (req, res) => {
    const claims = verifyPlaybackToken(req.params.token);
    if (!claims) return res.status(401).end();
    const lesson = getLesson(claims.lessonId);
    if (claims.lessonId !== 0 && (!lesson || !nodeHasVideo(lesson.content, claims.videoId))) return res.status(403).end();
    const row = db.prepare("SELECT telegram_message_id AS messageId, telegram_document_id AS documentId, size_bytes AS sizeBytes, mime_type AS mimeType FROM video_assets WHERE id=?").get(claims.videoId) as { messageId: number; documentId: string; sizeBytes: number; mimeType: string } | undefined;
    if (!row) return res.status(404).end();
    const range = req.header("range");
    let start = 0; let end = row.sizeBytes - 1;
    if (range) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (!match || (!match[1] && !match[2])) { res.setHeader("Content-Range", `bytes */${row.sizeBytes}`); return res.status(416).end(); }
        if (!match[1]) { const suffix = Number(match[2]); start = Math.max(0, row.sizeBytes - suffix); }
        else { start = Number(match[1]); if (match[2]) end = Number(match[2]); }
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= row.sizeBytes || end < start) { res.setHeader("Content-Range", `bytes */${row.sizeBytes}`); return res.status(416).end(); }
        end = Math.min(end, row.sizeBytes - 1);
    }
    const length = end - start + 1;
    res.status(range ? 206 : 200);
    res.setHeader("Content-Type", row.mimeType); res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Length", String(length)); res.setHeader("Cache-Control", "private, no-store");
    if (range) res.setHeader("Content-Range", `bytes ${start}-${end}/${row.sizeBytes}`);
    const abort = new AbortController();
    res.on("close", () => { if (!res.writableEnded) abort.abort(); });
    try {
        const client = await getTelegramClient();
        const messages = await client.getMessages(await telegramChannel() as any, { ids: [row.messageId] });
        const message: any = messages[0];
        const document = message?.media?.document;
        if (!document || String(document.id) !== row.documentId) return res.status(404).end();
        let sent = 0;
        for await (const chunk of client.iterDownload(message, { offset: start, limit: length, requestSize: 512 * 1024, signal: abort.signal })) {
            if (abort.signal.aborted) break;
            const data = chunk.subarray(0, Math.min(chunk.length, length - sent));
            if (!data.length) break;
            sent += data.length;
            if (!res.write(data)) await new Promise<void>(resolve => {
                const done = () => { res.off("drain", done); res.off("close", done); resolve(); };
                res.once("drain", done); res.once("close", done);
            });
            if (sent >= length) break;
        }
        if (!res.destroyed) res.end();
    } catch (error) {
        if (!abort.signal.aborted) { console.error("Video stream failed:", error instanceof Error ? error.message : "unknown error"); if (!res.headersSent) res.status(502); res.end(); }
    }
});

export default router;

