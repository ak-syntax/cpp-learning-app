import { API_BASE_URL } from "./api";

type PlaybackResponse = {
    url: string;
    expiresIn?: number;
};

export function mountLessonVideos(
    root: HTMLElement,
    lessonId: number
): () => void {
    const controllers: AbortController[] = [];

    const blocks = Array.from(
        root.querySelectorAll<HTMLElement>("[data-video-block='true'], [data-video-block]")
    );

    blocks.forEach((block) => {
        const videoId = block.dataset.videoId?.trim();

        if (!videoId) {
            block.textContent = "Video unavailable: missing video ID.";
            return;
        }

        const controller = new AbortController();
        controllers.push(controller);

        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.setAttribute("playsinline", "");
        video.setAttribute("webkit-playsinline", "");
        video.setAttribute("aria-label", "Lesson video");
        video.style.display = "block";
        video.style.width = "100%";
        video.style.maxWidth = "100%";
        video.style.height = "auto";

        block.replaceChildren(video);

        void (async () => {
            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/videos/playback/${lessonId}/${encodeURIComponent(videoId)}`,
                    {
                        method: "POST",
                        signal: controller.signal
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result?.error || `Video request failed (${response.status}).`
                    );
                }

                const playback = result as PlaybackResponse;

                if (!playback.url) {
                    throw new Error("The server did not return a playback URL.");
                }

                if (controller.signal.aborted || !block.isConnected) return;

                video.src = new URL(playback.url, API_BASE_URL).toString();
                video.load();
            } catch (error) {
                if (controller.signal.aborted) return;

                console.error("Could not load lesson video:", error);

                const message = document.createElement("p");
                message.textContent =
                    error instanceof Error
                        ? error.message
                        : "Could not load this video.";
                block.replaceChildren(message);
            }
        })();
    });

    return () => {
        controllers.forEach((controller) => controller.abort());

        blocks.forEach((block) => {
            const video = block.querySelector("video");
            if (video) {
                video.pause();
                video.removeAttribute("src");
                video.load();
            }
        });
    };
}