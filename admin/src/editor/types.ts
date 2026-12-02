export type LessonNode = {
    type: string;
    text?: string;
    attrs?: Record<string, unknown>;
    marks?: { type: string; attrs?: Record<string, unknown> }[];
    content?: LessonNode[];
};

export type LessonDocument = {
    type: "doc";
    content: LessonNode[];
};

export type Lesson = {
    id: number;
    chapter_id: number;
    title: string;
    content: LessonDocument;
};
