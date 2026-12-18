export type CellValue = number | string | boolean | { error: string } | null;
export interface Cell {
  v: CellValue;
  /** Formula, without the leading "=". */
  f?: string;
  /** Excel number format: `0.00`, `#,##0`, `0%`, `yyyy-mm-dd`. */
  fmt?: string;
  /** The formula can't be calculated here; `v` is the value saved in the file. */
  stale?: boolean;
}
export interface CellStyle {
  bg?: string;
  fg?: string;
}
export interface SheetFormat {
  /** Keyed "row,col", zero-based. */
  cells?: Record<string, CellStyle>;
  rows?: Record<string, CellStyle>;
  cols?: Record<string, CellStyle>;
}
export interface Sheet {
  name: string;
  /** rows[r][c]; undefined is an empty cell. */
  rows: (Cell | undefined)[][];
  /** Column widths in characters. */
  widths?: number[];
  format?: SheetFormat;
  /** `#rrggbb` */
  tabColor?: string;
}
export interface Workbook {
  sheets: Sheet[];
}
/** A full cell or a bare value. A bare string is always text, even when it starts with "=". */
export type CellInput = CellValue | Partial<Cell> | undefined;
export interface WorkbookInput {
  sheets: (Omit<Sheet, 'rows'> & { rows: (CellInput[] | null | undefined)[] })[];
}
export interface ConversionNote {
  severity: 'info' | 'warning';
  message: string;
  count?: number;
}
export type SaveFn = (workbook: Workbook) => void | Promise<void>;
export type SheetPart = 'ribbon' | 'formula-bar' | 'stats' | 'tabs';
export interface SheetSelection {
  /** Index of the sheet on screen. */
  sheet: number;
  /** Active cell, zero-based. Rows count as shown: with a filter on, hidden rows are skipped. */
  r: number;
  c: number;
  /** Opposite corner when a range is selected. */
  to?: { r: number; c: number };
  scope?: 'rows' | 'cols' | 'all';
}

export class SheetViewElement extends HTMLElement {
  get workbook(): Workbook;
  set workbook(wb: WorkbookInput);
  get save(): SaveFn | undefined;
  set save(fn: SaveFn | undefined | null);
  readOnly: boolean;
  openXlsx(file: Blob | ArrayBuffer | Uint8Array): Promise<{ notes: ConversionNote[] }>;
  toXlsx(title?: string): Blob;
  openCsv(text: string, name?: string): void;
  toCsv(sheet?: number): string;
  flush(): Promise<boolean>;
}

export function createWorkbook(input: WorkbookInput): Workbook;
export function readXlsx(data: ArrayBuffer | Uint8Array): { workbook: Workbook; notes: ConversionNote[] };
export function writeXlsx(workbook: Workbook, title?: string): Blob;
export function recalculate(workbook: Workbook): { stale: number };
export function parseInput(input: string, prev?: Cell): Cell | undefined;
export function displayValue(cell: Cell | undefined): string;
export function toSerial(ms: number): number;
export function fromSerial(serial: number): number;
export function colName(c: number): string;
export function addr(r: number, c: number): string;
export function parseAddr(a: string): { r: number; c: number } | null;

declare global {
  interface HTMLElementTagNameMap {
    'sheet-view': SheetViewElement;
  }
  interface HTMLElementEventMap {
    'sheet-change': CustomEvent<{ workbook: Workbook }>;
    'sheet-select': CustomEvent<SheetSelection>;
  }
}
