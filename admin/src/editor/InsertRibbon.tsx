import { useState } from "react";
import type { Editor } from "@tiptap/core";
import { Image as ImageIcon, Table2 } from "lucide-react";

type Props = {
    editor: Editor;
};

function InsertRibbon({ editor }: Props) {
    const [tablePickerOpen, setTablePickerOpen] = useState(false);
    const [headerRow, setHeaderRow] = useState(true);
    const [selectedSize, setSelectedSize] = useState({ rows: 3, cols: 3 });

    function insertTable(rows: number, cols: number) {
        editor.chain().focus().insertTable({
            rows,
            cols,
            withHeaderRow: headerRow
        }).run();
        setTablePickerOpen(false);
    }

    function openIllustrationEditor() {
        const position = editor.state.selection.from;

        editor.chain().focus().insertContentAt(position, {
            type: "illustration",
            attrs: { scene: null, preview: null, height: 360 },
        }).run();

        const insertedNode = editor.state.doc.nodeAt(position);
        if (insertedNode?.type.name !== "illustration") return;

        editor.commands.setNodeSelection(position);
        window.dispatchEvent(
            new CustomEvent("lesson-illustration-focus", {
                detail: { pos: position }
            })
        );
    }

    return (
        <div className="editor-ribbon insert-ribbon">
            <section className="ribbon-group">
                <div className="ribbon-tools">
                    <button
                        type="button"
                        className="insert-ribbon-button"
                        onMouseDown={event => event.preventDefault()}
                        onClick={openIllustrationEditor}
                    >
                        <ImageIcon size={20} />
                        <span>Illustration</span>
                    </button>
                </div>
                <span className="ribbon-group-title">Illustrations</span>
            </section>

            <section className="ribbon-group">
                <div className="ribbon-tools">
                    <button
                        type="button"
                        className="insert-ribbon-button"
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => setTablePickerOpen(true)}
                    >
                        <Table2 size={20} />
                        <span>Table</span>
                    </button>
                </div>
                <span className="ribbon-group-title">Tables</span>
            </section>

            {tablePickerOpen && (
                <div
                    className="insert-table-backdrop"
                    onMouseDown={() => setTablePickerOpen(false)}
                >
                    <div
                        className="insert-table-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Insert table"
                        onMouseDown={event => event.stopPropagation()}
                    >
                        <div className="insert-table-modal-header">
                            <div>
                                <h2>Insert table</h2>
                                <p>Choose the number of rows and columns.</p>
                            </div>
                            <button
                                type="button"
                                className="insert-table-close"
                                onClick={() => setTablePickerOpen(false)}
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>

                        <div className="insert-table-size">
                            {Array.from({ length: 10 }, (_, rowIndex) => (
                                <div className="insert-table-grid-row" key={rowIndex}>
                                    {Array.from({ length: 10 }, (_, colIndex) => {
                                        const rows = rowIndex + 1;
                                        const cols = colIndex + 1;
                                        const selected =
                                            rows <= selectedSize.rows &&
                                            cols <= selectedSize.cols;

                                        return (
                                            <button
                                                key={colIndex}
                                                type="button"
                                                className={`insert-table-grid-cell${selected ? " selected" : ""}`}
                                                aria-label={`${rows} rows by ${cols} columns`}
                                                title={`${rows} × ${cols}`}
                                                onMouseEnter={() => setSelectedSize({ rows, cols })}
                                                onFocus={() => setSelectedSize({ rows, cols })}
                                                onClick={() => insertTable(rows, cols)}
                                            />
                                        );
                                    })}
                                </div>
                            ))}
                        </div>

                        <div className="insert-table-size-label">
                            {selectedSize.rows} × {selectedSize.cols}
                        </div>

                        <label className="insert-table-header-option">
                            <input
                                type="checkbox"
                                checked={headerRow}
                                onChange={event => setHeaderRow(event.target.checked)}
                            />
                            Header row
                        </label>

                        <div className="insert-table-modal-footer">
                            <button
                                type="button"
                                className="insert-table-cancel"
                                onClick={() => setTablePickerOpen(false)}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="insert-table-confirm"
                                onClick={() => insertTable(selectedSize.rows, selectedSize.cols)}
                            >
                                Insert table
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}

export default InsertRibbon;




