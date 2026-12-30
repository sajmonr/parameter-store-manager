// The app's fixed sizes, in one place for the resize math and the CSS. The
// shell sets the ones stylesheets need as CSS variables (layoutVariables),
// so they read the same numbers as the code.
import type { CSSProperties } from 'react';
import { NARROW_WIDTH } from '../../shared/layout';

export const RAIL_WIDTH = 56;
export const HEADER_HEIGHT = 52;

// The header's search box.
export const SEARCH_MIN_WIDTH = 200;
export const SEARCH_MAX_WIDTH = 540;

// The folder tree. Its width is remembered under SIDER_WIDTH_STORAGE_KEY
// once the user resizes it; until then the default follows the window.
export const SIDER_MIN_WIDTH = 180;
export const SIDER_MAX_WIDTH = 600;
export const SIDER_DEFAULT_WIDTH = 240;
export const SIDER_NARROW_DEFAULT_WIDTH = 220;
export const SIDER_WIDTH_STORAGE_KEY = 'siderWidth';

// The detail pane, docked in a wide window and a drawer in a narrow one.
// The drawer is a little narrower, as it covers the table.
export const PANE_WIDTH = 440;
export const DRAWER_WIDTH = 420;

// The sider never squeezes the table below this, even with the pane open.
export const MIN_TABLE_WIDTH = 360;

// The parameter table's fixed columns and header row; the rest scrolls.
export const TABLE_HEADER_HEIGHT = 39;
export const TABLE_LOCK_COLUMN_WIDTH = 40;
export const TABLE_CHECKBOX_COLUMN_WIDTH = 28;

// The table's Name column, resized by dragging its header's edge and
// remembered under TABLE_NAME_WIDTH_STORAGE_KEY. Until then it takes 45% of
// what the fixed columns leave; the Value column always keeps its minimum.
// Both minimums fit in the narrowest table (MIN_TABLE_WIDTH).
export const TABLE_NAME_MIN_WIDTH = 120;
export const TABLE_VALUE_MIN_WIDTH = 160;
export const TABLE_NAME_DEFAULT_SHARE = 0.45;
export const TABLE_NAME_WIDTH_STORAGE_KEY = 'tableNameWidth';

// The drag handle on a resizable column header's right edge.
export const COLUMN_RESIZE_HANDLE_WIDTH = 8;

// The compare grid: a key column, then one per environment. The key column
// is resized by dragging its header's edge and remembered under
// COMPARE_KEY_WIDTH_STORAGE_KEY. It stays put while the grid scrolls
// sideways, so it always leaves room for an environment column.
export const COMPARE_KEY_COLUMN_WIDTH = 300;
export const COMPARE_KEY_MIN_WIDTH = 160;
export const COMPARE_KEY_MAX_WIDTH = 800;
export const COMPARE_KEY_WIDTH_STORAGE_KEY = 'compareKeyWidth';
export const COMPARE_MIN_ENV_COLUMN_WIDTH = 200;

// The Settings page: the section menu, and the section's readable width.
// The services grid has a column per environment, so it gets more.
export const SETTINGS_NAV_WIDTH = 232;
export const SETTINGS_MAX_WIDTH = 680;
export const SETTINGS_WIDE_MAX_WIDTH = 880;

// Option cards wrap to the next row below this width.
export const OPTION_CARD_MIN_WIDTH = 220;

// The settings tables' fixed columns.
export const SETTINGS_COLUMN_WIDTH = {
  drag: 40,
  color: 64,
  count: 110,
  total: 72,
  remove: 56
};

// A dialog sits this far from the top; when it's taller than the window,
// its body scrolls (see ScrollModal).
export const MODAL_TOP = 80;
export const COPY_MODAL_WIDTH = 640;
// The new-parameter and edit dialogs.
export const FORM_MODAL_WIDTH = 520;
// Create multiple, and its service select beside the environments.
export const BULK_CREATE_MODAL_WIDTH = 680;
export const BULK_SERVICE_SELECT_WIDTH = 200;

// Duplicate: the dialog, its service select, and the From and To labels.
export const DUPLICATE_MODAL_WIDTH = 760;
export const DUPLICATE_SERVICE_SELECT_WIDTH = 260;
export const DUPLICATE_LABEL_WIDTH = 56;
// Each environment's column in Duplicate's preview.
export const DUPLICATE_STATUS_COLUMN_WIDTH = 132;

// The most existing folders Duplicate offers under its destination.
export const DUPLICATE_SUGGESTIONS = 6;
export const SET_MISSING_MENU_WIDTH = 300;

// Below this width the detail pane becomes a drawer.
export const NARROW_QUERY = `(max-width: ${NARROW_WIDTH - 1}px)`;

export const layoutVariables = {
  '--rail-width': `${RAIL_WIDTH}px`,
  '--header-height': `${HEADER_HEIGHT}px`,
  '--search-min-width': `${SEARCH_MIN_WIDTH}px`,
  '--search-max-width': `${SEARCH_MAX_WIDTH}px`,
  '--pane-width': `${PANE_WIDTH}px`,
  '--settings-nav-width': `${SETTINGS_NAV_WIDTH}px`,
  '--column-resize-handle-width': `${COLUMN_RESIZE_HANDLE_WIDTH}px`,
  '--table-header-height': `${TABLE_HEADER_HEIGHT}px`
} as CSSProperties;

// The widest the sider can be: what's left of the window after the rail,
// the docked pane (unless it's a drawer) and the table's minimum width.
export const siderMaxWidth = (windowWidth: number, narrow: boolean) =>
  Math.max(
    SIDER_MIN_WIDTH,
    Math.min(
      SIDER_MAX_WIDTH,
      windowWidth - RAIL_WIDTH - (narrow ? 0 : PANE_WIDTH) - MIN_TABLE_WIDTH
    )
  );

// What the table's fixed columns leave for the Name and Value columns.
const tableFreeWidth = (tableWidth: number) =>
  tableWidth - TABLE_CHECKBOX_COLUMN_WIDTH - TABLE_LOCK_COLUMN_WIDTH;

// The Name column's width until the user resizes it.
export const tableNameDefaultWidth = (tableWidth: number) =>
  Math.max(
    TABLE_NAME_MIN_WIDTH,
    Math.round(tableFreeWidth(tableWidth) * TABLE_NAME_DEFAULT_SHARE)
  );

// The widest the Name column can be: the Value column keeps its minimum.
export const tableNameMaxWidth = (tableWidth: number) =>
  Math.max(
    TABLE_NAME_MIN_WIDTH,
    tableFreeWidth(tableWidth) - TABLE_VALUE_MIN_WIDTH
  );

// The widest the compare Key column can be in a grid `viewWidth` wide: it
// never covers every environment column. No tighter than
// COMPARE_KEY_MAX_WIDTH until the grid is measured.
export const compareKeyMaxWidth = (viewWidth: number) =>
  viewWidth > 0
    ? Math.max(
        COMPARE_KEY_MIN_WIDTH,
        Math.min(
          COMPARE_KEY_MAX_WIDTH,
          viewWidth - COMPARE_MIN_ENV_COLUMN_WIDTH
        )
      )
    : COMPARE_KEY_MAX_WIDTH;
