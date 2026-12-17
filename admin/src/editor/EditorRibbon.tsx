import type { Editor } from "@tiptap/core";
import HomeRibbon from "./HomeRibbon";
import InsertRibbon from "./InsertRibbon";
import BlocksRibbon from "./BlocksRibbon";

type Props = {
    editor: Editor;
    activeTab: "home" | "insert" | "blocks";
};

function EditorRibbon({ editor, activeTab }: Props) {
    if (activeTab === "home") {
        return <HomeRibbon editor={editor} />;
    }

    if (activeTab === "blocks") {
        return <BlocksRibbon editor={editor} />;
    }

    return <InsertRibbon editor={editor} />;
}

export default EditorRibbon;
