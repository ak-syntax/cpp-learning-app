import StarterKit from "@tiptap/starter-kit";
import { Extension } from "@tiptap/core";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Typography from "@tiptap/extension-typography";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import { LessonIllustration } from "./lessonIllustration";
import { LessonVideoBlock } from "./lessonVideoBlock";

const LessonFormatting = Extension.create({
    name: "lessonFormatting",
    addGlobalAttributes() {
        return [
            {
                types: ["textStyle"],
                attributes: {
                    fontSize: {
                        default: null,
                        parseHTML: element => element.style.fontSize || null,
                        renderHTML: attributes =>
                            attributes.fontSize
                                ? { style: `font-size: ${attributes.fontSize}` }
                                : {}
                    }
                }
            },
            {
                types: ["paragraph", "heading", "listItem", "taskItem"],
                attributes: {
                    indent: {
                        default: 0,
                        parseHTML: element => {
                            const margin = element.style.marginLeft;
                            return margin
                                ? Math.max(0, Math.round(parseFloat(margin) / 24))
                                : 0;
                        },
                        renderHTML: attributes => {
                            const indent = Number(attributes.indent || 0);
                            return indent ? { style: `margin-left: ${indent * 24}px` } : {};
                        }
                    }
                }
            },
            {
                types: ["paragraph"],
                attributes: {
                    paragraphStyle: {
                        default: "normal",
                        parseHTML: element =>
                            element.getAttribute("data-paragraph-style") || "normal",
                        renderHTML: attributes =>
                            attributes.paragraphStyle !== "normal"
                                ? { "data-paragraph-style": attributes.paragraphStyle }
                                : {}
                    }
                }
            }
        ];
    }
});

export const lessonExtensions = [
    LessonFormatting,
    StarterKit,
    TextStyle,
    Color,
    FontFamily,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    Typography,
    TaskList,
    TaskItem.configure({ nested: true }),
    Image.configure({ inline: false, allowBase64: false }),
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    LessonIllustration,
    LessonVideoBlock,
];



