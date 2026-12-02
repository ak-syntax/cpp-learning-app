import { useState } from "react";
import Sidebar from "./Sidebar";
import ContentManagement from "./ContentManagement";
import LessonContentEditor from "./editor/LessonContentEditor";
import type { Lesson } from "./editor/types";

function App() {
    const [activeMenu, setActiveMenu] =
        useState("Content Management");

    const [selectedLesson, setSelectedLesson] =
        useState<Lesson | null>(null);

    if (selectedLesson) {
        return (
            <LessonContentEditor
                key={selectedLesson.id}
                lesson={selectedLesson}
                onBack={() => setSelectedLesson(null)}
                onSaved={setSelectedLesson}
            />
        );
    }

    return (
        <div>
            <Sidebar
                activeMenu={activeMenu}
                onMenuSelect={setActiveMenu}
            />

            <main>
                {activeMenu === "Content Management" && (
                    <ContentManagement
                        onOpenLesson={setSelectedLesson}
                    />
                )}
            </main>
        </div>
    );
}

export default App;
