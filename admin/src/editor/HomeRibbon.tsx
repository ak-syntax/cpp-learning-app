import { useState } from "react";
import type { Editor } from "@tiptap/core";
import type { ReactNode } from "react";
import {
    AlignCenter, AlignJustify, AlignLeft, AlignRight,
    AArrowDown, AArrowUp, Bold, Copy, ClipboardPaste, Pilcrow,
    Code2, Eraser, Highlighter, IndentDecrease, IndentIncrease,
    Italic, List, ListChecks, ListOrdered, Paintbrush, Quote,
    Scissors, Strikethrough, Subscript, Superscript, Underline
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Props = { editor: Editor };

function Group({ children, label }: { children: ReactNode; label: string }) {
    return (
        <section className="ribbon-group"><span className="ribbon-debug-label">{label}</span>
            <div className="ribbon-tools">{children}</div>
        </section>
    );
}

function Tool({
    label, icon: Icon, onClick, active = false, disabled = false
}: {
    label: string;
    icon: LucideIcon;
    onClick: () => void;
    active?: boolean;
    disabled?: boolean;
}) {
    return (
        <button
            type="button"
            className={`editor-tool-button${active ? " is-active" : ""}`}
            title={label}
            aria-label={label}
            disabled={disabled}
            onMouseDown={event => event.preventDefault()}
            onClick={onClick}
        >
            <Icon size={21} strokeWidth={2.1} />
        </button>
    );
}

type FormatSnapshot = {
    marks: string[];
    textStyle: Record<string, unknown>;
    highlight: Record<string, unknown>;
};

export default function HomeRibbon({ editor }: Props) {
    const [showMarks, setShowMarks] = useState(false);
    const [format, setFormat] = useState<FormatSnapshot | null>(null);

    const selectedText = () => {
        const { from, to } = editor.state.selection;
        return editor.state.doc.textBetween(from, to, "\n");
    };

    async function copyText(cut = false) {
        const text = selectedText();
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            if (cut) editor.chain().focus().deleteSelection().run();
        } catch {
            window.alert("Clipboard access was denied by the browser.");
        }
    }

    async function pasteText() {
        try {
            const text = await navigator.clipboard.readText();
            if (text) editor.chain().focus().insertContent(text).run();
        } catch {
            window.alert("Clipboard access was denied. Use Ctrl+V instead.");
        }
    }

    function paintFormat() {
        if (!format) {
            const marks = ["bold", "italic", "underline", "strike", "subscript", "superscript"];
            setFormat({
                marks: marks.filter(mark => editor.isActive(mark)),
                textStyle: editor.getAttributes("textStyle"),
                highlight: editor.getAttributes("highlight")
            });
            return;
        }

        const chain = editor.chain().focus();
        chain.setMark("textStyle", format.textStyle);

        for (const mark of ["bold", "italic", "underline", "strike", "subscript", "superscript"]) {
            if (format.marks.includes(mark)) chain.setMark(mark);
            else chain.unsetMark(mark);
        }

        if (Object.keys(format.highlight).length) {
            chain.setMark("highlight", format.highlight);
        } else {
            chain.unsetMark("highlight");
        }

        chain.run();
        setFormat(null);
    }


    function changeIndent(amount: number) {
        if (editor.isActive("taskItem") || editor.isActive("listItem")) {
            const type = editor.isActive("taskItem") ? "taskItem" : "listItem";
            const current = Number(editor.getAttributes(type).indent || 0);

            editor.chain().focus()
                .updateAttributes(type, {
                    indent: Math.max(0, Math.min(8, current + amount))
                })
                .updateAttributes("paragraph", { indent: 0 })
                .run();

            return;
        }

        const type = editor.isActive("heading") ? "heading" : "paragraph";
        const current = Number(editor.getAttributes(type).indent || 0);

        editor.chain().focus().updateAttributes(type, {
            indent: Math.max(0, Math.min(8, current + amount))
        }).run();
    }

    function applyParagraphStyle(style: string) {
        if (style === "normal") {
            editor.chain().focus().setParagraph()
                .updateAttributes("paragraph", { paragraphStyle: "normal" }).run();
        } else if (style.startsWith("heading-")) {
            const level = Number(style.slice(-1)) as 1 | 2 | 3;
            editor.chain().focus().setHeading({ level }).run();
        } else {
            editor.chain().focus().setParagraph()
                .updateAttributes("paragraph", { paragraphStyle: style }).run();
        }
    }

    const paragraphStyle =
        editor.isActive("heading", { level: 1 }) ? "heading-1" :
        editor.isActive("heading", { level: 2 }) ? "heading-2" :
        editor.isActive("heading", { level: 3 }) ? "heading-3" :
        editor.getAttributes("paragraph").paragraphStyle || "normal";

    return (
        <div className="editor-ribbon home-ribbon">
            <Group label="RIBBON 1">
                <Tool label="Cut" icon={Scissors} onClick={() => void copyText(true)} />
                <Tool label="Copy" icon={Copy} onClick={() => void copyText()} />
                <Tool label="Paste" icon={ClipboardPaste} onClick={() => void pasteText()} />
                <Tool
                    label={format ? "Apply Format Painter" : "Format Painter"}
                    icon={Paintbrush}
                    active={!!format}
                    onClick={paintFormat}
                />
            </Group>

            <Group label="RIBBON 2">
                <select
                    className="ribbon-select font-select"
                    aria-label="Font family"
                    defaultValue=""
                    onChange={event => {
                        if (event.target.value) {
                            editor.chain().focus().setFontFamily(event.target.value).run();
                        }
                        event.target.value = "";
                    }}
                >
                    <option value="" disabled>Font family</option>
                    <option value="Arial">Arial</option>
                    <option value="Calibri">Calibri</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Times New Roman">Times New Roman</option>
                    <option value="Courier New">Courier New</option>
                    <option value="Verdana">Verdana</option>
                </select>

                <select
                    className="ribbon-select font-size-select"
                    aria-label="Font size"
                    defaultValue="16px"
                    onChange={event => {
                        editor.chain().focus().setMark("textStyle", {
                            fontSize: event.target.value
                        }).run();
                    }}
                >
                    {["8px", "9px", "10px", "11px", "12px", "14px", "16px", "18px",
                      "20px", "22px", "24px", "26px", "28px", "36px", "48px", "72px"]
                        .map(size => <option key={size} value={size}>{parseInt(size, 10)}</option>)}
                </select>

                <Tool label="Bold (Ctrl+B)" icon={Bold}
                    active={editor.isActive("bold")}
                    onClick={() => editor.chain().focus().toggleBold().run()} />
                <Tool label="Italic (Ctrl+I)" icon={Italic}
                    active={editor.isActive("italic")}
                    onClick={() => editor.chain().focus().toggleItalic().run()} />
                <Tool label="Underline (Ctrl+U)" icon={Underline}
                    active={editor.isActive("underline")}
                    onClick={() => editor.chain().focus().toggleUnderline().run()} />
                <Tool label="Strikethrough" icon={Strikethrough}
                    active={editor.isActive("strike")}
                    onClick={() => editor.chain().focus().toggleStrike().run()} />
                <Tool label="Subscript" icon={Subscript}
                    active={editor.isActive("subscript")}
                    onClick={() => editor.chain().focus().toggleSubscript().run()} />
                <Tool label="Superscript" icon={Superscript}
                    active={editor.isActive("superscript")}
                    onClick={() => editor.chain().focus().toggleSuperscript().run()} />

                <label className="ribbon-color-control" title="Text color">
                    <span>A</span>
                    <input type="color" aria-label="Text color" defaultValue="#202124"
                        onChange={event => editor.chain().focus().setColor(event.target.value).run()} />
                </label>
                <label className="ribbon-color-control" title="Text highlight">
                    <Highlighter size={16} />
                    <input type="color" aria-label="Highlight color" defaultValue="#fff176"
                        onChange={event => editor.chain().focus()
                            .setHighlight({ color: event.target.value }).run()} />
                </label>

                <Tool label="Increase font size" icon={AArrowUp}
                    onClick={() => {
                        const current = parseInt(editor.getAttributes("textStyle").fontSize || "16", 10);
                        editor.chain().focus().setMark("textStyle", {
                            fontSize: `${Math.min(96, current + 2)}px`
                        }).run();
                    }} />
                <Tool label="Decrease font size" icon={AArrowDown}
                    onClick={() => {
                        const current = parseInt(editor.getAttributes("textStyle").fontSize || "16", 10);
                        editor.chain().focus().setMark("textStyle", {
                            fontSize: `${Math.max(6, current - 2)}px`
                        }).run();
                    }} />
            </Group>

            <Group label="RIBBON 3">
                <Tool label="Bulleted list" icon={List}
                    active={editor.isActive("bulletList")}
                    onClick={() => editor.chain().focus().toggleBulletList().run()} />
                <Tool label="Numbered list" icon={ListOrdered}
                    active={editor.isActive("orderedList")}
                    onClick={() => editor.chain().focus().toggleOrderedList().run()} />
                <Tool label="Task list" icon={ListChecks}
                    active={editor.isActive("taskList")}
                    onClick={() => editor.chain().focus().toggleTaskList().run()} />
                <Tool label="Align left" icon={AlignLeft}
                    active={editor.isActive({ textAlign: "left" })}
                    onClick={() => editor.chain().focus().setTextAlign("left").run()} />
                <Tool label="Center" icon={AlignCenter}
                    active={editor.isActive({ textAlign: "center" })}
                    onClick={() => editor.chain().focus().setTextAlign("center").run()} />
                <Tool label="Align right" icon={AlignRight}
                    active={editor.isActive({ textAlign: "right" })}
                    onClick={() => editor.chain().focus().setTextAlign("right").run()} />
                <Tool label="Justify" icon={AlignJustify}
                    active={editor.isActive({ textAlign: "justify" })}
                    onClick={() => editor.chain().focus().setTextAlign("justify").run()} />
                <Tool label="Decrease indent" icon={IndentDecrease}
                    onClick={() => changeIndent(-1)} />
                <Tool label="Increase indent" icon={IndentIncrease}
                    onClick={() => changeIndent(1)} />
                <Tool label="Paragraph marks" icon={Pilcrow}
                    active={showMarks}
                    onClick={() => {
                        setShowMarks(value => !value);
                        editor.view.dom.classList.toggle("show-formatting-marks", !showMarks);
                    }} />                <Tool label="Blockquote" icon={Quote}
                    active={editor.isActive("blockquote")}
                    onClick={() => editor.chain().focus().toggleBlockquote().run()} />
                <Tool label="Code block" icon={Code2}
                    active={editor.isActive("codeBlock")}
                    onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
                <Tool label="Clear formatting" icon={Eraser}
                    onClick={() => editor.chain().focus().unsetAllMarks().run()} />
            </Group>

            <Group label="RIBBON 4">
                <select
                    className="ribbon-select style-select"
                    aria-label="Paragraph style"
                    value={paragraphStyle}
                    onChange={event => applyParagraphStyle(event.target.value)}
                >
                    <option value="normal">Normal</option>
                    <option value="no-spacing">No Spacing</option>
                    <option value="heading-1">Heading 1</option>
                    <option value="heading-2">Heading 2</option>
                    <option value="heading-3">Heading 3</option>
                    <option value="title">Title</option>
                    <option value="subtitle">Subtitle</option>
                </select>
            </Group>
        </div>
    );
}
