import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import {
    File,
    Save,
    Undo2,
    Redo2,
    ArrowLeft,
    Check,
    LoaderCircle,
    ChevronDown
} from "lucide-react";
import { editorExtensions } from "./extensions";
import EditorRibbon from "./EditorRibbon";
import type { Lesson } from "./types";
import "./editor.css";

type Props = {
    lesson: Lesson;
    onBack: () => void;
    onSaved: (lesson: Lesson) => void;
};

type ActiveTab = "home" | "insert";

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

    const editor = useEditor({
        extensions: editorExtensions,
        content: getEditorContent(lesson.content),
        immediatelyRender: false,
        onUpdate: () => {
            setDirty(true);
            setStatus("Unsaved changes");
        }
    });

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
                </nav>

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

            <main className="editor-workspace">
                <div className="editor-document">
                    <EditorContent editor={editor} />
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
