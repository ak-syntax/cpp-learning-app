import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import {
    Excalidraw,
    exportToSvg,
    getCommonBounds,
    sceneCoordsToViewportCoords,
    serializeAsJSON
} from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";

type ExcalidrawAPI = Parameters<
    NonNullable<ComponentProps<typeof Excalidraw>["excalidrawAPI"]>
>[0];
type ExcalidrawOnChange = NonNullable<ComponentProps<typeof Excalidraw>["onChange"]>;
type ExcalidrawElements = Parameters<ExcalidrawOnChange>[0];
type ExcalidrawAppState = Parameters<ExcalidrawOnChange>[1];

type DrawingTool =
    | "selection" | "rectangle" | "diamond" | "ellipse"
    | "arrow" | "line" | "freedraw" | "text" | "eraser" | "hand";

const CANVAS_HORIZONTAL_PADDING = 24;

function getCanvasHeight(
    elements: ExcalidrawElements,
    appState: ExcalidrawAppState
): number {
    const visibleElements = elements.filter(element => !element.isDeleted);
    if (visibleElements.length === 0) return 360;

    const [, , , maxY] = getCommonBounds(visibleElements);
    const bottom =
        sceneCoordsToViewportCoords(
            { sceneX: 0, sceneY: maxY },
            appState
        ).y - appState.offsetTop;

    return Math.max(360, Math.ceil(bottom + 24));
}

function getCanvasWidth(
    elements: ExcalidrawElements,
    appState: ExcalidrawAppState,
    availableWidth: number
): { width: number | null; scrollX: number | null } {
    const visibleElements = elements.filter(element => !element.isDeleted);
    if (visibleElements.length === 0) {
        return { width: null, scrollX: null };
    }

    const [minX, , maxX] = getCommonBounds(visibleElements);
    const zoom = appState.zoom.value;
    const left =
        sceneCoordsToViewportCoords({ sceneX: minX, sceneY: 0 }, appState).x -
        appState.offsetLeft;
    const right =
        sceneCoordsToViewportCoords({ sceneX: maxX, sceneY: 0 }, appState).x -
        appState.offsetLeft;

    if (
        left >= CANVAS_HORIZONTAL_PADDING &&
        right <= availableWidth - CANVAS_HORIZONTAL_PADDING
    ) {
        return { width: null, scrollX: null };
    }

    const contentWidth = Math.ceil(
        (maxX - minX) * zoom + CANVAS_HORIZONTAL_PADDING * 2
    );
    const width = Math.max(availableWidth, contentWidth);
    const nextScrollX =
        appState.scrollX + (CANVAS_HORIZONTAL_PADDING - left) / zoom;

    return {
        width: width > availableWidth ? width : null,
        scrollX: Math.abs(nextScrollX - appState.scrollX) > 0.5
            ? nextScrollX
            : null
    };
}

function parseScene(scene: unknown) {
    if (!scene) return undefined;
    if (typeof scene === "object") return scene;
    if (typeof scene !== "string") return undefined;
    try {
        return JSON.parse(scene);
    } catch {
        return undefined;
    }
}

function IllustrationView({
    node,
    editor,
    getPos,
    updateAttributes,
    selected
}: NodeViewProps) {
    const apiRef = useRef<ExcalidrawAPI | null>(null);
    const pendingToolRef = useRef<DrawingTool | null>(null);
    const workspaceRef = useRef<HTMLElement | null>(null);
    const previewRef = useRef<HTMLDivElement | null>(null);
    const updateAttributesRef = useRef(updateAttributes);
    const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [error, setError] = useState("");
    const [canvasHeight, setCanvasHeight] = useState<number | null>(null);
    const [canvasWidth, setCanvasWidth] = useState<number | null>(null);

    updateAttributesRef.current = updateAttributes;

    const initialData = useMemo(
        () => parseScene(node.attrs.scene),
        [node.attrs.scene]
    );

    useEffect(() => {
        let cancelled = false;
        const preview = previewRef.current;

        if (selected || !preview) return;

        preview.replaceChildren();

        const scene = parseScene(node.attrs.scene) as any;
        if (!scene || !Array.isArray(scene.elements)) return;

        const elements = scene.elements.filter(
            (element: any) => !element.isDeleted
        );
        if (elements.length === 0) return;

        exportToSvg({
            elements,
            appState: {
                ...(scene.appState || {}),
                exportBackground: false
            },
            files: scene.files || {}
        }).then((svg: SVGSVGElement) => {
            if (cancelled || !previewRef.current) return;
            svg.style.display = "block";
            svg.style.width = "100%";
            svg.style.height = "auto";
            svg.style.maxWidth = "100%";
            previewRef.current.replaceChildren(svg);
        }).catch((error: unknown) => {
            console.error("[Illustration] Preview export failed:", error);
        });

        return () => {
            cancelled = true;
        };
    }, [selected, node.attrs.scene]);
    function selectIllustration() {
        const pos = getPos();
        if (typeof pos !== "number") return;
        editor.commands.setNodeSelection(pos);
        window.dispatchEvent(
            new CustomEvent("lesson-illustration-focus", { detail: { pos } })
        );
    }

    function syncCanvasLayout(
        elements: ExcalidrawElements,
        appState: ExcalidrawAppState,
        repositionContent = false
    ) {
        const nextHeight = getCanvasHeight(elements, appState);
        setCanvasHeight(nextHeight);
        if (nextHeight !== Number(node.attrs.height ?? 0)) {
            updateAttributesRef.current({ height: nextHeight });
        }

        const availableWidth = Math.max(
            1,
            workspaceRef.current?.clientWidth || appState.width
        );
        const layout = getCanvasWidth(elements, appState, availableWidth);
        setCanvasWidth(layout.width);

        if (repositionContent && layout.scrollX !== null) {
            apiRef.current?.updateScene({
                appState: { scrollX: layout.scrollX }
            });
        }
    }

    useEffect(() => {
        if (!selected) {
            apiRef.current = null;
            setCanvasHeight(null);
            setCanvasWidth(null);
            return;
        }

        const workspace = workspaceRef.current;
        const handleWheel = (event: WheelEvent) => {
            if (event.ctrlKey || event.metaKey) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }

            const lessonWorkspace = workspace
                ?.closest(".editor-workspace-layout")
                ?.querySelector<HTMLElement>(".editor-workspace");
            if (!lessonWorkspace) return;

            const horizontalDelta = event.shiftKey
                ? event.deltaY
                : event.deltaX;
            const verticalDelta = event.shiftKey ? 0 : event.deltaY;
            const hasHorizontalOverflow =
                !!workspace && workspace.scrollWidth > workspace.clientWidth;
            const scrollHorizontally =
                horizontalDelta !== 0 && hasHorizontalOverflow;
            const scrollVertically = verticalDelta !== 0;

            if (!scrollHorizontally && !scrollVertically) return;

            const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE
                ? 16
                : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
                    ? lessonWorkspace.clientHeight
                    : 1;
            event.preventDefault();
            event.stopPropagation();
            if (scrollVertically) {
                lessonWorkspace.scrollTop += verticalDelta * unit;
            }
            if (scrollHorizontally && workspace) {
                workspace.scrollLeft += horizontalDelta * unit;
            }
        };

        const handleTool = (event: Event) => {
            const tool = (event as CustomEvent<DrawingTool>).detail;
            if (!tool) return;

            const api = apiRef.current;
            if (!api) {
                pendingToolRef.current = tool;
                return;
            }

            api.setActiveTool({ type: tool });
        };

        workspace?.addEventListener("wheel", handleWheel, {
            capture: true,
            passive: false
        });
        window.addEventListener("lesson-illustration-tool", handleTool);

        return () => {
            if (saveTimerRef.current) {
                clearTimeout(saveTimerRef.current);
                saveTimerRef.current = null;
            }
            workspace?.removeEventListener("wheel", handleWheel, true);
            window.removeEventListener("lesson-illustration-tool", handleTool);
        };
    }, [selected]);

    return (
        <NodeViewWrapper
            className="lesson-illustration-node lesson-illustration-placeholder"
            contentEditable={false}
        >
            {selected ? (
                <section
                    className="illustration-drawing-workspace"
                    aria-label="Lesson illustration canvas"
                    ref={workspaceRef}
                >
                    <div
                        className="illustration-drawing-canvas"
                        style={{
                            ...(canvasHeight ? { height: `${canvasHeight}px` } : {}),
                            ...(canvasWidth ? { width: `${canvasWidth}px` } : {})
                        }}
                    >
                        <Excalidraw
                            initialData={initialData}
                            onChange={(elements, appState) => {
                                syncCanvasLayout(elements, appState);

                                if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
                                saveTimerRef.current = setTimeout(() => {
                                    saveTimerRef.current = null;
                                    const api = apiRef.current;
                                    if (!api) return;
                                    try {
                                        const scene = JSON.parse(serializeAsJSON(
                                            api.getSceneElementsIncludingDeleted(),
                                            api.getAppState(),
                                            api.getFiles(),
                                            "local"
                                        ));
                                        updateAttributesRef.current({ scene });
                                        setError("");
                                    } catch (cause) {
                                        setError(cause instanceof Error ? cause.message : "Could not update the illustration.");
                                    }
                                }, 400);
                            }}
                            onPointerUp={() => {
                                const api = apiRef.current;
                                if (!api) return;

                                syncCanvasLayout(
                                    api.getSceneElements(),
                                    api.getAppState(),
                                    true
                                );

                                if (saveTimerRef.current) {
                                    clearTimeout(saveTimerRef.current);
                                    saveTimerRef.current = null;
                                }

                                try {
                                    const scene = JSON.parse(serializeAsJSON(
                                        api.getSceneElementsIncludingDeleted(),
                                        api.getAppState(),
                                        api.getFiles(),
                                        "local"
                                    ));
                                    updateAttributesRef.current({ scene });
                                    setError("");
                                } catch (cause) {
                                    setError(cause instanceof Error ? cause.message : "Could not update the illustration.");
                                }
                            }}
                            excalidrawAPI={api => {
                                apiRef.current = api;
                                if (api) {
                                    syncCanvasLayout(
                                        api.getSceneElements(),
                                        api.getAppState(),
                                        true
                                    );
                                }
                                if (api && pendingToolRef.current) {
                                    api.setActiveTool({ type: pendingToolRef.current });
                                    pendingToolRef.current = null;
                                }
                            }}
                            theme="light"
                            autoFocus={false}
                            UIOptions={{
                                canvasActions: {
                                    changeViewBackgroundColor: false,
                                    clearCanvas: false,
                                    export: false,
                                    loadScene: false,
                                    saveToActiveFile: false,
                                    toggleTheme: false,
                                    saveAsImage: false
                                }
                            }}
                        />
                    </div>
                    {error && (
                        <p className="illustration-editor-error" role="alert">
                            {error}
                        </p>
                    )}
                </section>
            ) : (
                <div
                    className="illustration-scene-placeholder"
                    ref={previewRef}
                    onClick={selectIllustration}
                    role="button"
                    tabIndex={0}
                    aria-label="Select illustration"
                >
                    {!node.attrs.scene ? "Illustration" : null}
                </div>
            )}
        </NodeViewWrapper>
    );
}

export const Illustration = Node.create({
    name: "illustration",
    group: "block",
    atom: true,
    draggable: false,
    selectable: true,

    addAttributes() {
        return {
            scene: {
                default: null,
                parseHTML: element => {
                    const value = element.getAttribute("data-scene");
                    if (!value) return null;
                    try { return JSON.parse(value); }
                    catch { return value; }
                },
                renderHTML: attributes =>
                    attributes.scene ? { "data-scene": attributes.scene } : {}
            },
x: { default: 40 },
            y: { default: 40 },
            width: { default: 0 },
            widthRatio: {
                default: 1,
                parseHTML: element => Number(element.getAttribute("data-width-ratio")) || 1,
                renderHTML: attributes => ({
                    "data-width-ratio": attributes.widthRatio || 1
                })
            },


            height: { default: 360 },
            kind: { default: "rectangle" },
            fill: { default: "none" },
            stroke: { default: "#000000" },
            strokeWidth: { default: 2 }
        };
    },

    parseHTML() {
        return [{
            tag: "div[data-illustration]",
            getAttrs: element => {
                const el = element as HTMLElement;
                return {
                    scene: (() => {
                        const value = el.getAttribute("data-scene");
                        if (!value) return null;
                        try { return JSON.parse(value); }
                        catch { return value; }
                    })(),
                    x: Number(el.getAttribute("data-x")) || 40,
                    y: Number(el.getAttribute("data-y")) || 40,
                    width: Number(el.getAttribute("data-width")) || 0,
                    widthRatio: Number(el.getAttribute("data-width-ratio")) || 1,


                    height: Number(el.getAttribute("data-height")) || 360,
                    kind: el.getAttribute("data-kind") || "rectangle",
                    fill: el.getAttribute("data-fill") || "none",
                    stroke: el.getAttribute("data-stroke") || "#000000",
                    strokeWidth: Number(el.getAttribute("data-stroke-width")) || 2,
                };
            }
        }];
    },

    renderHTML({ HTMLAttributes }) {
        const {
            width,
            widthRatio,


            height,
            x,
            y,
            scene,
            ...legacyAttrs
        } = HTMLAttributes;

        return [
            "div",
            mergeAttributes({
                "data-illustration": "true",
                "data-scene": scene ? (typeof scene === "string" ? scene : JSON.stringify(scene)) : null,
                "data-x": x || 40,
                "data-y": y || 40,
                "data-width": width || 0,
                "data-width-ratio": widthRatio || 1,


                "data-height": height || 360,
                "data-kind": legacyAttrs.kind || "rectangle",
                "data-fill": legacyAttrs.fill || "none",
                "data-stroke": legacyAttrs.stroke || "#000000",
                "data-stroke-width": legacyAttrs.strokeWidth || 2,
                style: "display:block;width:100%;max-width:100%;border:0;background:transparent;"
            }),
            ["div", { "data-legacy-illustration": "true" }, ""]
        ];
    },

    addNodeView() {
        return ReactNodeViewRenderer(IllustrationView, {
            stopEvent: ({ event }) => {
                const target = event.target;
                return target instanceof Element && Boolean(target.closest(".excalidraw"));
            }
        });
    }
});

































