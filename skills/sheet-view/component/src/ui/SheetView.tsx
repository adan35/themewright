import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ConversionNote } from '../engine/doc-ast';
import { recalculate, shiftFormula } from '../engine/formula';
import {
  addSheet,
  cloneWorkbook,
  deleteCols,
  deleteRows,
  deleteSheet,
  duplicateSheet,
  insertCols,
  colMoveTarget,
  insertRows,
  moveCols,
  moveSheet,
  renameSheet,
  sortRows,
} from '../engine/sheet-ops';
import { applyColor, resolveStyle, targetFor } from '../engine/sheet-format';
import {
  colName,
  displayValue,
  editValue,
  parseInput,
  setCellRaw,
  sheetSize,
  type Cell,
  type Workbook,
} from '../engine/workbook';
import { SheetGrid, selectionRange, type ColMove, type Selection } from './SheetGrid';
import { SheetRibbon, type PaintScope, type SheetCommand } from './SheetRibbon';

import { SheetTabs } from './SheetTabs';
import { ColumnFilterPanel, FilterChips } from './ColumnFilter';
import {
  autoSum,
  columnValues,
  filteredColumns,
  filterRows,
  type ColumnFilter,
  type ColumnFilters,
} from '../engine/table-sheet';
import { PAINT_SCOPES, usePaintScope } from './paint';
import { useHost } from './host';

const GROUPS: SheetCommand[][] = [
  ['undo', 'redo'],
  ['row-above', 'row-below', 'delete-row'],
  ['col-left', 'col-right', 'delete-col', 'col-move-left', 'col-move-right'],
  ['sort-asc', 'sort-desc'],
  ['autosum', 'fill-down', 'fill-right'],
  ['filter', 'freeze-row', 'freeze-col'],
];

type SaveState = 'saved' | 'saving' | 'error';
const SAVE_DELAY = 700;

export type SheetPart = 'ribbon' | 'formula-bar' | 'stats' | 'tabs';
export type SaveFn = (workbook: Workbook) => void | Promise<void>;

/** A workbook to show. A new object starts over: selection, filters and undo are reset. */
export interface Book {
  workbook: Workbook;
  /** What reading the file could not keep. Any warning opens it view-only (see "Edit anyway"). */
  notes: ConversionNote[];
  saves: SaveQueue;
}

/**
 * Saves of one workbook. It lives outside the component, so a change that could not be stored is
 * still known when the sheet is taken off the page and put back. The save function goes with the
 * workbook: an app that opens another file swaps both, and the last changes must still go to the
 * file they were made in.
 */
export interface SaveQueue {
  waiting: { book: Workbook; store: SaveFn } | null;
  running: Promise<boolean>;
}

export interface SheetViewApi {
  /** Saves now what is waiting. Resolves to false when the changes could not be stored. */
  flush(): Promise<boolean>;
}

export interface SheetViewProps {
  book: Book;
  readOnly?: boolean;
  /** Parts not to draw. */
  hide?: readonly SheetPart[];
  /** Stores the workbook. Called 700 ms after the last change; a rejection shows "Not saved" and Retry. */
  save?: SaveFn;
  /** Every change, at once. */
  onChange(workbook: Workbook): void;
  onSelect?(selection: Selection & { sheet: number }): void;
  apiRef: { current: SheetViewApi | null };
}

/**
 * An Excel workbook in the sheet view. Opening never changes the file. Editing is a
 * deliberate step when the workbook has features that can't be written back (styling,
 * charts, merged cells).
 */
export function SheetView({
  book: source,
  readOnly = false,
  hide = [],
  save: saveFn,
  onChange,
  onSelect,
  apiRef,
}: SheetViewProps) {
  const { toast, toastError, dialogs } = useHost();
  const [wb, setWb] = useState<Workbook>(source.workbook);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [selection, setSelection] = useState<Selection>({ r: 0, c: 0 });
  const [unlocked, setUnlocked] = useState(false);
  const [save, setSave] = useState<SaveState>('saved');
  const [freeze, setFreeze] = useState({ rows: 0, cols: 0 });
  const warnings = source.notes.filter((n) => n.severity === 'warning');
  const lossy = warnings.length > 0 && !unlocked;
  const editable = !readOnly && !lossy;
  const [lastColors, setLastColors] = useState<{ bg?: string | null; fg?: string | null }>({});
  const [paintScope, setPaintScope] = usePaintScope(selection);
  // Column filters per sheet. They hide rows in the view only; `rows` are the source rows that
  // pass, fixed when the filter is applied so a row you just edited does not vanish under you.
  const [filtBySheet, setFiltBySheet] = useState<
    Record<number, { filters: ColumnFilters; rows: number[] }>
  >({});
  const [filterMode, setFilterMode] = useState(false);
  const [filterPanel, setFilterPanel] = useState<{ col: number; anchor: HTMLElement } | null>(null);
  const undo = useRef<Workbook[]>([]);
  const redo = useRef<Workbook[]>([]);
  const timer = useRef(0);
  const { saves } = source;

  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    // One save at a time, in order: a slow older save must never land on top of a newer one.
    return (saves.running = saves.running.then(async () => {
      const job = saves.waiting;
      if (!job) return true;
      saves.waiting = null;
      setSave('saving');
      try {
        await job.store(job.book);
        setSave(saves.waiting ? 'saving' : 'saved');
        return true;
      } catch (e) {
        saves.waiting ??= job;
        setSave('error');
        toastError('Unable to save the workbook.', e, {
          label: 'Retry',
          run: () => void flush(),
        });
        return false;
      }
    }));
  }, [toastError, saves]);

  // Save on leave. Back on the page after a save that failed: try again, so it is not forgotten.
  useEffect(() => {
    void saves.running.then((ok) => ok || flush());
    return () => void flush();
  }, [flush, saves]);
  useEffect(() => {
    apiRef.current = { flush };
  }, [apiRef, flush]);

  useEffect(() => onSelect?.({ ...selection, sheet: sheetIndex }), [selection, sheetIndex, onSelect]);

  /** Shows this state of the workbook, tells the app and schedules the save. */
  const publish = (next: Workbook) => {
    setWb(next);
    onChange(next);
    if (!saveFn) return;
    saves.waiting = { book: next, store: saveFn };
    setSave('saving');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), SAVE_DELAY);
  };

  // The sheet on screen. A version restore or undo can leave fewer sheets than the index says.
  const si = Math.max(0, Math.min(sheetIndex, wb.sheets.length - 1));

  // Row 1 is the header: it always shows and is never filtered.
  const HEADER_ROWS = 1;
  const cur = filtBySheet[si];
  const rowMap = cur && filteredColumns(cur.filters).length ? cur.rows : null;
  /** The sheet row behind a row of the (possibly filtered) grid. */
  const src = (r: number) => (rowMap ? (rowMap[r] ?? r) : r);
  const full = wb.sheets[si]!;
  const view = useMemo(
    () => (rowMap ? { ...full, rows: rowMap.map((i) => full.rows[i] ?? []) } : full),
    [full, rowMap],
  );
  const panelValues = useMemo(
    () =>
      filterPanel
        ? columnValues(full, filterPanel.col, cur?.filters ?? {}, HEADER_ROWS)
        : [],
    [full, filterPanel?.col, cur?.filters],
  );
  const colLabel = (c: number) => {
    const head = displayValue(full.rows[0]?.[c]).trim();
    return head
      ? `${colName(c)} · ${head.length > 24 ? `${head.slice(0, 24)}…` : head}`
      : colName(c);
  };
  const setFilters = (idx: number, filters: ColumnFilters, book: Workbook) =>
    setFiltBySheet((prev) => {
      const next = { ...prev };
      if (filteredColumns(filters).length)
        next[idx] = { filters, rows: filterRows(book.sheets[idx]!, filters, HEADER_ROWS) };
      else delete next[idx];
      return next;
    });
  /** Works out again which rows pass (after undo, redo or a sort changed the rows or values). */
  const refilter = (book: Workbook) =>
    setFiltBySheet((prev) => {
      const next: typeof prev = {};
      for (const [k, v] of Object.entries(prev)) {
        const sh = book.sheets[Number(k)];
        if (sh)
          next[Number(k)] = { filters: v.filters, rows: filterRows(sh, v.filters, HEADER_ROWS) };
      }
      return next;
    });
  const applyFilter = (col: number, f: ColumnFilter | null) => {
    const filters = { ...(cur?.filters ?? {}) };
    if (f) filters[col] = f;
    else delete filters[col];
    setFilters(si, filters, wb);
    setFilterMode(true);
    setSelection({ r: 0, c: selection.c });
    setFilterPanel(null);
    filterPanel?.anchor.focus();
  };
  /** Inserting or deleting rows and columns would act on the hidden rows too. */
  const blockedByFilter = () => {
    if (!rowMap) return false;
    toast({ message: 'Clear the filters first: this would also change the rows they hide.' });
    return true;
  };

  const commit = (next: Workbook) => {
    undo.current.push(wb);
    if (undo.current.length > 100) undo.current.shift();
    redo.current = [];
    recalculate(next);
    publish(next);
  };

  const edit = (fn: (book: Workbook) => void | false) => {
    if (!editable) return;
    const next = cloneWorkbook(wb);
    if (fn(next) === false) return;
    commit(next);
  };

  const run = (cmd: SheetCommand) => {
    if (cmd === 'undo' || cmd === 'redo') {
      if (!editable) return;
      const from = cmd === 'undo' ? undo.current : redo.current;
      const to = cmd === 'undo' ? redo.current : undo.current;
      const prev = from.pop();
      if (!prev) return;
      to.push(wb);
      refilter(prev);
      publish(prev);
      return;
    }
    if (cmd === 'filter') {
      // On: a funnel on every column header. Off: all the filters on this sheet go.
      if (filterMode || rowMap) {
        setFilters(si, {}, wb);
        setSelection({ r: 0, c: selection.c });
      }
      setFilterMode(!(filterMode || rowMap));
      return;
    }
    if (cmd === 'freeze-row') return setFreeze((f) => ({ ...f, rows: f.rows ? 0 : 1 }));
    if (cmd === 'freeze-col') return setFreeze((f) => ({ ...f, cols: f.cols ? 0 : 1 }));
    if (cmd === 'fill-down' || cmd === 'fill-right') return fill(cmd === 'fill-down');
    if (cmd === 'col-move-left' || cmd === 'col-move-right') {
      moveSelected(cmd === 'col-move-left' ? 'left' : 'right');
      return;
    }
    if (cmd !== 'sort-asc' && cmd !== 'sort-desc' && blockedByFilter()) return;
    const { r, c } = selection;
    edit((book) => {
      switch (cmd) {
        case 'row-above':
          return insertRows(book, si, r);
        case 'row-below':
          insertRows(book, si, r + 1);
          setSelection({ r: r + 1, c });
          return;
        case 'delete-row':
          return deleteRows(book, si, r);
        case 'col-left':
          return insertCols(book, si, c);
        case 'col-right':
          insertCols(book, si, c + 1);
          setSelection({ r, c: c + 1 });
          return;
        case 'delete-col':
          return deleteCols(book, si, c);
        case 'sort-asc':
        case 'sort-desc': {
          const { ok } = sortRows(book.sheets[si]!, c, cmd === 'sort-asc' ? 'asc' : 'desc');
          if (!ok) {
            toast({
              message:
                "Rows with formulas can't be sorted here: their references would point at different cells.",
            });
            return false;
          }
          refilter(book);
          return;
        }
        case 'autosum': {
          const s = book.sheets[si]!;
          const before = s.rows.map((row) => Array.from(row ?? [], editValue));
          const out = autoSum(before, s, selectionRange(selection));
          if (!out) {
            toast({
              message: 'Select the numbers to add up, or an empty cell under or beside them.',
            });
            return false;
          }
          out.rows.forEach((row, i) =>
            row.forEach((t, j) => {
              if (t !== (before[i]?.[j] ?? '')) setCellRaw(s, i, j, parseInput(t));
            }),
          );
          setSelection(out.at);
        }
      }
    });
  };

  /**
   * Ctrl+D / Ctrl+R: copies the first row (or column) of the selection over the rest, moving
   * relative references. A single cell is filled from its neighbour above (or to the left).
   */
  const fill = (down: boolean) => {
    if (blockedByFilter()) return;
    const [r1, c1, r2, c2] = selectionRange(selection);
    const single = down ? r1 === r2 : c1 === c2;
    const from = (down ? r1 : c1) - (single ? 1 : 0);
    if (from < 0)
      return toast({ message: `Nothing to fill ${down ? 'down' : 'right'} from.` });
    edit((book) => {
      const s = book.sheets[si]!;
      for (let r = down ? from + 1 : r1; r <= r2; r++)
        for (let c = down ? c1 : from + 1; c <= c2; c++) {
          const [fr, fc] = down ? [from, c] : [r, from];
          const cell = s.rows[fr]?.[fc];
          const copy: Cell | undefined = cell && { ...cell };
          if (copy?.f !== undefined) copy.f = shiftFormula(copy.f, r - fr, c - fc);
          setCellRaw(s, r, c, copy);
        }
    });
  };

  /** Moves columns (a drag, the menu, a button or a key) and keeps them selected. */
  const moveColumns = ({ from, count, to, widths }: ColMove) => {
    if (!editable) return;
    edit((book) => {
      const s = book.sheets[si]!;
      // Widths set by dragging a border live in the grid; save them so they travel with the columns.
      for (const [c, px] of Object.entries(widths)) (s.widths ??= [])[Number(c)] = px / 7.5;
      return moveCols(book, si, from, count, to) ? undefined : false;
    });
    // Filters belong to their columns: they move along (the rows that pass don't change).
    const newCol = (c: number) => {
      if (c >= from && c < from + count) return to + c - from;
      const rest = c < from ? c : c - count;
      return rest < to ? rest : rest + count;
    };
    setFiltBySheet((prev) => {
      const f = prev[si];
      if (!f) return prev;
      const moved: ColumnFilters = {};
      for (const [c, cf] of Object.entries(f.filters)) moved[newCol(Number(c))] = cf;
      return { ...prev, [si]: { ...f, filters: moved } };
    });
    const bottom = Math.max(0, (view ?? wb.sheets[si]!).rows.length - 1);
    setSelection({
      r: 0,
      c: to,
      to: bottom > 0 || count > 1 ? { r: bottom, c: to + count - 1 } : undefined,
      scope: 'cols',
    });
  };
  const moveSelected = (where: 'left' | 'right') => {
    if (!editable) return;
    const [, c1, , c2] = selectionRange(selection);
    const count = c2 - c1 + 1;
    const to = colMoveTarget(c1, count, where, sheetSize(wb.sheets[si]!).cols);
    if (to !== null) moveColumns({ from: c1, count, to, widths: {} });
  };

  const switchTo = (i: number) => {
    setSheetIndex(i);
    setSelection({ r: 0, c: 0 });
  };

  /** Paints the selection (cells, whole rows or whole columns), or clears it with null. */
  const paint = (prop: 'bg' | 'fg', color: string | null) => {
    const [r1, c1, r2, c2] = selectionRange(selection);
    // The sheet rows behind the selection (a filter hides some), as runs of neighbours.
    const runs: [number, number][] = [];
    if (!rowMap) runs.push([r1, r2]);
    else
      for (let r = r1; r <= r2; r++) {
        const at = src(r);
        const last = runs[runs.length - 1];
        if (last && last[1] === at - 1) last[1] = at;
        else runs.push([at, at]);
      }
    try {
      edit((book) => {
        const s = book.sheets[si]!;
        if (paintScope === 'cols')
          s.format = applyColor(s.format, targetFor([0, c1, 0, c2], 'cols'), prop, color);
        else
          for (const [from, to] of runs)
            s.format = applyColor(s.format, targetFor([from, c1, to, c2], paintScope), prop, color);
      });
      setLastColors((l) => ({ ...l, [prop]: color }));
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      toast({
        message:
          'That selection is too large to color cell by cell. Color whole rows or columns instead.',
      });
    }
  };

  const sheet = full;
  const shownSheet = view ?? sheet;
  const stale = source.notes.find((n) => /can't calculate/.test(n.message));

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === 'INPUT') return;
        if (e.altKey && e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          e.preventDefault();
          moveSelected(e.key === 'ArrowLeft' ? 'left' : 'right');
          return;
        }
        const mod = e.metaKey || e.ctrlKey;
        if (!mod) return;
        const k = e.key.toLowerCase();
        if (k === 'z' || k === 'y') {
          e.preventDefault();
          run(k === 'y' || e.shiftKey ? 'redo' : 'undo');
        }
      }}
    >
      {lossy && !readOnly && (
        <div
          className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-hairline bg-surface-soft px-3 py-2 text-caption text-charcoal"
          role="status"
        >
          <AlertTriangle size={16} className="shrink-0 text-warning" aria-hidden />
          <span className="min-w-[min(100%,16rem)] flex-1">
            Viewing only. Saving changes would drop:{' '}
            {warnings.map((w) => w.message.replace(/\.$/, '').toLowerCase()).join('; ')}.
          </span>
          <button
            type="button"
            className="btn btn-primary h-8"
            onClick={() => {
              setUnlocked(true);
              toast({ message: 'Editing on.' });
            }}
          >
            Edit anyway
          </button>
        </div>
      )}
      {!hide.includes('ribbon') && (
      <SheetRibbon
        run={run}
        groups={GROUPS}
        readOnly={!editable}
        pressed={{
          filter: filterMode || !!rowMap,
          'freeze-row': freeze.rows > 0,
          'freeze-col': freeze.cols > 0,
        }}
        colors={{
          last: lastColors,
          onPick: paint,
          scopes: PAINT_SCOPES,
          scope: paintScope as PaintScope,
          onScope: setPaintScope,
        }}
        disabled={{ undo: !undo.current.length, redo: !redo.current.length }}
      >
        <span
          className="shrink-0 px-2 text-caption text-steel"
          aria-live="polite"
          data-testid="sheet-save-status"
        >
          {save === 'saving'
            ? 'Saving…'
            : save === 'error'
              ? 'Not saved'
              : !editable
                ? 'Read only'
                : saveFn
                  ? 'Saved'
                  : ''}
        </span>
        {stale && (
          <span
            className="flex shrink-0 items-center gap-1 px-1 text-caption text-warning"
            title={stale.message}
          >
            <AlertTriangle size={14} aria-hidden /> Some formulas not recalculated
          </span>
        )}
      </SheetRibbon>
      )}
      {cur && (
        <FilterChips
          filters={cur.filters}
          labelOf={colLabel}
          onEdit={(col, anchor) => setFilterPanel({ col, anchor })}
          onRemove={(col) => applyFilter(col, null)}
          onClear={() => {
            setFilters(si, {}, wb);
            setSelection({ r: 0, c: selection.c });
          }}
          shown={Math.max(0, (rowMap?.length ?? 0) - HEADER_ROWS)}
          total={Math.max(0, sheet.rows.length - HEADER_ROWS)}
        />
      )}
      <div className="min-h-0 flex-1">
        <SheetGrid
          sheet={shownSheet}
          label={`${sheet.name} cells`}
          styleAt={(r, c) => resolveStyle(sheet.format, src(r), c)}
          readOnly={!editable}
          selection={selection}
          onSelect={setSelection}
          rowLabels={rowMap?.map((i) => i + 1)}
          pad={rowMap ? { rows: 0, cols: 0 } : undefined}
          freeze={freeze}
          onFill={(dir) => fill(dir === 'down')}
          hideFormulaBar={hide.includes('formula-bar')}
          hideStats={hide.includes('stats')}
          onFilter={(col, anchor) => {
            setFilterMode(true);
            setFilterPanel({ col, anchor });
          }}
          filterColumns={new Set(cur ? filteredColumns(cur.filters) : [])}
          filterMode={filterMode || !!rowMap}
          onMoveCols={moveColumns}
          onEdit={(r, c, input) =>
            edit((book) =>
              setCellRaw(
                book.sheets[si]!,
                src(r),
                c,
                parseInput(input, book.sheets[si]!.rows[src(r)]?.[c]),
              ),
            )
          }
          onRows={(a) => {
            if (blockedByFilter()) return;
            edit((book) => {
              if (a.kind === 'insert') insertRows(book, si, a.at, a.count);
              else deleteRows(book, si, a.at, a.count);
            });
            if (a.select !== undefined) setSelection({ r: a.select, c: selection.c });
          }}
          onClear={(r, c) => edit((book) => setCellRaw(book.sheets[si]!, src(r), c, undefined))}
          onClearRange={([r1, c1, r2, c2]) =>
            edit((book) => {
              for (let r = r1; r <= r2; r++)
                for (let c = c1; c <= c2; c++) setCellRaw(book.sheets[si]!, src(r), c, undefined);
            })
          }
          onPaste={(r, c, block) =>
            edit((book) => {
              const s = book.sheets[si]!;
              block.forEach((line, i) => {
                // Pasting into a filtered view goes into the rows shown, one after the other.
                if (rowMap && r + i >= rowMap.length) return;
                line.forEach((v, j) => setCellRaw(s, src(r + i), c + j, parseInput(v)));
              });
            })
          }
        />
      </div>
      {!hide.includes('tabs') && (
      <SheetTabs
        sheets={wb.sheets.map((x) => ({ name: x.name, color: x.tabColor }))}
        active={si}
        editable={editable}
        onSelect={switchTo}
        onAdd={() =>
          edit((book) => {
            setFiltBySheet({});
            setSheetIndex(addSheet(book, si));
            setSelection({ r: 0, c: 0 });
          })
        }
        onRename={(i, name) => edit((book) => void renameSheet(book, i, name))}
        onDuplicate={(i) =>
          edit((book) => {
            setFiltBySheet({});
            setSheetIndex(duplicateSheet(book, i));
            setSelection({ r: 0, c: 0 });
          })
        }
        onDelete={async (i) => {
          const name = wb.sheets[i]!.name;
          const ok = await dialogs.confirm({
            title: `Delete “${name}”?`,
            message:
              'The sheet and everything on it are removed. Formulas on other sheets that use it will show #REF!. You can undo this with Ctrl+Z.',
            confirmLabel: 'Delete sheet',
            danger: true,
          });
          if (!ok) return;
          edit((book) => {
            if (!deleteSheet(book, i)) return false;
            setFiltBySheet({});
            setSheetIndex(Math.max(0, Math.min(i, book.sheets.length - 1)));
            setSelection({ r: 0, c: 0 });
          });
        }}
        onMove={(from, to) =>
          edit((book) => {
            if (!moveSheet(book, from, to)) return false;
            setFiltBySheet({});
            // The sheet on screen stays on screen, wherever it moved to.
            setSheetIndex(
              si === from
                ? to
                : si > from && si <= to
                  ? si - 1
                  : si < from && si >= to
                    ? si + 1
                    : si,
            );
          })
        }
        onColor={(i, color) =>
          edit((book) => {
            if (color) book.sheets[i]!.tabColor = color;
            else delete book.sheets[i]!.tabColor;
          })
        }
      />
      )}
      {filterPanel && (
        <ColumnFilterPanel
          anchor={filterPanel.anchor}
          title={colLabel(filterPanel.col)}
          values={panelValues}
          filter={cur?.filters[filterPanel.col]}
          onApply={(f) => applyFilter(filterPanel.col, f)}
          onClose={(restore) => {
            if (restore) filterPanel.anchor.focus();
            setFilterPanel(null);
          }}
        />
      )}
    </div>
  );
}
