import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { TableMap } from "@tiptap/pm/tables";

type ResizeDrag = {
    table: HTMLTableElement;
    tablePos: number;
    columns: HTMLTableColElement[];
    widths: number[];
    startWidths: number[];
    columnIndex: number;
    startX: number;
    edge: "left" | "right" | "inside";
};

const MIN_COLUMN_WIDTH = 25;
const HANDLE_DISTANCE = 7;

export const IndependentTableResize = Extension.create({
    name: "independentTableResize",

    addProseMirrorPlugins() {
        return [
            new Plugin({
                view: view => {
                    let drag: ResizeDrag | null = null;

                    const getTablePosition = (table: HTMLTableElement) => {
                        const row = table.querySelector("tr");
                        if (!row) return null;

                        try {
                            const position = view.posAtDOM(row, 0);
                            const resolved = view.state.doc.resolve(position);

                            for (let depth = resolved.depth; depth >= 0; depth--) {
                                if (resolved.node(depth).type.name === "table") {
                                    return resolved.before(depth);
                                }
                            }
                        } catch {
                            return null;
                        }

                        return null;
                    };

                    const getColumns = (table: HTMLTableElement) => {
                        const colgroup = table.querySelector(":scope > colgroup");

                        return colgroup
                            ? Array.from(colgroup.children).filter(
                                (element): element is HTMLTableColElement =>
                                    element instanceof HTMLTableColElement
                            )
                            : [];
                    };

                    const getBoundary = (
                        table: HTMLTableElement,
                        clientX: number
                    ) => {
                        const columns = getColumns(table);
                        if (!columns.length) return null;

                        const rects = columns.map(column =>
                            column.getBoundingClientRect()
                        );

                        const boundaries = [
                            rects[0].left,
                            ...rects.map(rect => rect.right)
                        ];

                        let nearestIndex = -1;
                        let nearestDistance = Infinity;

                        boundaries.forEach((boundary, index) => {
                            const distance = Math.abs(clientX - boundary);

                            if (distance < nearestDistance) {
                                nearestDistance = distance;
                                nearestIndex = index;
                            }
                        });

                        if (nearestDistance > HANDLE_DISTANCE) return null;

                        if (nearestIndex === 0) {
                            return {
                                columns,
                                columnIndex: 0,
                                edge: "left" as const
                            };
                        }

                        if (nearestIndex === columns.length) {
                            return {
                                columns,
                                columnIndex: columns.length - 1,
                                edge: "right" as const
                            };
                        }

                        return {
                            columns,
                            columnIndex: nearestIndex - 1,
                            edge: "inside" as const
                        };
                    };

                    const updatePreview = (
                        current: ResizeDrag,
                        clientX: number
                    ) => {
                        const delta = clientX - current.startX;

                        if (current.edge === "inside") {
                            const leftIndex = current.columnIndex;
                            const rightIndex = leftIndex + 1;

                            const leftStart = current.startWidths[leftIndex];
                            const rightStart = current.startWidths[rightIndex];

                            // Transfer width between adjacent columns.
                            // The combined width of the two columns stays constant.
                            const appliedDelta = Math.max(
                                MIN_COLUMN_WIDTH - leftStart,
                                Math.min(delta, rightStart - MIN_COLUMN_WIDTH)
                            );

                            current.widths[leftIndex] =
                                leftStart + appliedDelta;

                            current.widths[rightIndex] =
                                rightStart - appliedDelta;
                        } else {
                            const index = current.columnIndex;
                            const startWidth = current.startWidths[index];

                            const proposedWidth = current.edge === "left"
                                ? startWidth - delta
                                : startWidth + delta;

                            const nextWidth = Math.max(
                                MIN_COLUMN_WIDTH,
                                proposedWidth
                            );

                            current.widths[index] = nextWidth;
                        }

                        current.columns.forEach((column, index) => {
                            const width = current.widths[index];

                            column.style.width = `${width}px`;
                            column.style.minWidth = `${width}px`;
                        });

                        const totalWidth = current.widths.reduce(
                            (sum, width) => sum + width,
                            0
                        );

                        current.table.style.width = `${totalWidth}px`;
                        current.table.style.minWidth = `${totalWidth}px`;
                    };

                    const commitResize = (current: ResizeDrag) => {
                        const state = view.state;
                        const tableNode = state.doc.nodeAt(current.tablePos);

                        if (!tableNode || tableNode.type.name !== "table") return;

                        const map = TableMap.get(tableNode);
                        const transaction = state.tr;
                        const updatedCells = new Set<number>();

                        for (let row = 0; row < map.height; row++) {
                            let column = 0;

                            while (column < map.width) {
                                const offset = map.map[row * map.width + column];
                                const cell = tableNode.nodeAt(offset);

                                if (!cell) {
                                    column++;
                                    continue;
                                }

                                const colspan = Math.max(
                                    1,
                                    Number(cell.attrs.colspan) || 1
                                );

                                if (!updatedCells.has(offset)) {
                                    const cellWidths = current.widths
                                        .slice(column, column + colspan)
                                        .map(width => Math.round(width));

                                    transaction.setNodeMarkup(
                                        current.tablePos + 1 + offset,
                                        undefined,
                                        {
                                            ...cell.attrs,
                                            colwidth: cellWidths
                                        },
                                        cell.marks
                                    );

                                    updatedCells.add(offset);
                                }

                                column += colspan;
                            }
                        }

                        if (transaction.docChanged) {
                            view.dispatch(transaction);
                        }
                    };

                    const removeWindowListeners = () => {
                        const win = view.dom.ownerDocument.defaultView;

                        win?.removeEventListener("pointermove", onPointerMove);
                        win?.removeEventListener("pointerup", onPointerUp);
                        win?.removeEventListener("pointercancel", onPointerCancel);
                    };

                    const onPointerMove = (event: PointerEvent) => {
                        if (drag) {
                            updatePreview(drag, event.clientX);
                            return;
                        }

                        const target = event.target;

                        if (!(target instanceof Element)) {
                            view.dom.style.cursor = "";
                            return;
                        }

                        const table = target.closest("table");

                        view.dom.style.cursor =
                            table instanceof HTMLTableElement &&
                            getBoundary(table, event.clientX)
                                ? "col-resize"
                                : "";
                    };

                    const onPointerUp = () => {
                        if (!drag) return;

                        const current = drag;
                        drag = null;

                        removeWindowListeners();
                        view.dom.style.cursor = "";

                        commitResize(current);
                    };

                    const onPointerCancel = () => {
                        drag = null;

                        removeWindowListeners();
                        view.dom.style.cursor = "";
                    };

                    const onPointerDown = (event: PointerEvent) => {
                        if (event.button !== 0) return;

                        const target = event.target;
                        if (!(target instanceof Element)) return;

                        const table = target.closest("table");
                        if (!(table instanceof HTMLTableElement)) return;

                        const boundary = getBoundary(table, event.clientX);
                        if (!boundary) return;

                        const tablePos = getTablePosition(table);
                        if (tablePos === null) return;

                        const widths = boundary.columns.map(column =>
                            Math.max(
                                MIN_COLUMN_WIDTH,
                                column.getBoundingClientRect().width
                            )
                        );

                        const win = view.dom.ownerDocument.defaultView;

                        drag = {
                            table,
                            tablePos,
                            columns: boundary.columns,
                            widths: [...widths],
                            startWidths: [...widths],
                            columnIndex: boundary.columnIndex,
                            startX: event.clientX,
                            edge: boundary.edge
                        };

                        event.preventDefault();

                        win?.addEventListener("pointermove", onPointerMove);
                        win?.addEventListener("pointerup", onPointerUp);
                        win?.addEventListener("pointercancel", onPointerCancel);
                    };

                    view.dom.addEventListener("pointerdown", onPointerDown);
                    view.dom.addEventListener("pointermove", onPointerMove);

                    return {
                        destroy() {
                            view.dom.removeEventListener("pointerdown", onPointerDown);
                            view.dom.removeEventListener("pointermove", onPointerMove);

                            removeWindowListeners();
                        }
                    };
                }
            })
        ];
    }
});


