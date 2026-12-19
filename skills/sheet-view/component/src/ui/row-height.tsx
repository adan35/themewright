import { Rows3 } from 'lucide-react';
import { useHost, useHostState, type RowHeight } from './host';

/** The row heights, as the menus and Settings name them. */
export const ROW_HEIGHTS: { id: RowHeight; label: string; menu: string }[] = [
  { id: 'default', label: 'Compact', menu: 'Compact · one line' },
  { id: 'normal', label: 'Normal', menu: 'Normal · up to 3 lines' },
  { id: 'medium', label: 'Medium', menu: 'Medium · up to 6 lines' },
  { id: 'full', label: 'Full', menu: 'Full height · everything (default)' },
];

const labelOf = (id: RowHeight) => ROW_HEIGHTS.find((h) => h.id === id)!.label;

/** Toolbar button for spreadsheets: shows the row height and changes it. */
export function RowHeightButton() {
  const { openMenuAt, setRowHeight } = useHost();
  const value = useHostState((s) => s.rowHeight);
  const menu = ROW_HEIGHTS.map((h) => ({
    label: h.menu,
    checked: h.id === value,
    onSelect: () => setRowHeight(h.id),
  }));
  return (
    <button
      type="button"
      className="btn btn-ghost h-8 shrink-0 gap-1.5 px-2 text-caption text-steel"
      aria-haspopup="menu"
      aria-label={`Row height: ${labelOf(value)}`}
      title="Row height"
      data-testid="row-height"
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => openMenuAt(e.currentTarget, menu, 'Row height')}
    >
      <Rows3 size={16} aria-hidden />
      <span>{labelOf(value)}</span>
    </button>
  );
}
