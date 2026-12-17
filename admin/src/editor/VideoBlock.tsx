import { useState } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";


const API = "http://localhost:3000/api/videos";
const AUTH_KEY = "admin-video-session";

async function adminToken(): Promise<string | null> {
    let token = sessionStorage.getItem(AUTH_KEY);
    if (token) {
        try { if (JSON.parse(atob(token.split(".")[0])).exp > Date.now() + 30_000) return token; } catch { /* request a fresh Admin session */ }
        sessionStorage.removeItem(AUTH_KEY);
    }
    const password = window.prompt("Admin password to manage lesson videos:");
    if (!password) return null;
    const response = await fetch(`${API}/admin/session`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (!response.ok) throw new Error("Admin video authorization failed.");
    const createdToken = String((await response.json()).token || "");
    if (!createdToken) throw new Error("Admin authorization response was invalid.");
    sessionStorage.setItem(AUTH_KEY, createdToken);
    return createdToken;
}

function VideoBlockView({ node, updateAttributes }: NodeViewProps) {
    const videoId = String(node.attrs.videoId ?? "");
    const legacySrc = String(node.attrs.src ?? "");
    const [progress, setProgress] = useState<number | null>(null);
    const [error, setError] = useState("");
    const [retainedIds, setRetainedIds] = useState<string[]>([]);

    async function upload(file?: File) {
        if (!file) return;
        setError(""); setProgress(0);
        try {
            const token = await adminToken();
            if (!token) { setProgress(null); return; }
            const xhr = new XMLHttpRequest();
            const result = await new Promise<any>((resolve, reject) => {
                xhr.open("POST", `${API}/upload`);
                xhr.setRequestHeader("Authorization", `Bearer ${token}`);
                xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
                xhr.setRequestHeader("X-Video-Filename", encodeURIComponent(file.name));
                xhr.upload.onprogress = event => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100)); };
                xhr.onerror = () => reject(new Error("Upload connection failed."));
                xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve(JSON.parse(xhr.responseText)) : reject(new Error(JSON.parse(xhr.responseText).error || "Upload failed."));
                xhr.send(file);
            });
            if (videoId) setRetainedIds(previous => [...previous, videoId]);
            updateAttributes({ videoId: result.id, src: "" });
            setProgress(null);
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Upload failed."); setProgress(null); }
    }

    async function deleteStoredVideo(id: string, current = false) {
        if (!id || !window.confirm("Delete this video from Telegram storage? This cannot be undone.")) return;
        try {
            const token = await adminToken();
            if (!token) return;
            const response = await fetch(`${API}/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
            if (!response.ok) throw new Error("Could not delete the stored video.");
            if (current) { updateAttributes({ videoId: "" }); }
            else setRetainedIds(previous => previous.filter(retained => retained !== id));
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Delete failed."); }
    }

    return <NodeViewWrapper className="lesson-video-block" contentEditable={false}>
        <label className="lesson-video-source-label">Upload lesson video
            <input type="file" accept="video/*" onChange={event => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} />
        </label>
        {progress !== null && <p role="status">Uploading video: {progress}%</p>}
        {videoId && <div><span>Video stored in lesson</span> <button type="button" onClick={() => void deleteStoredVideo(videoId, true)}>Delete from storage</button></div>}
        {retainedIds.map(id => <div key={id}><span>Previous video retained in storage</span> <button type="button" onClick={() => void deleteStoredVideo(id)}>Delete previous video</button></div>)}
        {legacySrc && !videoId && <p>This saved video link is from the previous format. Upload a video file to store it privately.</p>}
        {error && <p role="alert">{error}</p>}
    </NodeViewWrapper>;
}

export const VideoBlock = Node.create({
    name: "videoBlock", group: "block", atom: true, selectable: true, draggable: true,
    addAttributes() {
        return {
            src: { default: "", parseHTML: element => element.getAttribute("data-video-src") || "", renderHTML: attributes => attributes.src ? { "data-video-src": attributes.src } : {} },
            videoId: { default: "", parseHTML: element => element.getAttribute("data-video-id") || "", renderHTML: attributes => attributes.videoId ? { "data-video-id": attributes.videoId } : {} }
        };
    },
    parseHTML() { return [{ tag: "div[data-video-block]" }]; },
    renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-video-block": "true" }), ""]; },
    addNodeView() { return ReactNodeViewRenderer(VideoBlockView); }
});




