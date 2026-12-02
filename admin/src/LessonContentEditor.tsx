import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import "./LessonContentEditor.css";

type Lesson = {
    id: number;
    chapter_id: number;
    title: string;
    content: string;
};

type Props = {
    lesson: Lesson;
    onBack: () => void;
    onSaved: (lesson: Lesson) => void;
};

function LessonContentEditor({ lesson, onBack, onSaved }: Props) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const editor = useEditor({
        extensions: [StarterKit],
        content: lesson.content || "<p></p>",
        immediatelyRender: false
    });

    async function handleSave() {
        if (!editor || saving) {
            return;
        }

        setSaving(true);
        setError("");

        try {
            const content = editor.getHTML();

            const response = await fetch(
                `http://localhost:3000/api/lessons/${lesson.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        chapter_id: lesson.chapter_id,
                        title: lesson.title,
                        content
                    })
                }
            );

            if (!response.ok) {
                throw new Error("Failed to save lesson content.");
            }

            const updatedLesson: Lesson = await response.json();

            onSaved(updatedLesson);
        } catch {
            setError("Could not save the lesson content. Please try again.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="lesson-content-editor">
            <div className="lesson-content-header">
                <div>
                    <h2>{lesson.title}</h2>
                    <p>Lesson Content</p>
                </div>

                <div className="lesson-content-actions">
                    <button
                        type="button"
                        onClick={onBack}
                        disabled={saving}
                    >
                        Back
                    </button>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={!editor || saving}
                    >
                        {saving ? "Saving..." : "Save"}
                    </button>
                </div>
            </div>

            {error && (
                <p className="lesson-content-error">{error}</p>
            )}

            <div className="lesson-content-document">
                <EditorContent editor={editor} />
            </div>
        </section>
    );
}

export default LessonContentEditor;
