import { Node, mergeAttributes } from "@tiptap/core";

export const LessonIllustration = Node.create({
    name: "illustration",
    group: "block",
    atom: true,
    selectable: true,
    draggable: true,

    addAttributes() {
        return {
            scene: { default: null },
            preview: { default: null },
            kind: { default: "rectangle" },
            width: { default: 320 },
            height: { default: 180 },
            x: { default: 40 },
            y: { default: 40 },
            widthRatio: {
                default: 1,
                parseHTML: element => Number(element.getAttribute("data-width-ratio")) || 1,
                renderHTML: attributes => ({
                    "data-width-ratio": attributes.widthRatio || 1
                })
            },
            fill: { default: "#dbeafe" },
            stroke: { default: "#2563eb" },
            strokeWidth: { default: 3 }
        };
    },

    parseHTML() {
        return [{
            tag: "div[data-illustration]",
            getAttrs: element => {
                const el = element as HTMLElement;
                const image = el.querySelector("img[data-illustration-preview]");

                return {
                    scene: (() => {
                        const value = el.getAttribute("data-scene");
                        if (!value) return null;
                        try { return JSON.parse(value); }
                        catch { return value; }
                    })(),
                    preview: image?.getAttribute("src") || null,
                    kind: el.getAttribute("data-kind") || "rectangle",
                    width: Number(el.getAttribute("data-width")) || 320,
                    height: Number(el.getAttribute("data-height")) || 180,
                    x: Number(el.getAttribute("data-x")) || 40,
                    y: Number(el.getAttribute("data-y")) || 40,
                    widthRatio: Number(el.getAttribute("data-width-ratio")) || 1,
                    fill: el.getAttribute("data-fill") || "#dbeafe",
                    stroke: el.getAttribute("data-stroke") || "#2563eb",
                    strokeWidth: Number(el.getAttribute("data-stroke-width")) || 3
                };
            }
        }];
    },

    renderHTML({ HTMLAttributes }) {
        const a = HTMLAttributes;

        const wrapper = mergeAttributes({
            "data-illustration": "true",
            "data-scene": a.scene ? (typeof a.scene === "string" ? a.scene : JSON.stringify(a.scene)) : null,
            "data-kind": a.kind,
            "data-width": a.width,
            "data-height": a.height,
            "data-x": a.x,
            "data-y": a.y,
            "data-width-ratio": a.widthRatio || 1,
            "data-fill": a.fill,
            "data-stroke": a.stroke,
            "data-stroke-width": a.strokeWidth,
            style: `position:relative;width:100%;height:auto;max-width:100%;margin:20px 0;box-sizing:border-box;`
        });

        if (a.preview) {
            return [
                "div",
                wrapper,
                ["img", {
                    src: a.preview,
                    alt: "Lesson illustration",
                    "data-illustration-preview": "true",
                    style: `display:block;width:${(Number(a.widthRatio) || 1) * 100}%;height:auto;max-width:none;object-fit:contain;`
                }]
            ];
        }

        const common = {
            fill: a.kind === "line" || a.kind === "arrow" ? "none" : a.fill,
            stroke: a.stroke,
            "stroke-width": a.strokeWidth,
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
        };

        let drawing: any[];

        switch (a.kind) {
            case "circle":
                drawing = [["circle", { cx: 100, cy: 60, r: 46, ...common }]];
                break;
            case "rounded-rectangle":
                drawing = [["rect", { x: 12, y: 12, width: 176, height: 96, rx: 18, ...common }]];
                break;
            case "oval":
                drawing = [["ellipse", { cx: 100, cy: 60, rx: 86, ry: 46, ...common }]];
                break;
            case "triangle":
                drawing = [["polygon", { points: "100,10 190,108 10,108", ...common }]];
                break;
            case "diamond":
                drawing = [["polygon", { points: "100,8 192,60 100,112 8,60", ...common }]];
                break;
            case "pentagon":
                drawing = [["polygon", { points: "100,8 190,45 155,110 45,110 10,45", ...common }]];
                break;
            case "hexagon":
                drawing = [["polygon", { points: "48,10 152,10 192,60 152,110 48,110 8,60", ...common }]];
                break;
            case "line":
                drawing = [["line", { x1: 12, y1: 60, x2: 188, y2: 60, ...common }]];
                break;
            case "arrow":
                drawing = [
                    ["line", { x1: 12, y1: 60, x2: 170, y2: 60, ...common }],
                    ["polygon", { points: "170,42 192,60 170,78", fill: a.stroke, stroke: a.stroke }]
                ];
                break;
            default:
                drawing = [["rect", { x: 12, y: 12, width: 176, height: 96, ...common }]];
        }

        return [
            "div",
            wrapper,
            ["svg", {
                xmlns: "http://www.w3.org/2000/svg",
                viewBox: "0 0 200 120",
                width: "100%",
                height: "100%",
                "aria-hidden": "true"
            }, ...drawing]
        ];
    }
});




