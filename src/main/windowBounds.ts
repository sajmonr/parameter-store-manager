/**
 * The main window's size and place: the first-launch default, and whether
 * the size and place it was closed with can be used again. Pure, so it is
 * tested without Electron; ./windowState reads the displays and the file.
 */
import {
  WINDOW_DEFAULT_MAX_HEIGHT,
  WINDOW_DEFAULT_MAX_WIDTH,
  WINDOW_DEFAULT_MIN_HEIGHT,
  WINDOW_DEFAULT_MIN_WIDTH,
  WINDOW_DEFAULT_SHARE
} from '../shared/layout';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowState extends Bounds {
  maximized: boolean;
}

// A share of `available`, between the smallest and largest default sizes,
// but never more than there is.
const defaultLength = (available: number, min: number, max: number) =>
  Math.min(
    available,
    Math.max(min, Math.min(max, Math.round(available * WINDOW_DEFAULT_SHARE)))
  );

// The first-launch window, centred in the primary display's work area.
export const defaultBounds = (workArea: Bounds): Bounds => {
  const width = defaultLength(
    workArea.width,
    WINDOW_DEFAULT_MIN_WIDTH,
    WINDOW_DEFAULT_MAX_WIDTH
  );
  const height = defaultLength(
    workArea.height,
    WINDOW_DEFAULT_MIN_HEIGHT,
    WINDOW_DEFAULT_MAX_HEIGHT
  );
  return {
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
    width,
    height
  };
};

const contains = (area: Bounds, x: number, y: number) =>
  x >= area.x &&
  x < area.x + area.width &&
  y >= area.y &&
  y < area.y + area.height;

// Whether the window would show on one of the displays: its centre is in a
// work area. Not when the display it was on is gone.
export const isOnDisplay = (bounds: Bounds, workAreas: Bounds[]) => {
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  return workAreas.some(area => contains(area, x, y));
};

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

// The saved state, or null when `data` isn't one, such as a damaged file.
export const parseWindowState = (data: unknown): WindowState | null => {
  if (typeof data !== 'object' || data === null) return null;
  const { x, y, width, height, maximized } = data as Record<string, unknown>;
  if (![x, y, width, height].every(isNumber)) return null;
  if ((width as number) <= 0 || (height as number) <= 0) return null;
  return {
    x: x as number,
    y: y as number,
    width: width as number,
    height: height as number,
    maximized: maximized === true
  };
};

// Where the window opens: as it was closed, if that is still on a display,
// otherwise the default on the primary display.
export const initialWindowState = (
  saved: WindowState | null,
  primaryWorkArea: Bounds,
  workAreas: Bounds[]
): WindowState =>
  saved && isOnDisplay(saved, workAreas)
    ? saved
    : { ...defaultBounds(primaryWorkArea), maximized: false };
