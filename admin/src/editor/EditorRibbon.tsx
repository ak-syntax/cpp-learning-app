import type { Editor } from "@tiptap/core";
import HomeRibbon from "./HomeRibbon";

type Props = {
    editor: Editor;
    activeTab: "home" | "insert";
};

function EditorRibbon({ editor, activeTab }: Props) {
    if (activeTab === "home") {
        return <HomeRibbon editor={editor} />;
    }

    return <div className="editor-ribbon" />;
}

export default EditorRibbon;
