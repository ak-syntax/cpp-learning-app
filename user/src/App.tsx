
import { useEffect, useState } from "react";
import ChapterList from "./ChapterList";
import LessonView from "./LessonView";
import "./App.css";
import { API_BASE_URL } from "./api";

type Tab = "home" | "learn" | "exams";

type Lesson = {
    id: number;
    chapter_id: number;
    title: string;
    content: string | { type: "doc"; content: any[] };
};
function App() {
    const [activeTab, setActiveTab] = useState<Tab>("home");
    const [showComingSoon, setShowComingSoon] = useState(false);
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    const [lessonLoading, setLessonLoading] = useState(false);
    const [lessonError, setLessonError] = useState("");

    async function handleSelectLesson(lessonId: number) {
        setLessonLoading(true);
        setLessonError("");
        setSelectedLesson(null);

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/lessons/${lessonId}`
            );

            if (!response.ok) {
                throw new Error("Failed to load this lesson.");
            }

            const lesson: Lesson = await response.json();
            setSelectedLesson(lesson);
        } catch {
            setLessonError("Unable to load this lesson. Check your connection and try again.");
        } finally {
            setLessonLoading(false);
        }
    }

    useEffect(() => {
    const openComingSoon = () => {
        setShowComingSoon(true);
    };

    window.addEventListener("cpp-open-coming-soon", openComingSoon);

    return () => {
        window.removeEventListener("cpp-open-coming-soon", openComingSoon);
    };
}, []);

    return (
        <div className="app-shell">


            {showComingSoon && (
                <div className="coming-soon-overlay">
                    <section className="coming-soon-panel">
                        <header className="coming-soon-header">
                            <button
                                type="button"
                                onClick={() => setShowComingSoon(false)}
                                aria-label="Go back to lesson"
                            >
                                Ã¢â€ Â Back
                            </button>
                            <h1>Run Code</h1>
                        </header>

                        <div className="coming-soon-content">
                            <div className="coming-soon-icon" aria-hidden="true">
                                {"</>"}
                            </div>
                            <h2>Interactive Code Runner</h2>
                            <p>
                                Run and experiment with C++ code directly in the app.
                            </p>
                            <span className="coming-soon-label">Coming Soon</span>
                        </div>
                    </section>
                </div>
            )}
            <header className="app-topbar">
                <div className="app-brand">
                    <div className="app-brand-mark">C++</div>
                    <span>C++ Learning</span>
                </div>
                <span className="app-topbar-label">STUDENT</span>
            </header>

            <main className="app-main">
                {activeTab === "home" && (
                    <section className="app-welcome">
                        <p className="app-welcome-label">
                            WELCOME TO C++ LEARNING
                        </p>
                        <h1>Start your coding journey.</h1>
                        <p>
                            Learn C++ step by step, practice your skills,
                            and prepare for exams.
                        </p><button
                            className="nav-item active"
                            onClick={() => setActiveTab("learn")}
                        >
<>
    Continue learning
    {" "}
    <span aria-hidden="true">{"\u2192"}</span>
</>                        </button>
                    </section>
                )}

                {activeTab === "learn" && (
                    selectedLesson ? (
                        <section>
                            <button
                                type="button"
                                onClick={() => setSelectedLesson(null)}
                            >
                                {"\u2190"} Back to lessons
                            </button>
                            <LessonView lesson={selectedLesson} />
                        </section>
                    ) : lessonLoading ? (
                        <p>Loading lesson...</p>
                    ) : lessonError ? (
                        <section>
                            <p>{lessonError}</p>
                            <button
                                type="button"
                                onClick={() => setLessonError("")}
                            >
                                Back to chapters
                            </button>
                        </section>
                    ) : (
                        <ChapterList onSelectLesson={handleSelectLesson} />
                    )

                )}

                {activeTab === "exams" && (
                    <section>
                        <h2 className="section-heading">Exams</h2>
                        <p className="section-description">
                            Test your C++ knowledge.
                        </p>
                        <div className="app-empty">
                            No exams are available yet.
                        </div>
                    </section>
                )}
            </main>

            <nav className="app-bottom-nav" aria-label="Main navigation">
                <div className="app-bottom-nav-inner">
                    <button
                        className={`nav-item ${
                            activeTab === "home" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("home")}
                        aria-current={
                            activeTab === "home" ? "page" : undefined
                        }
                    >
<span className="nav-item-icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
        stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9v12h14V9" />
        <path d="M9 21v-7h6v7" />
    </svg>
</span>                        <span>Home</span>
                    </button>

                    <button
                        className={`nav-item ${
                            activeTab === "learn" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("learn")}
                        aria-current={
                            activeTab === "learn" ? "page" : undefined
                        }
                    >
<span className="nav-item-icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
        stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 7v14" />
        <path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H12v18H5.5A2.5 2.5 0 0 0 3 23z" />
        <path d="M21 5.5A2.5 2.5 0 0 0 18.5 3H12v18h6.5A2.5 2.5 0 0 1 21 23z" />
    </svg>
</span>                        <span>Learn</span>
                    </button>

                    <button
                        className={`nav-item ${
                            activeTab === "exams" ? "active" : ""
                        }`}
                        onClick={() => setActiveTab("exams")}
                        aria-current={
                            activeTab === "exams" ? "page" : undefined
                        }
                    >
<span className="nav-item-icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
        stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round">
        <path d="m9 11 3 3L22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
</span>                        <span>Exams</span>
                    </button>
                </div>
            </nav>
        </div>
    );
}

export default App;




