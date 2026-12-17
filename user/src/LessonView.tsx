import { useEffect, useRef } from "react";

import DOMPurify from "dompurify";
import { generateHTML } from "@tiptap/core";
import { exportToSvg } from "@excalidraw/excalidraw";
import { lessonExtensions } from "./lessonExtensions";
import { mountLessonVideos } from "./lessonVideoPlayer";

import hljs from "highlight.js";
import "highlight.js/styles/atom-one-dark.css";
import { convertLatexToMarkup } from "mathlive/ssr";
import "mathlive/fonts.css";
import "mathlive/static.css";

type Lesson = {
    id: number;
    chapter_id: number;
    title: string;
    content: string | { type: "doc"; content: any[] };
};

type LessonViewProps = {
    lesson: Lesson;
};

function hasMeaningfulContent(element: HTMLElement): boolean {
    const text = (element.textContent || "")
        .replace(/\u00a0/g, " ")
        .trim();

    const meaningfulChildSelector =
        "img, svg, video, audio, iframe, table, pre, canvas, [data-content-block], [data-code-mount], [data-illustration], .cm-editor";
    const hasMediaOrBlock =
        element.matches(meaningfulChildSelector) ||
        Boolean(element.querySelector(meaningfulChildSelector));

    return Boolean(text || hasMediaOrBlock);
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function renderCodeBlocks(content: DocumentFragment): void {
    content
        .querySelectorAll<HTMLElement>(
            "[data-code-snippet='true'], [data-code-mount]"
        )
        .forEach((element) => {
            // Process the outer code block, not its nested mount.
            if (
                element.matches("[data-code-mount]") &&
                element.closest("[data-code-snippet='true']")
            ) {
                return;
            }

            const block = element.matches("[data-code-snippet='true']")
                ? element
                : element;

            const mount = block.querySelector<HTMLElement>(
                "[data-code-mount]"
            );

            const source =
                block.dataset.code ??
                mount?.dataset.code ??
                block.querySelector(".cm-content")?.textContent ??
                mount?.textContent ??
                "";

            const code = source.replace(/\r\n?/g, "\n");
            const lines = code.split("\n");

            let highlightedCode: string;

            try {
                highlightedCode = hljs.highlight(code, {
                    language: "cpp",
                }).value;
            } catch {
                highlightedCode = escapeHtml(code);
            }

            const gutter = lines
                .map(
                    (_, index) =>
                        `<span class="lesson-code-line-number">${index + 1}</span>`
                )
                .join("");

const expectedOutput = block.querySelector<HTMLElement>("details");
const outputHiddenCode = block.dataset.outputHiddenCode === "true";
const outputArea = block.querySelector<HTMLElement>(
    "[data-output-hidden-code-content='true']"
);

const outputText = outputArea?.textContent?.trim() ?? "";

const codeAndOutput = block.dataset.codeAndOutput === "true";
const codeAndOutputArea = block.querySelector<HTMLElement>(
    "[data-code-and-output-content='true']"
);
const codeAndOutputText = codeAndOutputArea?.textContent?.trim() ?? "";
            block.classList.add("lesson-code-block");
            block.removeAttribute("contenteditable");
            block.style.cssText = "";

            block.innerHTML = `
    ${
        outputHiddenCode
            ? `
                <div class="lesson-output-hidden-code">
                    <div class="lesson-code-header">
                        <span>OUTPUT</span>
                    </div>
                    <pre class="lesson-output-content">${escapeHtml(outputText || "Program output will appear here.")}</pre>
                </div>
                <details class="lesson-hidden-code-details">
                    <summary>Show Code</summary>
            `
            : ""
    }
    <div class="lesson-code-header">
        <span>C++</span>
        <button
            type="button"
            class="lesson-code-run"
            data-run-code="true"
            aria-label="Run code"
            title="Run code"
        >
            <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <polygon points="6 3 20 12 6 21 6 3"/>
            </svg>
            <span>Run Code</span>
        </button>
        <button
            type="button"
            class="lesson-code-copy"
            data-copy-code="true"
            aria-label="Copy code"
            title="Copy code"
        >
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                <rect x="8" y="8" width="13" height="13" rx="2"/>
                <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>
            </svg>
        </button>
    </div>
    <div class="lesson-code-body">
        <div class="lesson-code-gutter" aria-hidden="true">${gutter}</div>
        <pre class="lesson-code-pre"><code class="hljs language-cpp">${highlightedCode}</code></pre>
    </div>
    ${
        codeAndOutput
            ? `
                <div class="lesson-output-hidden-code">
                    <div class="lesson-code-header">
                        <span>OUTPUT</span>
                    </div>
                    <pre class="lesson-output-content">${escapeHtml(codeAndOutputText || "Program output will appear here.")}</pre>
                </div>
            `
            : ""
    }
    ${outputHiddenCode ? "</details>" : ""}
`;

            if (expectedOutput) {
                block.appendChild(expectedOutput);
            }
        });
}

function cleanConditionalBranchTables(content: DocumentFragment): void {
    content
        .querySelectorAll<HTMLElement>(
            '[data-content-block="conditional-branch-table"]'
        )
        .forEach((block) => {
            block
                .querySelectorAll(
                    "[data-conditional-branch-toolbar='true'], [data-conditional-branch-action='true']"
                )
                .forEach((control) => control.remove());

            const wrapper = block.querySelector<HTMLElement>(
                "[data-conditional-branch-wrapper='true']"
            );

            const display = wrapper ?? block;

            display.style.border = "none";
            display.style.borderRadius = "0";
            display.style.background = "transparent";
            display.style.padding = "0";
            display.style.margin = "16px 0";
            display.style.width = "100%";
            display.style.overflowX = "auto";

            display
                .querySelectorAll<HTMLElement>("th, td")
                .forEach((cell) => {
                    cell.removeAttribute("contenteditable");
                    cell.removeAttribute("tabindex");
                });

            if (wrapper) {
                block.replaceWith(wrapper);
            }
        });
}

function renderMathBlocks(content: DocumentFragment): void {
    content
        .querySelectorAll<HTMLElement>('[data-math-block="true"]')
        .forEach((block) => {
            block
                .querySelectorAll("[data-math-admin-ui='true']")
                .forEach((element) => element.remove());

            block
                .querySelectorAll<HTMLButtonElement>(
                    'button[title="Add another mathematical expression"]'
                )
                .forEach((button) => button.remove());

            block
                .querySelectorAll<HTMLButtonElement>(
                    'button[title="Add another mathematical expression"]'
                )
                .forEach((button) => button.remove());

            block
                .querySelectorAll<HTMLElement>("[contenteditable]")
                .forEach((element) => {
                    element.removeAttribute("contenteditable");
                });

            block
                .querySelectorAll<HTMLElement>("[data-math-expression='true']")
                .forEach((expression) => {
                    const latex = expression.dataset.latex?.trim() || "";
                    const originalDescription =
                        expression.querySelector<HTMLElement>(
                            "[data-math-expression-description='true']"
                        );

                    const description = originalDescription
                        ? (originalDescription.cloneNode(true) as HTMLElement)
                        : null;

                    if (description) {
                        description.removeAttribute("contenteditable");
                        description.removeAttribute(
                            "data-math-expression-description"
                        );
                    }

                    expression.replaceChildren();

                    expression.style.display = "flex";
                    expression.style.flexDirection = "column";
                    expression.style.alignItems = "flex-start";
                    expression.style.gap = "6px";
                    expression.style.margin = "12px 0";

                    if (description?.textContent?.trim()) {
                        expression.appendChild(description);
                    }

                    if (latex) {
                        try {
                            const mathDisplay = document.createElement("div");
                            mathDisplay.className = "student-math-expression";
                            mathDisplay.style.maxWidth = "100%";
                            mathDisplay.style.overflowX = "visible";
mathDisplay.style.overflowY = "visible";
                            mathDisplay.innerHTML = convertLatexToMarkup(
                                latex,
                                { defaultMode: "math" }
                            );
                            expression.appendChild(mathDisplay);
                        } catch {
                            // Preserve the description if rendering fails.
                        }
                    }

                    if (!expression.hasChildNodes()) {
                        expression.remove();
                    }
                });

            block
                .querySelectorAll(
                    "math-field, [data-math-remove='true'], [data-math-admin-ui='true']"
                )
                .forEach((element) => element.remove());

            block.style.border = "none";
            block.style.background = "transparent";
        });
}
function renderMultipleChoiceBlocks(content: DocumentFragment): void {
    let questionIndex = 0;

    content
        .querySelectorAll<HTMLElement>(
            '[data-content-block="multiple-choice"]'
        )
        .forEach((block) => {
            const directChild = (selector: string): HTMLElement | null =>
                Array.from(block.children).find((child) =>
                    child.matches(selector)
                ) as HTMLElement | undefined ?? null;

            const question = directChild('[data-mcq-question="true"]');
            const optionsContainer = directChild('[data-mcq-options="true"]');
            const explanation = directChild('[data-mcq-explanation="true"]');

            if (!question || !optionsContainer) {
                block.remove();
                return;
            }

            const options = Array.from(optionsContainer.children).filter(
                (child) => child.matches('[data-mcq-option="true"]')
            ) as HTMLElement[];

            if (options.length < 2) {
                block.remove();
                return;
            }

            const mode =
                block.dataset.mcqMode === "multiple" ? "multiple" : "single";

            questionIndex += 1;

            block
                .querySelectorAll(
                    '[data-mcq-admin-ui="true"], ' +
                    '[data-mcq-admin-toolbar="true"], ' +
                    '[data-mcq-option-controls="true"], ' +
                    '[data-mcq-correct-control="true"], ' +
                    '[data-mcq-action]'
                )
                .forEach((element) => element.remove());

            block
                .querySelectorAll<HTMLElement>("[contenteditable]")
                .forEach((element) => {
                    element.removeAttribute("contenteditable");
                    element.removeAttribute("tabindex");
                });

            const learnerBlock = document.createElement("section");
            learnerBlock.className = "lesson-mcq";
            learnerBlock.dataset.mcqLearner = "true";
            learnerBlock.dataset.mcqMode = mode;

            const questionElement = document.createElement("div");
            questionElement.className = "lesson-mcq-question";
            questionElement.innerHTML = question.innerHTML;
            learnerBlock.appendChild(questionElement);

            const optionsElement = document.createElement("div");
            optionsElement.className = "lesson-mcq-options";
            optionsElement.setAttribute("role", "group");
            optionsElement.setAttribute(
                "aria-label",
                mode === "multiple"
                    ? "Select all correct answers"
                    : "Select one answer"
            );

            options.forEach((option, index) => {
                const optionContent = Array.from(option.children).find(
                    (child) =>
                        child.matches('[data-mcq-option-content="true"]')
                ) as HTMLElement | undefined;

                const row = document.createElement("label");
                row.className = "lesson-mcq-option";
                row.dataset.mcqOptionRow = "true";

                const input = document.createElement("input");
                input.type = mode === "multiple" ? "checkbox" : "radio";
                input.name = `lesson-mcq-${questionIndex}`;
                input.value = String(index);
                input.dataset.mcqChoice = "true";
                input.dataset.mcqCorrect =
                    option.dataset.mcqCorrect === "true" ? "true" : "false";

                const optionText = document.createElement("span");
                optionText.className = "lesson-mcq-option-content";
                optionText.innerHTML = optionContent
                    ? optionContent.innerHTML
                    : option.innerHTML;

                row.append(input, optionText);
                optionsElement.appendChild(row);
            });

            learnerBlock.appendChild(optionsElement);

            const actions = document.createElement("div");
            actions.className = "lesson-mcq-actions";

            const checkButton = document.createElement("button");
            checkButton.type = "button";
            checkButton.className = "lesson-mcq-check";
            checkButton.textContent = "Check answer";
            checkButton.dataset.mcqLearnerAction = "check";
            actions.appendChild(checkButton);

            const feedback = document.createElement("p");
            feedback.className = "lesson-mcq-feedback";
            feedback.dataset.mcqFeedback = "true";
            feedback.setAttribute("aria-live", "polite");

            learnerBlock.append(actions, feedback);

            if (explanation && hasMeaningfulContent(explanation)) {
                const explanationButton = document.createElement("button");
                explanationButton.type = "button";
                explanationButton.className = "lesson-mcq-explanation-toggle";
                explanationButton.textContent = "Show explanation";
                explanationButton.dataset.mcqLearnerAction = "explanation";

                const explanationPanel = document.createElement("div");
                explanationPanel.className = "lesson-mcq-explanation";
                explanationPanel.dataset.mcqExplanationPanel = "true";
                explanationPanel.hidden = true;
                explanationPanel.innerHTML = explanation.innerHTML;

                actions.appendChild(explanationButton);
                learnerBlock.appendChild(explanationPanel);
            }

            block.replaceWith(learnerBlock);
        });
}
function cleanLessonContent(html: string): string {
    const template = document.createElement("template");
    template.innerHTML = html;

    const content = template.content;
    renderMathBlocks(content);
    cleanConditionalBranchTables(content);

    // Remove the admin-only Note / Callout theme selector.
    content
        .querySelectorAll("[data-note-type-select='true']")
        .forEach((selector) => selector.remove());

    // Display only table content; remove all authoring controls.
    content
        .querySelectorAll<HTMLElement>(
            '[data-content-block="basic-table"], [data-content-block="syntax-reference-table"], [data-content-block="comparison-table"], [data-content-block="variable-trace-table"]'
        )
        .forEach((block) => {
            block
                .querySelectorAll(
                    "[data-table-toolbar='true'], [data-comparison-toolbar='true'], [data-table-type-toolbar='true'], [data-column-config-toolbar='true'], [data-syntax-header-editor='true'], [data-variable-trace-toolbar='true']"
                )
                .forEach((control) => control.remove());

            block
                .querySelectorAll(
                    "[data-variable-trace-column-actions='true'], [data-variable-trace-row-actions='true']"
                )
                .forEach((control) => control.remove());
            // Variable Trace Table: remove admin-only UI from rendered copies.
            if (block.matches('[data-content-block="variable-trace-table"]')) {
                block
                    .querySelectorAll<HTMLElement>(
                        "[data-variable-trace-actions-cell='true']"
                    )
                    .forEach((cell) => cell.remove());

                block
                    .querySelectorAll<HTMLElement>(
                        "[data-variable-trace-changed='true']"
                    )
                    .forEach((cell) => {
                        cell.style.removeProperty("background-color");
                        cell.removeAttribute("data-variable-trace-changed");
                    });
            }

            const wrapper = block.querySelector<HTMLElement>(
                "[data-table-wrapper='true'], [data-comparison-wrapper='true'], [data-variable-trace-wrapper='true']"
            );

            if (wrapper) {
                wrapper.style.border = "none";
                wrapper.style.borderRadius = "0";
                wrapper.style.background = "transparent";
                wrapper.style.padding = "0";
                wrapper.style.margin = "16px 0";
                wrapper.style.width = "100%";
                wrapper.style.overflowX = "auto";

                wrapper
                    .querySelectorAll<HTMLElement>("th, td")
                    .forEach((cell) => {
                        cell.removeAttribute("contenteditable");
                        cell.removeAttribute("tabindex");
                    });

                wrapper
                    .querySelectorAll<HTMLElement>("[data-table-cell='true']")
                    .forEach((cell) => {
                        cell.removeAttribute("contenteditable");
                        cell.removeAttribute("tabindex");
                        cell.style.removeProperty("outline");
                        cell.style.removeProperty("outline-offset");
                    });

                block.replaceWith(wrapper);
            } else {
                block.style.border = "none";
                block.style.borderRadius = "0";
                block.style.background = "transparent";
                block.style.padding = "0";
            }
        });
    content
        .querySelectorAll<HTMLElement>("[data-common-mistake='true']")
        .forEach((block) => {
            block
                .querySelectorAll<HTMLElement>(
                    "[data-common-mistake-section]"
                )
                .forEach((section) => {
                    const area = section.querySelector<HTMLElement>(
                        "[data-common-mistake-content]"
                    );

                    if (!area || !hasMeaningfulContent(area)) {
                        section.remove();
                    }
                });

            if (!block.querySelector("[data-common-mistake-section]")) {
                block.remove();
            }
        });

    content
        .querySelectorAll<HTMLElement>("[data-note-content]")
        .forEach((area) => {
            if (!hasMeaningfulContent(area)) {
                area.closest<HTMLElement>("[data-content-block]")?.remove();
            }
        });

    content
        .querySelectorAll<HTMLElement>("[data-definition-block='true']")
        .forEach((block) => {
            const term = block.querySelector<HTMLElement>(
                "[data-definition-term]"
            );
            const meaning = block.querySelector<HTMLElement>(
                "[data-definition-meaning]"
            );

            if (!term?.textContent?.trim() || !meaning?.textContent?.trim()) {
                block.remove();
            }
        });

    content
        .querySelectorAll<HTMLElement>("[data-content-block]")
        .forEach((block) => {
            const areas = block.querySelectorAll<HTMLElement>(
                "[data-note-content], [data-common-mistake-content]"
            );

            areas.forEach((area) => {
                while (area.lastElementChild) {
                    const last = area.lastElementChild as HTMLElement;

                    if (
                        last.tagName !== "P" &&
                        last.tagName !== "DIV"
                    ) {
                        break;
                    }

                    if (hasMeaningfulContent(last)) {
                        break;
                    }

                    last.remove();
                }
            });
        });

    // Convert saved CodeMirror blocks into read-only lesson code blocks.
    // Convert hidden expected output into a learner-expandable section.
    content
        .querySelectorAll<HTMLElement>("[data-hidden-output-section='true']")
        .forEach((section) => {
            const outputArea = section.querySelector<HTMLElement>(
                "[data-hidden-output-content='true']"
            );

            const details = document.createElement("details");
            details.style.cssText = [
                "box-sizing:border-box",
                "width:100%",
                "margin-top:8px",
                "border:1px solid #3c3c3c",
                "border-radius:6px",
                "background:#1e1e1e",
                "overflow:hidden"
            ].join(";");

            const summary = document.createElement("summary");
            summary.textContent = "Show Expected Output";
            summary.style.cssText = [
                "padding:12px 14px",
                "background:#252526",
                "color:#cccccc",
                "font:600 12px Arial,sans-serif",
                "letter-spacing:.5px",
                "cursor:pointer",
                "user-select:none"
            ].join(";");

            details.appendChild(summary);

            if (outputArea) {
                const output = document.createElement("pre");

                const outputHtml = outputArea.innerHTML
                    .replace(/<br\s*\/?>/gi, "\n")
                    .replace(/<\/(div|p|li)>/gi, "\n")
                    .replace(/<(div|p|li)\b[^>]*>/gi, "");

                const outputTextContainer = document.createElement("div");
                outputTextContainer.innerHTML = outputHtml;

                output.textContent = (outputTextContainer.textContent ?? "")
                    .replace(/\r\n?/g, "\n")
                    .replace(/^\n+|\n+$/g, "");

                output.style.cssText = [
                    "box-sizing:border-box",
                    "width:100%",
                    "min-height:40px",
                    "margin:0",
                    "padding:16px",
                    "overflow-x:auto",
                    "white-space:pre-wrap",
                    "overflow-wrap:normal",
                    "font-family:Consolas,'Courier New',monospace",
                    "font-size:14px",
                    "line-height:1.25",
                    "color:#d4d4d4",
                    "background:#1e1e1e"
                ].join(";");

                details.appendChild(output);
            }

            section.replaceWith(details);
        });

    // Convert saved CodeMirror blocks into read-only lesson code blocks.
    renderCodeBlocks(content);

    // Convert admin MCQ blocks into interactive learner questions.
    renderMultipleChoiceBlocks(content);

    Array.from(content.children).forEach((child) => {
        const element = child as HTMLElement;

        if (
            (element.tagName === "P" || element.tagName === "DIV") &&
            !hasMeaningfulContent(element) &&
            !element.querySelector(
                "[data-content-block], [data-note-content], [data-definition-block]"
            )
        ) {
            const previous = element.previousElementSibling;
            const next = element.nextElementSibling;

            if (
                previous?.matches("[data-content-block]") ||
                next?.matches("[data-content-block]")
            ) {
                element.remove();
            }
        }
    });

    while (content.lastElementChild) {
        const last = content.lastElementChild as HTMLElement;

        if (
            (last.tagName === "P" || last.tagName === "DIV") &&
            !hasMeaningfulContent(last) &&
            !last.querySelector(
                "[data-content-block], [data-note-content], [data-definition-block]"
            )
        ) {
            last.remove();
        } else {
            break;
        }
    }

    // Give every learner table its own horizontal scroll container.
    content.querySelectorAll<HTMLTableElement>("table").forEach((table) => {
        const existingWrapper = table.closest<HTMLElement>(
            "[data-table-wrapper='true'], [data-comparison-wrapper='true'], [data-variable-trace-wrapper='true'], .tableWrapper, .lesson-table-scroll"
        );

        if (existingWrapper) {
            existingWrapper.classList.add("lesson-table-scroll");
            return;
        }

        const wrapper = document.createElement("div");
        wrapper.className = "lesson-table-scroll";
        table.parentNode?.insertBefore(wrapper, table);
        wrapper.appendChild(table);
    });

    return template.innerHTML;
}


async function handleLessonContentClick(
    event: React.MouseEvent<HTMLDivElement>
) {
    const target = event.target;

   if (!(target instanceof Element)) return;

    const mcqOption = target.closest<HTMLElement>(
        "[data-mcq-option-row='true']"
    );

    if (mcqOption) {
        const mcq = mcqOption.closest<HTMLElement>("[data-mcq-learner='true']");

        if (mcq) {
            const feedback = mcq.querySelector<HTMLElement>(
                "[data-mcq-feedback='true']"
            );

            if (feedback) feedback.textContent = "";

            mcq.querySelectorAll<HTMLElement>("[data-mcq-option-row='true']")
                .forEach((row) => row.removeAttribute("data-result"));
        }

        return;
    }

    const mcqAction = target.closest<HTMLButtonElement>(
        "[data-mcq-learner-action]"
    );

    if (mcqAction) {
        const mcq = mcqAction.closest<HTMLElement>(
            "[data-mcq-learner='true']"
        );

        if (!mcq) return;

        if (mcqAction.dataset.mcqLearnerAction === "explanation") {
            const panel = mcq.querySelector<HTMLElement>(
                "[data-mcq-explanation-panel='true']"
            );

            if (panel) {
                panel.hidden = !panel.hidden;
                mcqAction.textContent = panel.hidden
                    ? "Show explanation"
                    : "Hide explanation";
            }

            return;
        }

        if (mcqAction.dataset.mcqLearnerAction === "check") {
            const inputs = Array.from(
                mcq.querySelectorAll<HTMLInputElement>(
                    "[data-mcq-choice='true']"
                )
            );

            const selected = inputs.filter((input) => input.checked);
            const correct = inputs.filter(
                (input) => input.dataset.mcqCorrect === "true"
            );

            const feedback = mcq.querySelector<HTMLElement>(
                "[data-mcq-feedback='true']"
            );

            if (!feedback) return;

            if (selected.length === 0) {
                feedback.textContent = "Select an answer first.";
                return;
            }

            const selectedValues = selected.map((input) => input.value);
            const correctValues = correct.map((input) => input.value);

            const isCorrect =
                selectedValues.length === correctValues.length &&
                selectedValues.every((value) =>
                    correctValues.includes(value)
                );

            inputs.forEach((input) => {
                const row = input.closest<HTMLElement>(
                    "[data-mcq-option-row='true']"
                );

                if (!row) return;

                if (input.dataset.mcqCorrect === "true") {
                    row.dataset.result = "correct";
                } else if (input.checked) {
                    row.dataset.result = "incorrect";
                } else {
                    row.removeAttribute("data-result");
                }
            });

            feedback.textContent = isCorrect
                ? "Correct!"
                : "Incorrect. The correct answer is highlighted.";

            return;
        }
    }

const runButton = target.closest<HTMLButtonElement>(
    "[data-run-code='true']"
);

if (runButton) {
    window.dispatchEvent(new Event("cpp-open-coming-soon"));
    return;
}

const button = target.closest<HTMLButtonElement>(
    "[data-copy-code='true']"
);

    if (!button) return;

    const block = button.closest(".lesson-code-block");
    const code = block?.querySelector("code")?.textContent ?? "";

    try {
        await navigator.clipboard.writeText(code);

        button.title = "Copied!";
        button.setAttribute("aria-label", "Code copied");
        button.style.color = "#98c379";

        window.setTimeout(() => {
            button.title = "Copy code";
            button.setAttribute("aria-label", "Copy code");
            button.style.color = "";
        }, 1500);
    } catch {
        button.title = "Copy failed";
    }
}

function getLessonHTML(content: Lesson["content"]): string {
    if (typeof content === "string") return content;

    if (content?.type !== "doc" || !Array.isArray(content.content)) {
        return "";
    }

    const legacyNodes = content.content;

    if (legacyNodes.every(node =>
        node?.type === "html" && typeof node.value === "string"
    )) {
        return legacyNodes.map(node => node.value).join("");
    }

    const generatedHTML = content.content.map((node: any) => {
return generateHTML(
            { type: "doc", content: [node] } as any,
            lessonExtensions
        );
    }).join("");

    return generatedHTML;
}

function LessonView({ lesson }: LessonViewProps) {
    const contentRef = useRef<HTMLDivElement>(null);
    const lessonHTML = getLessonHTML(lesson.content);
    const sanitizedContent = DOMPurify.sanitize(lessonHTML, {
        USE_PROFILES: { html: true },
        ADD_ATTR: [
            "data-hidden-output-section",
            "data-hidden-output-content",
            "data-output-hidden-code",
            "data-output-hidden-code-output",
            "data-output-hidden-code-content",
            "data-code-and-output",
            "data-code-and-output-output",
            "data-code-and-output-content",
            "data-video-block",
            "data-video-id",
            "data-video-src",
            "data-illustration",
            "data-scene",
            "data-kind",
            "data-width",
            "data-width-ratio",
            "data-height",
            "data-x",
            "data-y",
            "data-fill",
            "data-stroke",
            "data-stroke-width",
        ],
    });

   const safeContent = DOMPurify.sanitize(
    cleanLessonContent(sanitizedContent),
    {
        USE_PROFILES: { html: true },
        ADD_TAGS: ["svg", "rect", "circle", "ellipse", "polygon", "line", "path"],
        ADD_ATTR: [
            "width",
            "height",
            "viewBox",
            "fill",
            "stroke",
            "stroke-width",
            "stroke-linecap",
            "stroke-linejoin",
            "aria-hidden",
            "x",
            "y",
            "rx",
            "ry",
            "cx",
            "cy",
            "r",
            "points",
            "x1",
            "y1",
            "x2",
            "y2",
            "d",
            "xmlns",
            "data-illustration",
            "data-illustration-preview",
            "data-video-block",
            "data-video-id",
            "data-video-src",
            "data-scene",
            "data-kind",
            "data-width",
            "data-width-ratio",
            "data-height",
            "data-x",
            "data-y",
            "data-fill",
            "data-stroke",
            "data-stroke-width",
        ],
    }
);

    useEffect(() => {
        const root = contentRef.current;
        if (!root) return;

        let cancelled = false;
        const cleanupVideos = mountLessonVideos(root, lesson.id);
async function renderIllustrations() {

            const illustrations = Array.from(
                root!.querySelectorAll<HTMLElement>("[data-illustration][data-scene]")
            );

            await Promise.all(illustrations.map(async (container) => {
                try {
                    const scene = JSON.parse(container.getAttribute("data-scene") || "");
                    if (!Array.isArray(scene.elements)) return;

                    const elements = scene.elements.filter(
                        (element: any) => element && element.isDeleted !== true
                    );

                    if (!elements.length) {
                        container.replaceChildren();
                        return;
                    }

                    const svg = await exportToSvg({
                        elements,
                        appState: {
                            ...(scene.appState || {}),
                            exportBackground: false
                        },
                        files: scene.files || {},
                        exportPadding: 16,
                        skipInliningFonts: true
                    });

                    if (cancelled) return;

                    svg.setAttribute("role", "img");
                    svg.setAttribute("aria-label", "Lesson illustration");
                    svg.style.display = "block";
                    // Fill the lesson content workspace at every screen size.
                    svg.style.width = "100%";
                    svg.style.height = "auto";
                    svg.style.maxWidth = "none";
                    svg.style.flex = "none";

                    container.style.display = "block";
                    container.style.height = "auto";
                    container.style.minHeight = "0";
                    container.style.minWidth = "0";
                    container.style.width = "100%";
                    container.style.maxWidth = "100%";
                    container.style.overflowX = "auto";
                    container.style.overflowY = "hidden";
                    container.style.boxSizing = "border-box";
                    container.replaceChildren(svg);

                } catch (error) {
                    console.error("Could not render lesson illustration:", error);
                }
            }));
        }

        void renderIllustrations();

        return () => {
            cancelled = true;
            cleanupVideos();
        };
    }, [safeContent, lesson.id]);


    return (
        <article className="lesson-view">
            <header className="lesson-header">
                <p className="lesson-eyebrow">LESSON</p>
                <h1>{lesson.title}</h1>
            </header>

           <div
    className="lesson-content"
    ref={contentRef}
    onClick={handleLessonContentClick}
    dangerouslySetInnerHTML={{ __html: safeContent }}
/>
        </article>
    );
}

export default LessonView;



















