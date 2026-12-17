import { useEffect, useState } from "react";
import { API_BASE_URL } from "./api";

type Lesson = {
    id: number;
    chapter_id: number;
    title: string;
};

type LessonListProps = {
    chapterId: number;
    onSelectLesson: (lessonId: number) => void;
};

function LessonList({ chapterId, onSelectLesson }: LessonListProps) {
    const [lessons, setLessons] = useState<Lesson[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadLessons() {
            setLoading(true);
            setError("");
            setLessons([]);

            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/lessons/chapter/${chapterId}`
                );

                if (!response.ok) {
                    throw new Error("Failed to load lessons.");
                }

                const data: Lesson[] = await response.json();

                if (!cancelled) {
                    setLessons(data);
                }
            } catch {
                if (!cancelled) {
                    setError("Unable to load lessons.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadLessons();

        return () => {
            cancelled = true;
        };
    }, [chapterId]);

    return (
        <div>
            <h3>Lessons</h3>

            {loading && <p>Loading lessons...</p>}

            {error && (
                <div>
                    <p>{error}</p>
                    <button onClick={() => window.location.reload()}>
                        Retry
                    </button>
                </div>
            )}

            {!loading && !error && lessons.length === 0 && (
                <p>No lessons available in this chapter.</p>
            )}

            {!loading && !error && lessons.length > 0 && (
                <ul>
                    {lessons.map((lesson) => (
                        <li key={lesson.id}>
                            <button
                                type="button"
                                onClick={() => onSelectLesson(lesson.id)}
                            >
                                {lesson.title}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

export default LessonList;

