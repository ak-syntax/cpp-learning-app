import { generateJSON, generateHTML } from "@tiptap/html";
import { editorExtensions } from "./src/editor/extensions.ts";
import fs from "node:fs";

const file = "../data/content/my first lesson.json";
const original = JSON.parse(fs.readFileSync(file, "utf8"));

const html = original.content.content
    .map((node: any) => node.value)
    .join("");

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

const roundTripHTML = generateHTML(converted, editorExtensions);
const roundTripJSON = generateJSON(roundTripHTML, editorExtensions);

function getText(node: any): string {
    return (node.text ?? "") + (node.content ?? []).map(getText).join("");
}

function countTypes(node: any, type: string): number {
    return (node.type === type ? 1 : 0) +
        (node.content ?? []).reduce(
            (total: number, child: any) => total + countTypes(child, type),
            0
        );
}

console.log("Original sections:", original.content.content.length);
console.log("Converted sections:", converted.content.length);
console.log("Round-trip sections:", roundTripJSON.content.length);
console.log("Text preserved:", getText(converted) === getText(roundTripJSON));

for (const type of [
    "heading", "blockquote", "codeBlock", "bulletList",
    "orderedList", "taskList", "table"
]) {
    console.log(`${type}:`, countTypes(converted, type), "→", countTypes(roundTripJSON, type));
}
