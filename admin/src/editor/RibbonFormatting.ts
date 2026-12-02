import { Extension } from "@tiptap/core";

export const RibbonFormatting = Extension.create({
    name: "ribbonFormatting",

    addGlobalAttributes() {
        return [
            {
                types: ["textStyle"],
                attributes: {
                    fontSize: {
                        default: null,
                        parseHTML: element => element.style.fontSize || null,
                        renderHTML: attributes => {
                            if (!attributes.fontSize) return {};
                            return { style: `font-size: ${attributes.fontSize}` };
                        }
                    }
                }
            },
            {
                types: ["paragraph", "heading", "listItem", "taskItem"],
                attributes: {
                    indent: {
                        default: 0,
                        parseHTML: element => {
                            const margin = element.style.marginLeft;
                            if (!margin) return 0;
                            return Math.max(0, Math.round(parseFloat(margin) / 24));
                        },
                        renderHTML: attributes => {
                            const indent = Number(attributes.indent || 0);
                            if (!indent) return {};
                            return { style: `margin-left: ${indent * 24}px` };
                        }
                    }
                }
            },
            {
                types: ["paragraph"],
                attributes: {
                    paragraphStyle: {
                        default: "normal",
                        parseHTML: element =>
                            element.getAttribute("data-paragraph-style") || "normal",
                        renderHTML: attributes => {
                            if (attributes.paragraphStyle === "normal") return {};
                            return {
                                "data-paragraph-style": attributes.paragraphStyle
                            };
                        }
                    }
                }
            }
        ];
    }
});
