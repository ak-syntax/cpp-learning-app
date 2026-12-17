import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { Excalidraw, exportToBlob, serializeAsJSON } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";

type ExcalidrawAPI = Parameters<
    NonNullable<ComponentProps<typeof Excalidraw>["excalidrawAPI"]>
>[0];

type DrawingTool =
    | "selection"
    | "rectangle"
    | "diamond"
    | "ellipse"
    | "arrow"
    | "line"
    | "freedraw"
    | "text"
    | "eraser"
    | "hand";

type Props = {
    initialScene?: string | null;
    onSave: (scene: string, image: string) => void;
};

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") resolve(reader.result);
            else reject(new Error("Could not read illustration image."));
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

export default function IllustrationEditor({ initialScene, onSave }: Props) {
    const apiRef = useRef<ExcalidrawAPI | null>(null);
    const [error, setError] = useState("");

    let initialData: any = undefined;

    if (initialScene) {
        try {
            initialData = JSON.parse(initialScene);
        } catch {
            initialData = undefined;
        }
    }

    useEffect(() => {
        const handleTool = (event: Event) => {
            const tool = (event as CustomEvent<DrawingTool>).detail;
            if (!tool) return;

            apiRef.current?.setActiveTool({
                type: tool
            });
        };

        const handleSave = () => {
            void saveIllustration();
        };

        window.addEventListener("lesson-illustration-tool", handleTool);
        window.addEventListener("lesson-illustration-save", handleSave);

        return () => {
            window.removeEventListener("lesson-illustration-tool", handleTool);
            window.removeEventListener("lesson-illustration-save", handleSave);
        };
    });

    async function saveIllustration() {
        const api = apiRef.current;
        if (!api) return;

        setError("");

        try {
            const elements = api.getSceneElements();
            const appState = api.getAppState();
            const files = api.getFiles();
            const scene = serializeAsJSON(elements, appState, files, "local");

            const blob = await exportToBlob({
                elements,
                appState: { ...appState, exportBackground: true },
                files,
                mimeType: "image/png",
                exportPadding: 16
            });

            onSave(scene, await blobToDataUrl(blob));
        } catch (cause) {
            setError(
                cause instanceof Error
                    ? cause.message
                    : "Could not export the illustration."
            );
        }
    }

    return (
        <section className="illustration-drawing-workspace" aria-label="Illustration drawing workspace">
            <div className="illustration-drawing-canvas">
                <Excalidraw
                    initialData={initialData}
                    excalidrawAPI={api => {
                        apiRef.current = api;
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
            {error && <p className="illustration-editor-error">{error}</p>}
        </section>
    );
}

