import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import type { LessonContent } from "./lessonTypes.js";

export type Lesson = {
    id: number;
    chapter_id: number;
    title: string;
    content: LessonContent;
    created_at: string;
    updated_at: string;
};

type ManifestEntry = {
    id: number;
    chapter_id: number;
    title: string;
    file: string;
    fingerprint: string;
};

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "data");
const contentDir = path.join(dataDir, "content");
const manifestPath = path.join(contentDir, "manifest.json");

fs.mkdirSync(contentDir, { recursive: true });

function filenameForLesson(lesson: Lesson): string {
    let filename = lesson.title.trim()
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
        .replace(/[ .]+$/g, "")
        .slice(0, 180)
        .replace(/[ .]+$/g, "");

    if (!filename) filename = `lesson-${lesson.id}`;

    if (/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(filename)) {
        filename = `_${filename}`;
    }

    return filename;
}

function filePath(filename: string): string {
    return path.join(contentDir, `${filename}.json`);
}

function readLesson(file: string): Lesson | null {
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, "utf8")) as Lesson;
}

function readAllFiles(): { lesson: Lesson; path: string }[] {
    return fs.readdirSync(contentDir)
        .filter(name => name.toLowerCase().endsWith(".json"))
        .filter(name => name.toLowerCase() !== "manifest.json")
        .map(name => {
            const file = path.join(contentDir, name);
            const lesson = readLesson(file);
            return lesson ? { lesson, path: file } : null;
        })
        .filter((item): item is { lesson: Lesson; path: string } => item !== null);
}

function writeLesson(file: string, lesson: Lesson): void {
    const temporary = `${file}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(lesson, null, 2), "utf8");
    fs.renameSync(temporary, file);
}

function assertFilenameAvailable(filename: string, lessonId: number): void {
    const normalized = filename.toLowerCase();

    for (const item of readAllFiles()) {
        if (item.lesson.id === lessonId) continue;

        const existingName = path.basename(item.path, ".json").toLowerCase();
        const existingTitle = filenameForLesson(item.lesson).toLowerCase();

        if (existingName === normalized || existingTitle === normalized) {
            throw new Error("A lesson with this title already exists.");
        }
    }
}

export function getAllLessons(): Lesson[] {
    return readAllFiles()
        .map(item => item.lesson)
        .sort((a, b) => a.id - b.id);
}

export function getLesson(id: number): Lesson | null {
    return readAllFiles().find(item => item.lesson.id === id)?.lesson ?? null;
}

export function createLesson(
    chapterId: number,
    title: string,
    content: LessonContent
): Lesson {
    const existing = getAllLessons();
    const id = existing.reduce((max, lesson) => Math.max(max, lesson.id), 0) + 1;
    const now = new Date().toISOString();

    const lesson: Lesson = {
        id,
        chapter_id: chapterId,
        title,
        content,
        created_at: now,
        updated_at: now
    };

    const filename = filenameForLesson(lesson);
    assertFilenameAvailable(filename, id);

    writeLesson(filePath(filename), lesson);
    updateManifest();

    return lesson;
}

export function saveLesson(
    id: number,
    chapterId: number,
    title: string,
    content: LessonContent
): Lesson | null {
    const existing = readAllFiles().find(item => item.lesson.id === id);
    if (!existing) return null;

    const lesson: Lesson = {
        id,
        chapter_id: chapterId,
        title,
        content,
        created_at: existing.lesson.created_at,
        updated_at: new Date().toISOString()
    };

    const filename = filenameForLesson(lesson);
    assertFilenameAvailable(filename, id);

    const newPath = filePath(filename);
    writeLesson(newPath, lesson);

    if (existing.path !== newPath) {
        fs.unlinkSync(existing.path);
    }

    updateManifest();
    return lesson;
}

export function deleteLesson(id: number): boolean {
    const existing = readAllFiles().find(item => item.lesson.id === id);
    if (!existing) return false;

    fs.unlinkSync(existing.path);
    updateManifest();
    return true;
}

export function updateManifest(): void {
    const entries: ManifestEntry[] = readAllFiles()
        .sort((a, b) => a.lesson.id - b.lesson.id)
        .map(item => ({
            id: item.lesson.id,
            chapter_id: item.lesson.chapter_id,
            title: item.lesson.title,
            file: path.basename(item.path),
            fingerprint: crypto
                .createHash("sha256")
                .update(fs.readFileSync(item.path))
                .digest("hex")
        }));

    const manifest = {
        version: 1,
        updated_at: new Date().toISOString(),
        lessons: entries
    };

    const temporary = `${manifestPath}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(manifest, null, 2), "utf8");
    fs.renameSync(temporary, manifestPath);
}



// Create the initial manifest when the storage service starts.
updateManifest();
