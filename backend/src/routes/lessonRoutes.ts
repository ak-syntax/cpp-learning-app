import { Router } from "express";
import {
    createLesson,
    deleteLesson,
    getAllLessons,
    getLesson,
    saveLesson
} from "../services/lessonStorage.js";

const router = Router();

function isLessonNode(value: any): boolean {
    if (!value || typeof value !== "object" || typeof value.type !== "string") return false;
    if (value.text !== undefined && typeof value.text !== "string") return false;
    if (value.content !== undefined &&
        (!Array.isArray(value.content) || !value.content.every(isLessonNode))) return false;
    if (value.marks !== undefined &&
        (!Array.isArray(value.marks) || !value.marks.every((mark: any) =>
            mark && typeof mark.type === "string"))) return false;
    return true;
}

function isLessonContent(value: any): boolean {
    return typeof value === "string" ||
        (value?.type === "doc" &&
         Array.isArray(value.content) &&
         value.content.every(isLessonNode));
}

function validLessonInput(body: any): boolean {
    return (
        Number.isInteger(body?.chapter_id) &&
        body.chapter_id > 0 &&
        typeof body.title === "string" &&
        body.title.trim().length > 0 &&
        isLessonContent(body.content)
    );
}

// Admin: list all saved lessons.
router.get("/", (_req, res) => {
    res.json(getAllLessons());
});

// Learner: list all saved lessons in a chapter.
router.get("/chapter/:chapterId", (req, res) => {
    const chapterId = Number(req.params.chapterId);

    if (!Number.isInteger(chapterId) || chapterId <= 0) {
        return res.status(400).json({ error: "Invalid chapter ID." });
    }

    res.json(getAllLessons().filter(lesson => lesson.chapter_id === chapterId));
});

// Retrieve one saved lesson.
router.get("/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid lesson ID." });
    }

    const lesson = getLesson(id);

    if (!lesson) {
        return res.status(404).json({ error: "Lesson not found." });
    }

    res.json(lesson);
});

// Create and immediately save a lesson.
router.post("/", (req, res) => {
    if (!validLessonInput(req.body)) {
        return res.status(400).json({
            error: "Valid chapter_id, title, and content are required."
        });
    }

    try {
        const lesson = createLesson(
            req.body.chapter_id,
            req.body.title.trim(),
            req.body.content
        );

        res.status(201).json(lesson);
    } catch (error) {
        res.status(400).json({
            error: error instanceof Error ? error.message : "Could not create lesson."
        });
    }
});

// Update and immediately save a lesson.
router.put("/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid lesson ID." });
    }

    if (!validLessonInput(req.body)) {
        return res.status(400).json({
            error: "Valid chapter_id, title, and content are required."
        });
    }

    try {
        const lesson = saveLesson(
            id,
            req.body.chapter_id,
            req.body.title.trim(),
            req.body.content
        );

        if (!lesson) {
            return res.status(404).json({ error: "Lesson not found." });
        }

        res.json(lesson);
    } catch (error) {
        res.status(400).json({
            error: error instanceof Error ? error.message : "Could not save lesson."
        });
    }
});

// Delete a saved lesson.
router.delete("/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Invalid lesson ID." });
    }

    if (!deleteLesson(id)) {
        return res.status(404).json({ error: "Lesson not found." });
    }

    res.json({ message: "Lesson deleted successfully." });
});

export default router;
