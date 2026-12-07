import { describe, expect, it } from 'vitest';
import {
  defaultBounds,
  initialWindowState,
  isOnDisplay,
  parseWindowState
} from './windowBounds';

const area = (width: number, height: number, x = 0, y = 0) => ({
  x,
  y,
  width,
  height
});

describe('defaultBounds', () => {
  it('takes 85% of the work area, centred', () => {
    expect(defaultBounds(area(1728, 1080, 0, 25))).toEqual({
      x: 130,
      y: 106,
      width: 1469,
      height: 918
    });
  });

  it('stops at 1600×1000 on a large monitor', () => {
    expect(defaultBounds(area(3440, 1415))).toEqual({
      x: 920,
      y: 208,
      width: 1600,
      height: 1000
    });
  });

  it('is at least 1280×800', () => {
    expect(defaultBounds(area(1440, 875))).toMatchObject({
      width: 1280,
      height: 800
    });
  });

  it('fills a work area smaller than that', () => {
    expect(defaultBounds(area(1024, 740, 0, 28))).toEqual(
      area(1024, 740, 0, 28)
    );
  });
});

describe('isOnDisplay', () => {
  const displays = [area(1920, 1080), area(2560, 1440, 1920, 0)];

  it('accepts a window centred on any display', () => {
    expect(isOnDisplay(area(1280, 800, 100, 100), displays)).toBe(true);
    expect(isOnDisplay(area(1280, 800, 2200, 200), displays)).toBe(true);
  });

  it('rejects a window on a display that is gone', () => {
    expect(isOnDisplay(area(1280, 800, 4600, 100), displays)).toBe(false);
    expect(isOnDisplay(area(1280, 800, -1500, 100), displays)).toBe(false);
  });
});

describe('parseWindowState', () => {
  it('reads a saved state', () => {
    expect(
      parseWindowState({ x: 1, y: 2, width: 3, height: 4, maximized: true })
    ).toEqual({ x: 1, y: 2, width: 3, height: 4, maximized: true });
    expect(parseWindowState({ x: 1, y: 2, width: 3, height: 4 })).toEqual({
      x: 1,
      y: 2,
      width: 3,
      height: 4,
      maximized: false
    });
  });

  it('rejects anything else', () => {
    expect(parseWindowState(null)).toBeNull();
    expect(parseWindowState('x')).toBeNull();
    expect(parseWindowState({ x: 1, y: 2, width: 3 })).toBeNull();
    expect(parseWindowState({ x: 1, y: 2, width: 0, height: 4 })).toBeNull();
    expect(parseWindowState({ x: 1, y: '2', width: 3, height: 4 })).toBeNull();
  });
});

describe('initialWindowState', () => {
  const primary = area(1920, 1080);

  it('reopens as it was closed', () => {
    const saved = { ...area(1000, 700, 50, 60), maximized: true };
    expect(initialWindowState(saved, primary, [primary])).toEqual(saved);
  });

  it('falls back to the default when nothing usable was saved', () => {
    const fallback = { ...defaultBounds(primary), maximized: false };
    expect(initialWindowState(null, primary, [primary])).toEqual(fallback);
    expect(
      initialWindowState(
        { ...area(1000, 700, 3000, 60), maximized: true },
        primary,
        [primary]
      )
    ).toEqual(fallback);
  });
});
