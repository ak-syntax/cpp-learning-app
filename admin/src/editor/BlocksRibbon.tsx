import type { Editor } from "@tiptap/core";
import { CircleHelp, Sigma, Code2, Video } from "lucide-react";

type Props = {
    editor: Editor;
};

const blockGroups = [
    { label: "Video", icon: Video, enabled: true },
    { label: "Question", icon: CircleHelp, enabled: false },
    { label: "Math", icon: Sigma, enabled: false },
    { label: "Code", icon: Code2, enabled: false }
];

function BlocksRibbon({ editor }: Props) {
    return (
        <div className="editor-ribbon blocks-ribbon">
            {blockGroups.map(({ label, icon: Icon, enabled }) => (
                <section className="ribbon-group" key={label}>
                    <div className="ribbon-tools">
                        <button
                            type="button"
                            className="insert-ribbon-button"
                            disabled={!enabled}
                            title={enabled ? "Insert video block" : `${label} block will be implemented later`}
                            onClick={() => {
                                if (!enabled) return;
                                editor.chain().focus().insertContent({
                                    type: "videoBlock",
                                    attrs: { src: "" }
                                }).run();
                            }}
                        >
                            <Icon size={20} />
                            <span>{label}</span>
                        </button>
                    </div>
                    <span className="ribbon-group-title">{label}</span>
                </section>
            ))}
        </div>
    );
}

export default BlocksRibbon;

