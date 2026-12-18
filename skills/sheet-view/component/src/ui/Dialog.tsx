import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Overlay, activeElement, useHost, useHostState, type DialogRequest } from './host';

interface Props {
  title: string;
  description?: ReactNode;
  onClose(): void;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Fill the window instead of floating. */
  fullscreen?: boolean;
  /** Buttons shown in the header, before Close. */
  actions?: ReactNode;
  /** Element to focus first; defaults to the first focusable. */
  initialFocus?: React.RefObject<HTMLElement | null>;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]):not([disabled])';

/** Accessible modal: focus trap, Esc to close, focus restored on close. */
export function Dialog({
  title,
  description,
  onClose,
  children,
  footer,
  size = 'sm',
  fullscreen,
  actions,
  initialFocus,
}: Props) {
  const { restoreFocus } = useHost();
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = activeElement();
    const el = ref.current!;
    (initialFocus?.current ?? el.querySelector<HTMLElement>(FOCUSABLE) ?? el).focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onCloseRef.current();
      } else if (e.key === 'Tab') {
        const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
          (n) => n.offsetParent !== null,
        );
        if (!items.length) {
          e.preventDefault();
          el.focus();
          return;
        }
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && activeElement() === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && activeElement() === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('keydown', onKey);
      restoreFocus(previous);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const width = { sm: 'sm:max-w-[420px]', md: 'sm:max-w-[560px]', lg: 'sm:max-w-[760px]' }[size];
  return (
    <Overlay>
    <div
      className={`fixed inset-0 z-50 flex justify-center ${fullscreen ? '' : 'items-end sm:items-start sm:pt-[12vh]'}`}
    >
      <div
        className="absolute inset-0 bg-[var(--scrim)]"
        aria-hidden
        onClick={() => onCloseRef.current()}
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={`popover animate-in safe-bottom relative flex w-full flex-col ${
          fullscreen
            ? 'h-dvh rounded-none'
            : `max-h-[90dvh] rounded-b-none sm:max-h-[calc(88vh-24px)] sm:rounded-b-xl ${width} sm:mx-4`
        }`}
      >
        <div className="flex items-start gap-3 px-5 pt-5 pb-2">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[16px] font-semibold text-ink">
              {title}
            </h2>
            {description && (
              <div id={descId} className="mt-1 text-[14px] text-slate">
                {description}
              </div>
            )}
          </div>
          {actions}
          <button
            type="button"
            className="icon-btn -mt-1 -mr-2"
            aria-label="Close"
            onClick={() => onCloseRef.current()}
          >
            <X size={16} />
          </button>
        </div>
        {children && <div className="min-h-0 flex-1 overflow-y-auto px-5 py-2">{children}</div>}
        {footer && <div className="flex flex-wrap justify-end gap-2 px-5 pt-3 pb-5">{footer}</div>}
      </div>
    </div>
    </Overlay>
  );
}

export function DialogHost() {
  const open = useHostState((s) => s.dialogs);
  return open.map((req, i) =>
    req.kind === 'prompt' ? (
      <PromptDialog key={i} req={req} />
    ) : (
      <ConfirmDialog key={i} req={req} />
    ),
  );
}

function PromptDialog({ req }: { req: Extract<DialogRequest, { kind: 'prompt' }> }) {
  const { options, resolve } = req;
  const [value, setValue] = useState(options.initial ?? '');
  const [touched, setTouched] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const error = options.validate?.(value) ?? null;
  const submit = () => {
    setTouched(true);
    if (!error) resolve(value.trim());
  };
  return (
    <Dialog
      title={options.title}
      onClose={() => resolve(null)}
      initialFocus={input}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={() => resolve(null)}>
            Cancel
          </button>
          <button
            type="submit"
            form="prompt-form"
            className="btn btn-primary"
            disabled={touched && !!error}
          >
            {options.confirmLabel ?? 'OK'}
          </button>
        </>
      }
    >
      <form
        id="prompt-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="mb-1.5 block text-caption font-medium text-slate" htmlFor="prompt-input">
          {options.label}
        </label>
        <input
          id="prompt-input"
          ref={(el) => {
            input.current = el;
            if (el && !el.dataset.selected) {
              el.dataset.selected = '1';
              const [a, b] = options.selectRange ?? [0, el.value.length];
              requestAnimationFrame(() => el.setSelectionRange(a, b));
            }
          }}
          className="input"
          value={value}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={touched && !!error}
          aria-describedby={touched && error ? 'prompt-error' : undefined}
          onChange={(e) => {
            setValue(e.target.value);
            setTouched(true);
          }}
        />
        {touched && error && (
          <p id="prompt-error" className="mt-1.5 text-caption text-danger" role="alert">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}

function ConfirmDialog({ req }: { req: Extract<DialogRequest, { kind: 'confirm' }> }) {
  const { options, resolve } = req;
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      title={options.title}
      description={options.message}
      onClose={() => resolve(false)}
      initialFocus={options.danger || options.cancelLabel ? cancel : undefined}
      footer={
        <>
          <button
            ref={cancel}
            type="button"
            className="btn btn-secondary"
            onClick={() => resolve(false)}
          >
            {options.cancelLabel ?? 'Cancel'}
          </button>
          <button
            type="button"
            className={`btn ${options.danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => resolve(true)}
          >
            {options.confirmLabel ?? 'Confirm'}
          </button>
        </>
      }
    />
  );
}
