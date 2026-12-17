import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import type { Editor } from "@tiptap/core";
import { CellSelection } from "@tiptap/pm/tables";

type Props = {
    editor: Editor;
    children: ReactNode;
};

type MenuPosition = {
    x: number;
    y: number;
};

type HoverTarget = {
    position: number;
    tableRect: DOMRect;
    rowRect: DOMRect;
    cellRect: DOMRect;
};

function TableContextMenu({ editor, children }: Props) {
    const [position, setPosition] = useState<MenuPosition | null>(null);
    const [hoverTarget, setHoverTarget] = useState<HoverTarget | null>(null);
    const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    function cancelHide() {
        if (hideTimer.current !== null) {
            clearTimeout(hideTimer.current);
            hideTimer.current = null;
        }
    }

    function scheduleHide() {
        cancelHide();
        hideTimer.current = setTimeout(() => {
            setHoverTarget(null);
            hideTimer.current = null;
        }, 500);
    }

    useEffect(() => {
        return () => cancelHide();
    }, []);

    useEffect(() => {
        if (!position) return;

        function handlePointerDown(event: PointerEvent) {
            const target = event.target as HTMLElement;

            if (!target.closest(".table-context-menu")) {
                setPosition(null);
            }
        }

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setPosition(null);
            }
        }

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [position]);

    function handleMouseMove(event: MouseEvent<HTMLDivElement>) {
                cancelHide();
const target = event.target as HTMLElement;

        if (target.closest(".table-add-control")) return;

        const cell = target.closest("td, th") as HTMLTableCellElement | null;

        if (!cell || !event.currentTarget.contains(cell)) {
            if (!hoverTarget) return;

            const rect = hoverTarget.tableRect;
            const x = event.clientX;
            const y = event.clientY;

            const insideTable =
                x >= rect.left && x <= rect.right &&
                y >= rect.top && y <= rect.bottom;

            const rightTop = rect.top + rect.height / 2 - 45;
            const insideRightButtonArea =
                x >= rect.right && x <= rect.right + 53 &&
                y >= rightTop && y <= rightTop + 90;

            const bottomLeft = rect.left + rect.width / 2 - 45;
            const insideBottomButtonArea =
                x >= bottomLeft && x <= bottomLeft + 90 &&
                y >= rect.bottom && y <= rect.bottom + 53;

            if (!insideTable && !insideRightButtonArea && !insideBottomButtonArea) {
                cancelHide();
                setHoverTarget(null);
            }

            return;
        }

        const table = cell.closest("table");
        const row = cell.parentElement;

        if (!table || !row) {
            setHoverTarget(null);
            return;
        }

        const coordinates = editor.view.posAtCoords({
            left: event.clientX,
            top: event.clientY
        });

        if (!coordinates) {
            setHoverTarget(null);
            return;
        }

        setHoverTarget({
            position: coordinates.pos,
            tableRect: table.getBoundingClientRect(),
            rowRect: row.getBoundingClientRect(),
            cellRect: cell.getBoundingClientRect()
        });
    }

    function handleContextMenu(event: MouseEvent<HTMLDivElement>) {
        const target = event.target as HTMLElement;
        const cell = target.closest("td, th");

        if (!cell || !event.currentTarget.contains(cell)) {
            setPosition(null);
            return;
        }

        event.preventDefault();

        const coordinates = editor.view.posAtCoords({
            left: event.clientX,
            top: event.clientY
        });

        if (coordinates && !(editor.state.selection instanceof CellSelection)) {
            editor.commands.setTextSelection(coordinates.pos);
        }

        setPosition({
            x: Math.min(event.clientX, window.innerWidth - 250),
            y: Math.min(event.clientY, window.innerHeight - 390)
        });

        setHoverTarget(null);
    }

    function insertColumn() {
        if (!hoverTarget) return;

        editor.commands.setTextSelection(hoverTarget.position);
        editor.chain().focus().addColumnAfter().run();
        setHoverTarget(null);
    }

    function insertRow() {
        if (!hoverTarget) return;

        editor.commands.setTextSelection(hoverTarget.position);
        editor.chain().focus().addRowAfter().run();
        setHoverTarget(null);
    }

    function run(action: () => void) {
        action();
        setPosition(null);
    }

    const can = editor.can();

    return (
        <div
            className="table-context-area"
            onMouseMove={handleMouseMove}
            onMouseLeave={scheduleHide}
            onContextMenu={handleContextMenu}
        >
            {children}

            {hoverTarget && (
                <>
                    <button
                        type="button"
                        className="table-add-control table-add-column"
                                                onMouseEnter={cancelHide}
                        onMouseLeave={scheduleHide}
style={{
                            left: hoverTarget.tableRect.right + 8,
                            top: hoverTarget.tableRect.top + hoverTarget.tableRect.height / 2 - 45
                        }}
                        title="Insert column to the right"
                        aria-label="Insert column to the right"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={insertColumn}
                    >
                        +
                    </button>

                    <button
                        type="button"
                        className="table-add-control table-add-row"
                                                onMouseEnter={cancelHide}
                        onMouseLeave={scheduleHide}
style={{
                            left: hoverTarget.tableRect.left + hoverTarget.tableRect.width / 2 - 45,
                            top: hoverTarget.tableRect.bottom + 8
                        }}
                        title="Insert row below"
                        aria-label="Insert row below"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={insertRow}
                    >
                        +
                    </button>
                </>
            )}

            {position && (
                <div
                    className="table-context-menu"
                    style={{ left: position.x, top: position.y }}
                    role="menu"
                    aria-label="Table options"
                >
                    <div className="table-context-heading">Table</div>

                    <button type="button" role="menuitem"
                        disabled={!can.mergeCells()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(() => editor.chain().focus().mergeCells().run())}>
                        Merge selected cells
                    </button>

                    <button type="button" role="menuitem"
                        disabled={!can.splitCell()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(() => editor.chain().focus().splitCell().run())}>
                        Split merged cell
                    </button>

                    <div className="table-context-separator" />

                    <button type="button" role="menuitem"
                        disabled={!can.toggleHeaderRow()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(() => editor.chain().focus().toggleHeaderRow().run())}>
                        Toggle header row
                    </button>

                    <button type="button" role="menuitem"
                        disabled={!can.toggleHeaderColumn()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(() => editor.chain().focus().toggleHeaderColumn().run())}>
                        Toggle header column
                    </button>

                    <button type="button" role="menuitem"
                        disabled={!can.toggleHeaderCell()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(() => editor.chain().focus().toggleHeaderCell().run())}>
                        Toggle header cell
                    </button>

                    <div className="table-context-separator" />

                    <button type="button" role="menuitem"
                        className="table-context-danger"
                        disabled={!can.deleteRow()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(() => editor.chain().focus().deleteRow().run())}>
                        Delete row
                    </button>

                    <button type="button" role="menuitem"
                        className="table-context-danger"
                        disabled={!can.deleteColumn()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(() => editor.chain().focus().deleteColumn().run())}>
                        Delete column
                    </button>

                    <button type="button" role="menuitem"
                        className="table-context-danger"
                        disabled={!can.deleteTable()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => run(() => editor.chain().focus().deleteTable().run())}>
                        Delete table
                    </button>
                </div>
            )}
        </div>
    );
}

export default TableContextMenu;










