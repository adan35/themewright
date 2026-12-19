/**
 * What the sheet needs from its surroundings: menus, dialogs, toasts, the row-height setting
 * and a place to draw overlays. MyDocs keeps these in app-wide stores; here every
 * <sheet-view> has its own, so several can live on one page.
 */
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { useStore } from 'zustand/react';
import type { MenuEntry, MenuRequest } from './Menu';

// ------------------------------------------------------------------ shadow DOM helpers

/** The focused element, also when it is inside a shadow root (where `document` only sees the host). */
export function activeElement(): HTMLElement | null {
  let el = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el as HTMLElement | null;
}

/** The element an event really started on; `target` is rewritten to the host outside the shadow root. */
export const eventTarget = (e: Event) => (e.composedPath()[0] ?? e.target) as Node;

// ------------------------------------------------------------------ settings

export type RowHeight = 'default' | 'normal' | 'medium' | 'full';

/** Most lines a cell shows at each row height. */
export const ROW_LINES: Record<RowHeight, number> = {
  default: 1,
  normal: 3,
  medium: 6,
  full: Infinity,
};

const ROW_HEIGHT_KEY = 'sheet-view:row-height';

function savedRowHeight(): RowHeight {
  try {
    const v = localStorage.getItem(ROW_HEIGHT_KEY);
    if (v && v in ROW_LINES) return v as RowHeight;
  } catch {
    // Storage is blocked: use the default.
  }
  return 'full';
}

// ------------------------------------------------------------------ requests

export interface PromptOptions {
  title: string;
  label: string;
  initial?: string;
  confirmLabel?: string;
  /** Text range to preselect, e.g. the name without its extension. */
  selectRange?: [number, number];
  validate?: (value: string) => string | null;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  /** Label for the safe choice; it gets the initial focus when set. */
  cancelLabel?: string;
  danger?: boolean;
}

export type DialogRequest =
  | { kind: 'prompt'; options: PromptOptions; resolve: (v: string | null) => void }
  | { kind: 'confirm'; options: ConfirmOptions; resolve: (v: boolean) => void };

export interface Toast {
  id: number;
  message: string;
  detail?: string;
  tone: 'info' | 'success' | 'error';
  action?: { label: string; run: () => void };
  duration: number;
}

interface HostState {
  menu: MenuRequest | null;
  dialogs: DialogRequest[];
  toasts: Toast[];
  rowHeight: RowHeight;
}

export interface Host {
  /** The themed element everything is drawn in; overlays are appended to it. */
  root: HTMLElement;
  store: StoreApi<HostState>;
  openMenu(req: MenuRequest): void;
  closeMenu(): void;
  openMenuAt(
    el: HTMLElement,
    items: MenuEntry[],
    label?: string,
    extra?: Partial<MenuRequest>,
  ): void;
  dialogs: {
    prompt(options: PromptOptions): Promise<string | null>;
    confirm(options: ConfirmOptions): Promise<boolean>;
  };
  toast(t: Partial<Toast> & { message: string }): void;
  toastError(message: string, err?: unknown, action?: Toast['action']): void;
  dismissToast(id: number): void;
  setRowHeight(h: RowHeight): void;
  restoreFocus(previous: Element | null): void;
}

let seq = 0;

export function createHost(root: HTMLElement): Host {
  const store = createStore<HostState>(() => ({
    menu: null,
    dialogs: [],
    toasts: [],
    rowHeight: savedRowHeight(),
  }));
  const request = <T,>(build: (resolve: (v: T) => void) => DialogRequest) =>
    new Promise<T>((resolve) => {
      const req = build((v) => {
        store.setState((s) => ({ dialogs: s.dialogs.filter((r) => r !== req) }));
        resolve(v);
      });
      store.setState((s) => ({ dialogs: [...s.dialogs, req] }));
    });
  const host: Host = {
    root,
    store,
    openMenu(req) {
      store.setState({ menu: { returnFocus: activeElement(), ...req, id: ++seq } });
    },
    closeMenu() {
      const m = store.getState().menu;
      store.setState({ menu: null });
      if (m?.returnFocus) host.restoreFocus(m.returnFocus);
    },
    /** Opens a menu below an element (for "…" buttons); using the element again closes it. */
    openMenuAt(el, items, label, extra) {
      if (store.getState().menu?.returnFocus === el) return host.closeMenu();
      host.openMenu({ items, at: el.getBoundingClientRect(), label, returnFocus: el, ...extra });
    },
    dialogs: {
      prompt: (options) => request((resolve) => ({ kind: 'prompt', options, resolve })),
      confirm: (options) => request((resolve) => ({ kind: 'confirm', options, resolve })),
    },
    toast(t) {
      const toast: Toast = { tone: 'info', duration: t.action ? 7000 : 4000, ...t, id: ++seq };
      // Only the newest toast with an action stays: an old one must not act on a stale change.
      store.setState((s) => ({
        toasts: [...s.toasts.filter((x) => !(toast.action && x.action)).slice(-3), toast],
      }));
    },
    toastError(message, err, action) {
      if (err) console.error(message, err);
      host.toast({ message, tone: 'error', action, duration: 8000 });
    },
    dismissToast(id) {
      store.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },
    setRowHeight(rowHeight) {
      store.setState({ rowHeight });
      try {
        localStorage.setItem(ROW_HEIGHT_KEY, rowHeight);
      } catch {
        // Storage is blocked or full: the choice holds until the page closes.
      }
    },
    /** Focus goes back to where it was, or to the grid when that element is gone. */
    restoreFocus(previous) {
      const target =
        previous instanceof HTMLElement && previous.isConnected && root.contains(previous)
          ? previous
          : root.querySelector<HTMLElement>('[role="grid"]');
      target?.focus({ preventScroll: true });
    },
  };
  return host;
}

// ------------------------------------------------------------------ React side

const HostContext = createContext<Host | null>(null);
export const HostProvider = HostContext.Provider;

export function useHost(): Host {
  const host = useContext(HostContext);
  if (!host) throw new Error('Sheet components must be inside <HostProvider value={createHost(el)}>.');
  return host;
}

export const useHostState = <T,>(pick: (s: HostState) => T): T => useStore(useHost().store, pick);

/**
 * Draws an overlay in the browser's top layer, so menus and panels are never clipped by an app's
 * `overflow: hidden`, offset by its `transform`, or hidden behind its own dialogs. Where the
 * popover API is missing it is an ordinary fixed layer.
 */
export function Overlay({ children, raise }: { children: ReactNode; raise?: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    // The last one shown is on top, so showing it again raises it.
    if (el.matches(':popover-open')) el.hidePopover();
    el.showPopover();
  }, [raise]);
  return createPortal(
    <div ref={ref} popover="manual" className="sheet-overlay">
      {children}
    </div>,
    useHost().root,
  );
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mql = matchMedia(query);
      mql.addEventListener('change', cb);
      return () => mql.removeEventListener('change', cb);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

const isMac =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export function formatShortcut(s: string): string {
  return s
    .replace(/Mod/g, isMac ? '⌘' : 'Ctrl')
    .replace(/Shift/g, isMac ? '⇧' : 'Shift')
    .replace(/Alt/g, isMac ? '⌥' : 'Alt')
    .replace(/\+/g, isMac ? '' : '+');
}
