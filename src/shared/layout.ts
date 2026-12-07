// The window's size, set by the main process. The renderer's layout
// (renderer/utils/layout) depends on the breakpoint.

// On first launch the window takes WINDOW_DEFAULT_SHARE of the primary
// display's work area, between the smallest and largest default sizes (or
// the whole work area on a smaller screen). It doesn't grow past the
// largest on a big monitor. After that it reopens as it was closed.
export const WINDOW_DEFAULT_SHARE = 0.85;
export const WINDOW_DEFAULT_MIN_WIDTH = 1280;
export const WINDOW_DEFAULT_MIN_HEIGHT = 800;
export const WINDOW_DEFAULT_MAX_WIDTH = 1600;
export const WINDOW_DEFAULT_MAX_HEIGHT = 1000;
// Below the narrow breakpoint the detail pane becomes a drawer; below this
// the table and folder tree get too narrow to read.
export const WINDOW_MIN_WIDTH = 900;
export const WINDOW_MIN_HEIGHT = 600;

// From this window width down, the detail pane is a drawer.
export const NARROW_WIDTH = 1100;
