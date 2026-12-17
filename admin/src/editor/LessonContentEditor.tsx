import { useEffect, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import {
    File,
    Save,
    Undo2,
    Redo2,
    ArrowLeft,
    Check,
    LoaderCircle,
    ChevronDown,
    Copy,
    Trash2
} from "lucide-react";
import { editorExtensions } from "./extensions";
import TableContextMenu from "./TableContextMenu";
import EditorRibbon from "./EditorRibbon";
import type { Lesson } from "./types";
import "./editor.css";

type Props = {
    lesson: Lesson;
    onBack: () => void;
    onSaved: (lesson: Lesson) => void;
};

type ActiveTab = "home" | "insert" | "blocks";
function getEditorContent(content: Lesson["content"]) {
    const nodes = content?.content as any[];

    if (
        Array.isArray(nodes) &&
        nodes.length > 0 &&
        nodes.every(
            node => node.type === "html" && typeof node.value === "string"
        )
    ) {
        return nodes.map(node => node.value).join("");
    }

    return content || { type: "doc", content: [] };
}

function LessonContentEditor({ lesson, onBack, onSaved }: Props) {
    const [activeTab, setActiveTab] = useState<ActiveTab>("home");
    const [saving, setSaving] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [error, setError] = useState("");
    const [status, setStatus] = useState("All changes saved");
    const [title, setTitle] = useState(lesson.title);
    const [fileMenuOpen, setFileMenuOpen] = useState(false);
    const [selectedIllustration, setSelectedIllustration] = useState<number | null>(null);

    const editor = useEditor({
        extensions: editorExtensions,
        content: getEditorContent(lesson.content),
        immediatelyRender: false,
onUpdate: () => {
            setDirty(true);
            setStatus("Unsaved changes");
        }
    });

    useEffect(() => {
        if (!editor) return;

        const handleFocus = (event: Event) => {
            const pos = (event as CustomEvent<{ pos: number }>).detail?.pos;
            if (typeof pos !== "number") return;
            const node = editor.state.doc.nodeAt(pos);
            if (node?.type.name === "illustration") setSelectedIllustration(pos);
        };

        const handleSelectionUpdate = () => {
            const selection = editor.state.selection;
            const node = selection instanceof NodeSelection ? selection.node : null;
            if (node?.type.name === "illustration") {
                setSelectedIllustration(selection.from);
            } else {
                setSelectedIllustration(null);
            }
        };

        window.addEventListener("lesson-illustration-focus", handleFocus);
        editor.on("selectionUpdate", handleSelectionUpdate);

        return () => {
            window.removeEventListener("lesson-illustration-focus", handleFocus);
            editor.off("selectionUpdate", handleSelectionUpdate);
        };
    }, [editor]);

    const selectedNode = selectedIllustration !== null
        ? editor?.state.doc.nodeAt(selectedIllustration)
        : null;


    function duplicateSelectedIllustration() {
        if (!editor || selectedIllustration === null || !selectedNode) return;
        editor.chain().focus().insertContentAt(
            selectedIllustration + selectedNode.nodeSize,
            { type: "illustration", attrs: { ...selectedNode.attrs } }
        ).run();
    }

    function deleteSelectedIllustration() {
        if (!editor || selectedIllustration === null || !selectedNode) return;
        editor.chain().focus().deleteRange({
            from: selectedIllustration,
            to: selectedIllustration + selectedNode.nodeSize
        }).run();
        setSelectedIllustration(null);
    }


    async function handleSave() {
        if (!editor || saving) return;

        setSaving(true);
        setError("");

        try {
            const response = await fetch(
                `http://localhost:3000/api/lessons/${lesson.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        chapter_id: lesson.chapter_id,
                        title: title.trim(),
                        content: editor.getJSON()
                    })
                }
            );

            if (!response.ok) {
                throw new Error("Save failed.");
            }

            const updatedLesson: Lesson = await response.json();
            setTitle(updatedLesson.title);
            setDirty(false);
            setStatus("All changes saved");
            onSaved(updatedLesson);
        } catch {
            setError("Could not save the lesson. Check your backend connection and try again.");
            setStatus("Save failed");
        } finally {
            setSaving(false);
        }
    }

    function handleBack() {
        if (dirty) {
            const confirmed = window.confirm(
                "You have unsaved changes. Leave without saving?"
            );

            if (!confirmed) return;
        }

        onBack();
    }

    const text = editor?.getText() ?? "";
    const wordCount = text.trim()
        ? text.trim().split(/\s+/).length
        : 0;

    return (
        <div className="full-editor">
            <header className="editor-topbar">
                <div className="editor-brand">
                    <div className="editor-brand-icon">
                        <File size={20} />
                    </div>
                    <span className="editor-brand-name">Lesson Editor</span>
                </div>

                <div className="topbar-divider" />

                <div className="application-toolbar">
                    <div className="file-menu-container">
                        <button
                            type="button"
                            className={`topbar-control file-control${fileMenuOpen ? " is-open" : ""}`}
                            onClick={() => setFileMenuOpen((open) => !open)}
                            title="File menu"
                        >
                            <File size={17} />
                            <span>File</span>
                            <ChevronDown size={13} />
                        </button>

                        {fileMenuOpen && (
                            <>
                                <button
                                    type="button"
                                    className="menu-dismiss"
                                    aria-label="Close file menu"
                                    onClick={() => setFileMenuOpen(false)}
                                />
                                <div className="file-menu">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFileMenuOpen(false);
                                            void handleSave();
                                        }}
                                    >
                                        <Save size={16} />
                                        <span>Save lesson</span>
                                        <kbd>Ctrl+S</kbd>
                                    </button>
                                    <div className="file-menu-divider" />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFileMenuOpen(false);
                                            handleBack();
                                        }}
                                    >
                                        <ArrowLeft size={16} />
                                        <span>Close editor</span>
                                    </button>
                                </div>
                            </>
                        )}
                    </div>

                    <div className="toolbar-divider" />

                    <button
                        type="button"
                        className="topbar-icon-button"
                        title="Undo (Ctrl+Z)"
                        aria-label="Undo"
                        disabled={!editor || !editor.can().undo()}
                        onClick={() => editor?.chain().focus().undo().run()}
                    >
                        <Undo2 size={18} />
                    </button>

                    <button
                        type="button"
                        className="topbar-icon-button"
                        title="Redo (Ctrl+Shift+Z)"
                        aria-label="Redo"
                        disabled={!editor || !editor.can().redo()}
                        onClick={() => editor?.chain().focus().redo().run()}
                    >
                        <Redo2 size={18} />
                    </button>

                    <div className="toolbar-divider" />

                    <button
                        type="button"
                        className="topbar-save-button"
                        disabled={!editor || saving}
                        onClick={() => void handleSave()}
                    >
                        {saving
                            ? <LoaderCircle size={16} className="spin-icon" />
                            : <Save size={16} />}
                        <span>{saving ? "Saving" : "Save"}</span>
                    </button>
                </div>

                <nav className="main-menu-toolbar" aria-label="Editor menus">
                    <button
                        type="button"
                        className={`menu-tab${activeTab === "home" ? " active" : ""}`}
                        onClick={() => setActiveTab("home")}
                    >
                        Home
                    </button>

                    <button
                        type="button"
                        className={`menu-tab${activeTab === "insert" ? " active" : ""}`}
                        onClick={() => setActiveTab("insert")}
                    >
                        Insert
                    </button>
                    <button
                        type="button"
                        className={`menu-tab${activeTab === "blocks" ? " active" : ""}`}
                        onClick={() => setActiveTab("blocks")}
                    >
                        Blocks
                    </button></nav>

                <input
                    className="editor-document-title"
                    type="text"
                    value={title}
                    onChange={(event) => {
                        setTitle(event.target.value);
                        setDirty(true);
                        setStatus("Unsaved changes");
                    }}
                    aria-label="Lesson title"
                    title={title}
                    placeholder="Lesson title"
                />
            </header>

            {editor && (
                <EditorRibbon
                    editor={editor}
                    activeTab={activeTab}
                />
            )}

            <main className={`editor-workspace-layout${selectedNode?.type.name === "illustration" ? " has-active-illustration" : ""}`}>
    {editor && selectedNode?.type.name === "illustration" && (
        <aside className="illustration-tools-sidebar">
            <h3>Illustration tools</h3>
            <p className="illustration-sidebar-description">Select a drawing tool</p>

            <div className="illustration-tool-grid">
                {([
                    ["selection", "Select"],
                    ["rectangle", "Rectangle"],
                    ["diamond", "Diamond"],
                    ["ellipse", "Ellipse"],
                    ["arrow", "Arrow"],
                    ["line", "Line"],
                    ["freedraw", "Draw"],
                    ["text", "Text"],
                    ["eraser", "Eraser"],
                    ["hand", "Hand"]
                ] as const).map(([tool, label]) => (
                    <button
                        key={tool}
                        type="button"
                        onClick={() => window.dispatchEvent(
                            new CustomEvent("lesson-illustration-tool", { detail: tool })
                        )}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <button type="button" className="illustration-sidebar-button" onClick={duplicateSelectedIllustration}>
                <Copy size={15} /> Duplicate
            </button>
            <button type="button" className="illustration-sidebar-danger" onClick={deleteSelectedIllustration}>
                <Trash2 size={15} /> Delete illustration
            </button>
        </aside>
    )}

    <div className="editor-workspace">
        <div className="editor-document">
            {editor && (
                <TableContextMenu editor={editor}>
                    <EditorContent editor={editor} />
                </TableContextMenu>
            )}
        </div>
    </div>
</main>

            <footer className="editor-statusbar">
                <div className="editor-status-left">
                    <button
                        type="button"
                        className="back-to-lessons"
                        onClick={handleBack}
                    >
                        <ArrowLeft size={14} />
                        <span>Back to lessons</span>
                    </button>

                    <span className="status-divider" />

                    <span className={`save-status${dirty ? " unsaved" : ""}`}>
                        {dirty
                            ? <LoaderCircle size={13} />
                            : <Check size={13} />}
                        {status}
                    </span>
                </div>

                <div className="editor-status-right">
                    <span>{wordCount} words</span>
                    <span>{text.length} characters</span>
                </div>
            </footer>

            {error && (
                <div className="editor-error">
                    {error}
                </div>
            )}
        </div>
    );
}

export default LessonContentEditor;





















