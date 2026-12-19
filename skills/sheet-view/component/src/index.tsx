/**
 * <sheet-view>: the MyDocs Excel-like sheet as a custom element, for any framework or none.
 * It draws in a shadow root, so the page's CSS can't change it and its CSS can't leak out.
 */
import { createRoot, type Root } from 'react-dom/client';
import styles from 'sheet-view:styles';
import { recalculate } from './engine/formula';
import { delimitedToSheet, detectDialect, sheetToDelimited, typeTextCells } from './engine/delimited';
import type { ConversionNote } from './engine/doc-ast';
import type { Cell, CellValue, Workbook } from './engine/workbook';
import { workbookToXlsx, xlsxToWorkbook } from './engine/xlsx';
import { DialogHost } from './ui/Dialog';
import { HostProvider, createHost, useMediaQuery, type Host } from './ui/host';
import { MenuHost } from './ui/Menu';
import { SheetView, type Book, type SaveFn, type SheetPart, type SheetViewApi } from './ui/SheetView';
import { Toaster } from './ui/Toaster';

export { recalculate } from './engine/formula';
export {
  addr,
  colName,
  displayValue,
  fromSerial,
  parseAddr,
  parseInput,
  toSerial,
} from './engine/workbook';
export type { Cell, CellValue, Sheet, Workbook } from './engine/workbook';
export type { CellStyle, SheetFormat } from './engine/sheet-format';
export type { ConversionNote } from './engine/doc-ast';
export type { SaveFn, SheetPart } from './ui/SheetView';

/** What an app may hand over: full cells, or bare values. A bare string is text, never a formula. */
export type CellInput = CellValue | Partial<Cell> | undefined;
export interface WorkbookInput {
  sheets: (Omit<Workbook['sheets'][number], 'rows'> & { rows: (CellInput[] | null | undefined)[] })[];
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** A plain copy: unwraps framework proxies (Vue, MobX), which can't be cloned, and detaches the app's object. */
function plain<T>(x: T): T {
  // These would end up blank, or break JSON.stringify in the app's save.
  if (x instanceof Date || typeof x === 'bigint')
    throw new TypeError(
      'sheet-view: a cell holds text, a number or a boolean. Pass a Date as { v: toSerial(ms), fmt: "yyyy-mm-dd" }, a BigInt as text.',
    );
  if (Array.isArray(x)) return Array.from(x, plain) as T;
  if (x && typeof x === 'object')
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v)])) as T;
  return x;
}

function toCell(input: CellInput): Cell | undefined {
  if (input === undefined || input === null || input === '') return undefined;
  if (typeof input !== 'object' || 'error' in input) return { v: input };
  const cell = input as Partial<Cell>;
  if (cell.f === undefined && (cell.v === undefined || cell.v === null)) return undefined;
  return { ...cell, v: cell.v ?? null, ...(cell.f !== undefined && { f: cell.f.replace(/^=/, '') }) };
}

/** Checks and copies an app's workbook into the model, and calculates its formulas. */
export function createWorkbook(input: WorkbookInput): Workbook {
  if (!Array.isArray(input?.sheets) || !input.sheets.length)
    throw new TypeError('sheet-view: a workbook needs at least one sheet: { sheets: [{ name, rows }] }');
  const wb: Workbook = {
    sheets: plain(input.sheets).map((s, i) => {
      if (!Array.isArray(s.rows))
        throw new TypeError(`sheet-view: sheets[${i}].rows must be an array of rows`);
      return { ...s, name: String(s.name ?? `Sheet${i + 1}`), rows: s.rows.map((r) => (r ?? []).map(toCell)) };
    }),
  };
  recalculate(wb);
  return wb;
}

const newQueue = (): Book['saves'] => ({ waiting: null, running: Promise.resolve(true) });

/** Reads an .xlsx file. `notes` lists what the sheet can't keep; warnings open it view-only. */
export function readXlsx(data: ArrayBuffer | Uint8Array): Omit<Book, 'saves'> {
  const { workbook, report } = xlsxToWorkbook(data instanceof Uint8Array ? data : new Uint8Array(data));
  const { stale } = recalculate(workbook);
  if (stale)
    report.note(
      `${stale} formula${stale === 1 ? ' uses' : 's use'} functions this sheet can't calculate; ${stale === 1 ? 'it shows' : 'they show'} the value saved in the file.`,
      'info',
    );
  return { workbook, notes: report.notes };
}

export const writeXlsx = (workbook: Workbook, title?: string): Blob =>
  new Blob([workbookToXlsx(workbook, { title }).data as BlobPart], { type: XLSX });

function App({ host, theme, ...view }: {
  host: Host;
  theme: string | null;
  book: Book;
  version: number;
  readOnly: boolean;
  hide: SheetPart[];
  save?: SaveFn;
  onChange(wb: Workbook): void;
  onSelect(sel: object): void;
  apiRef: { current: SheetViewApi | null };
}) {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  host.root.dataset.theme = theme === 'dark' || (theme === 'auto' && systemDark) ? 'dark' : 'light';
  const { version, ...props } = view;
  return (
    <HostProvider value={host}>
      <SheetView key={version} {...props} />
      <MenuHost />
      <DialogHost />
      <Toaster />
    </HostProvider>
  );
}

let sheetCss: CSSStyleSheet | undefined;

// Importing this module on a server must not throw; the element exists only in the browser.
const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

export class SheetViewElement extends Base {
  static observedAttributes = ['theme', 'readonly', 'hide'];

  #host?: Host;
  #root?: Root;
  #book: Book = { workbook: { sheets: [{ name: 'Sheet1', rows: [] }] }, notes: [], saves: newQueue() };
  #given?: WorkbookInput;
  #version = 0;
  #current = this.#book.workbook;
  #save?: SaveFn;
  #api: { current: SheetViewApi | null } = { current: null };

  #show(book: Omit<Book, 'saves'>) {
    this.#book = { ...book, saves: newQueue() };
    this.#current = book.workbook;
    this.#version++;
    this.#render();
  }

  /**
   * The workbook as it is now. Setting another one starts over (selection, filters, undo).
   * Setting the one the sheet just reported changes nothing, so a "controlled" binding is safe.
   */
  get workbook(): Workbook {
    return this.#current;
  }
  set workbook(wb: WorkbookInput) {
    if (!wb || wb === this.#given || wb === this.#current) return;
    const workbook = createWorkbook(wb);
    this.#given = wb;
    this.#show({ workbook, notes: [] });
  }

  /** Stores the workbook: called 700 ms after the last change, one call at a time. */
  get save(): SaveFn | undefined {
    return this.#save;
  }
  set save(fn: SaveFn | undefined | null) {
    this.#save = fn ?? undefined;
    this.#render();
  }

  get readOnly() {
    return this.hasAttribute('readonly');
  }
  set readOnly(on: boolean) {
    this.toggleAttribute('readonly', !!on);
  }

  /** Opens an .xlsx file. Rejects when it can't be read, and then what was open stays. */
  async openXlsx(file: Blob | ArrayBuffer | Uint8Array): Promise<{ notes: ConversionNote[] }> {
    const book = readXlsx(file instanceof Blob ? await file.arrayBuffer() : file);
    this.#given = undefined;
    this.#show(book);
    return { notes: book.notes };
  }
  /** The workbook as an .xlsx file. */
  toXlsx(title?: string): Blob {
    return writeXlsx(this.#current, title);
  }
  /** Opens CSV or TSV text. Plain numbers become numbers; "007", dates and codes stay text. */
  openCsv(text: string, name = 'Sheet1') {
    const { sheet } = delimitedToSheet(text, detectDialect(text, 'csv'), name);
    this.#given = undefined;
    this.#show({ workbook: { sheets: [typeTextCells(sheet)] }, notes: [] });
  }
  /** One sheet as CSV text, with formulas as their values. */
  toCsv(sheet = 0): string {
    const s = this.#current.sheets[sheet];
    if (!s) throw new RangeError(`sheet-view: there is no sheet ${sheet}`);
    return sheetToDelimited(s, { delimiter: ',', eol: '\r\n', quoteAll: false, bom: false }).text;
  }
  /** Saves now what is waiting, text still being typed included. Resolves to false when it could not be stored. */
  flush(): Promise<boolean> {
    // Leaving a cell, the formula bar or a tab name keeps what was typed.
    const el = this.shadowRoot?.activeElement;
    if (el instanceof HTMLElement && el.matches('.sheet-editor, [data-testid=formula-bar], .sheet-tabs input')) el.blur();
    return this.#flushWaiting();
  }
  #flushWaiting = () => this.#api.current?.flush() ?? Promise.resolve(true);

  #flushHidden = () => {
    if (document.visibilityState === 'hidden') void this.#flushWaiting();
  };

  connectedCallback() {
    // Properties set before the element was defined sit on the instance and hide the setters.
    for (const p of ['workbook', 'save', 'readOnly'] as const)
      if (Object.hasOwn(this, p)) {
        const v = this[p];
        delete (this as Record<string, unknown>)[p];
        (this as Record<string, unknown>)[p] = v;
      }
    document.addEventListener('visibilitychange', this.#flushHidden);
    if (this.#root) return;
    const shadow = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    if (!sheetCss) {
      sheetCss = new CSSStyleSheet();
      sheetCss.replaceSync(styles);
    }
    shadow.adoptedStyleSheets = [sheetCss];
    const root = document.createElement('div');
    root.className = 'sheet-root';
    shadow.replaceChildren(root);
    // Keys and pastes the sheet used, and all typing in it, must not also trigger the page's
    // shortcuts: from outside, the target is <sheet-view>, which no "is it an input?" check knows.
    for (const type of ['keydown', 'keypress', 'keyup', 'copy', 'cut', 'paste'])
      shadow.addEventListener(type, (e) => {
        if (e.defaultPrevented || (e.target as HTMLElement).matches('input, select')) e.stopPropagation();
      });
    // Also while a cell is being edited, where the browser would offer to save the page.
    shadow.addEventListener('keydown', (ev) => {
      const e = ev as KeyboardEvent;
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 's' || !this.#save) return;
      e.preventDefault();
      e.stopPropagation();
      void this.flush();
    }, true);
    this.#host = createHost(root);
    this.#root = createRoot(root);
    this.#render();
  }

  disconnectedCallback() {
    document.removeEventListener('visibilitychange', this.#flushHidden);
    // Moving the element in the page disconnects and reconnects it: only a real removal unmounts.
    queueMicrotask(() => {
      if (this.isConnected || !this.#root) return;
      this.#root.unmount(); // saves what is waiting
      this.#root = undefined;
      this.#book = { ...this.#book, workbook: this.#current };
    });
  }

  attributeChangedCallback() {
    this.#render();
  }

  #onChange = (workbook: Workbook) => {
    this.#current = workbook;
    this.dispatchEvent(new CustomEvent('sheet-change', { detail: { workbook }, bubbles: true }));
  };
  #onSelect = (selection: object) => {
    this.dispatchEvent(new CustomEvent('sheet-select', { detail: selection, bubbles: true }));
  };

  #render() {
    if (!this.#root) return;
    this.#root.render(
      <App
        host={this.#host!}
        theme={this.getAttribute('theme')}
        book={this.#book}
        version={this.#version}
        readOnly={this.readOnly}
        hide={(this.getAttribute('hide') ?? '').split(/[\s,]+/) as SheetPart[]}
        save={this.#save}
        onChange={this.#onChange}
        onSelect={this.#onSelect}
        apiRef={this.#api}
      />,
    );
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('sheet-view'))
  customElements.define('sheet-view', SheetViewElement);
