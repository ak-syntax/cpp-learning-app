import { generateJSON, generateHTML } from "@tiptap/html";
import { editorExtensions } from "./src/editor/extensions.ts";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = path.resolve("..");
const lessonPath = path.join(root, "data/content/my first lesson.json");
const backupPath = path.join(root, "data/backup-before-tiptap/my first lesson.json");
const manifestPath = path.join(root, "data/content/manifest.json");

if (!fs.existsSync(backupPath)) {
    throw new Error("Original backup not found. Migration cancelled.");
}

const original = JSON.parse(fs.readFileSync(lessonPath, "utf8"));
const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

if (original.id !== backup.id || original.id !== 1) {
    throw new Error("Lesson identity check failed.");
}

if (!original.content?.content?.every(
    (node: any) => node.type === "html" && typeof node.value === "string"
)) {
    throw new Error("Lesson is not in the expected legacy format.");
}

const html = original.content.content.map((node: any) => node.value).join("");
const converted = generateJSON(html, editorExtensions);

function clean(node: any): void {
    if (node.attrs) {
        for (const key of Object.keys(node.attrs)) {
            if (node.attrs[key] === "") delete node.attrs[key];
        }
        if (Object.keys(node.attrs).length === 0) delete node.attrs;
    }

    node.marks?.forEach((mark: any) => {
        if (mark.attrs) {
            for (const key of Object.keys(mark.attrs)) {
                if (mark.attrs[key] === "") delete mark.attrs[key];
            }
            if (Object.keys(mark.attrs).length === 0) delete mark.attrs;
        }
    });

    node.content?.forEach(clean);
}

clean(converted);

const roundTrip = generateJSON(
    generateHTML(converted, editorExtensions),
    editorExtensions
);

function getText(node: any): string {
    return (node.text ?? "") + (node.content ?? []).map(getText).join("");
}

if (converted.content.length !== 18) {
    throw new Error("Expected 18 top-level nodes.");
}

if (getText(converted) !== getText(roundTrip)) {
    throw new Error("Round-trip text validation failed.");
}

const migrated = {
    ...original,
    content: converted
};

const lessonJSON = JSON.stringify(migrated, null, 2);
const fingerprint = crypto.createHash("sha256").update(lessonJSON).digest("hex");

const updatedManifest = {
    ...manifest,
    updated_at: new Date().toISOString(),
    lessons: manifest.lessons.map((entry: any) =>
        entry.id === migrated.id
            ? { ...entry, fingerprint }
            : entry
    )
};

console.log("Migration validation passed.");
console.log("Lesson ID:", migrated.id);
console.log("Title:", migrated.title);
console.log("Original sections:", original.content.content.length);
console.log("Native sections:", converted.content.length);
console.log("Text preserved:", getText(converted) === getText(roundTrip));
console.log("Backup verified:", fs.existsSync(backupPath));
console.log("Manifest entry found:", manifest.lessons.some((entry: any) => entry.id === migrated.id));

if (!process.argv.includes("--apply")) {
    console.log("\nDRY RUN: No files were changed.");
    console.log("To apply, run: npx tsx ./migrate-first-lesson.ts --apply");
    process.exit(0);
}

const manifestEntry = manifest.lessons.find((entry: any) => entry.id === migrated.id);
if (!manifestEntry) throw new Error("Manifest entry missing. Migration cancelled.");

const lessonTemp = `${lessonPath}.tmp`;
const manifestTemp = `${manifestPath}.tmp`;

fs.writeFileSync(lessonTemp, lessonJSON, "utf8");
fs.writeFileSync(manifestTemp, JSON.stringify(updatedManifest, null, 2), "utf8");

fs.renameSync(lessonTemp, lessonPath);
fs.renameSync(manifestTemp, manifestPath);

const saved = JSON.parse(fs.readFileSync(lessonPath, "utf8"));
const savedHash = crypto.createHash("sha256")
    .update(fs.readFileSync(lessonPath))
    .digest("hex");

if (saved.content.type !== "doc" || savedHash !== fingerprint) {
    throw new Error("Post-migration verification failed.");
}

console.log("\nMigration applied successfully.");
console.log("Native Tiptap JSON saved.");
console.log("Manifest fingerprint updated.");
