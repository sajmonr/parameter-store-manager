import { describe, expect, it } from 'vitest';
import {
  COMPARE_KEY_MAX_WIDTH,
  COMPARE_KEY_MIN_WIDTH,
  compareKeyMaxWidth,
  MIN_TABLE_WIDTH,
  PANE_WIDTH,
  RAIL_WIDTH,
  SIDER_MIN_WIDTH,
  siderMaxWidth,
  TABLE_CHECKBOX_COLUMN_WIDTH,
  TABLE_LOCK_COLUMN_WIDTH,
  TABLE_NAME_MIN_WIDTH,
  TABLE_VALUE_MIN_WIDTH,
  tableNameDefaultWidth,
  tableNameMaxWidth
} from './layout';

describe('siderMaxWidth', () => {
  it('leaves room for the rail and the table next to the pane', () => {
    expect(siderMaxWidth(1280, false)).toBe(424);
    expect(siderMaxWidth(1100, false)).toBe(244);
  });

  it('ignores the pane when it is a drawer, up to 600px', () => {
    expect(siderMaxWidth(1100, true)).toBe(600);
    expect(siderMaxWidth(900, true)).toBe(484);
  });

  it('never goes below the minimum width', () => {
    expect(siderMaxWidth(900, false)).toBe(SIDER_MIN_WIDTH);
  });

  it('keeps the table at its minimum width when the sider is at its widest', () => {
    [1100, 1280, 1600].forEach(window => {
      const table =
        window - RAIL_WIDTH - PANE_WIDTH - siderMaxWidth(window, false);
      expect(table).toBeGreaterThanOrEqual(MIN_TABLE_WIDTH);
    });
    // The narrowest window: no docked pane.
    expect(900 - RAIL_WIDTH - siderMaxWidth(900, true)).toBe(MIN_TABLE_WIDTH);
  });
});

describe('table Name column', () => {
  it('defaults to 45% of what the fixed columns leave', () => {
    expect(tableNameDefaultWidth(868)).toBe(360);
  });

  it('leaves the Value column its minimum width', () => {
    expect(tableNameMaxWidth(868)).toBe(640);
  });

  it('fits both minimums in the narrowest table', () => {
    const free =
      MIN_TABLE_WIDTH - TABLE_CHECKBOX_COLUMN_WIDTH - TABLE_LOCK_COLUMN_WIDTH;
    expect(free - tableNameMaxWidth(MIN_TABLE_WIDTH)).toBeGreaterThanOrEqual(
      TABLE_VALUE_MIN_WIDTH
    );
    expect(tableNameMaxWidth(MIN_TABLE_WIDTH)).toBeGreaterThanOrEqual(
      TABLE_NAME_MIN_WIDTH
    );
  });

  it('never goes below the minimum width', () => {
    expect(tableNameDefaultWidth(0)).toBe(TABLE_NAME_MIN_WIDTH);
    expect(tableNameMaxWidth(0)).toBe(TABLE_NAME_MIN_WIDTH);
  });
});

describe('compareKeyMaxWidth', () => {
  it('leaves room for an environment column', () => {
    expect(compareKeyMaxWidth(624)).toBe(424);
    expect(compareKeyMaxWidth(2000)).toBe(COMPARE_KEY_MAX_WIDTH);
    expect(compareKeyMaxWidth(300)).toBe(COMPARE_KEY_MIN_WIDTH);
  });

  it('is not limited by the view until it is measured', () => {
    expect(compareKeyMaxWidth(0)).toBe(COMPARE_KEY_MAX_WIDTH);
  });
});
