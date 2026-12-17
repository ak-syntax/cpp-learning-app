import StarterKit from "@tiptap/starter-kit";
import { RibbonFormatting } from "./RibbonFormatting";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Typography from "@tiptap/extension-typography";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import { IndependentTableResize } from "./tableResize";
import { Illustration } from "./Illustration";
import { VideoBlock } from "./VideoBlock";

export const editorExtensions = [
    RibbonFormatting,
    StarterKit,
    TextStyle,
    Color,
    FontFamily,
    TextAlign.configure({
        types: ["heading", "paragraph"]
    }),
    Highlight.configure({
        multicolor: true
    }),
    Subscript,
    Superscript,
    Typography,
    Placeholder.configure({
        placeholder: "Start writing your lesson..."
    }),
    CharacterCount,
    TaskList,
    TaskItem.configure({
        nested: true
    }),
    Image.configure({
        inline: false,
        allowBase64: false
    }),
    Table.extend({
        addAttributes() {
            return {
                ...this.parent?.(),
                style: {
                    default: null,
                    parseHTML: element => element.getAttribute("style"),
                    renderHTML: attributes => attributes.style
                        ? { style: attributes.style }
                        : {}
                }
            };
        }
    }).configure({
        resizable: false
    }),
    IndependentTableResize,
    Illustration,
    VideoBlock,
    TableRow,
    TableHeader,
    TableCell
];








