import { Node, mergeAttributes } from "@tiptap/core";

/** Supports private backend video IDs and legacy src lesson nodes. */
export const LessonVideoBlock = Node.create({
    name: "videoBlock",
    group: "block",
    atom: true,
    selectable: true,
    draggable: true,

    addAttributes() {
        return {
            src: {
                default: "",
                parseHTML: element => element.getAttribute("data-video-src") || "",
                renderHTML: attributes => ({ "data-video-src": attributes.src || "" })
            },
            videoId: {
                default: "",
                parseHTML: element => element.getAttribute("data-video-id") || "",
                renderHTML: attributes => attributes.videoId ? { "data-video-id": attributes.videoId } : {}
            }
        };
    },

    parseHTML() {
        return [{ tag: "div[data-video-block]" }];
    },

    renderHTML({ HTMLAttributes }) {
        return [
            "div",
            mergeAttributes(HTMLAttributes, { "data-video-block": "true" }),
            ""
        ];
    }
});
