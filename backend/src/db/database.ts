import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

const defaultDataDir = path.join(process.cwd(), "..", "data");
const configuredDbPath = process.env.APP_DATABASE_PATH;

const dbPath = configuredDbPath
    ? path.resolve(configuredDbPath)
    : path.join(defaultDataDir, "app.db");

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db: Database.Database = new Database(dbPath);

db.pragma("foreign_keys = ON");

db.exec(`
    CREATE TABLE IF NOT EXISTS chapters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS lessons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chapter_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (chapter_id) REFERENCES chapters(id)
    );

    CREATE TABLE IF NOT EXISTS video_assets (
        id TEXT PRIMARY KEY,
        telegram_message_id INTEGER NOT NULL,
        telegram_document_id TEXT NOT NULL,
        telegram_access_hash TEXT NOT NULL,
        telegram_file_reference TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        mime_type TEXT NOT NULL,
        filename TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );


`);

export { db };


