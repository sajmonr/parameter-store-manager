// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import useResizableWidth from '../../hooks/useResizableWidth';
import ColumnResizeHandle from './ColumnResizeHandle';

const Column = () => {
  const { width, setWidth, reset } = useResizableWidth({
    storageKey: 'testColumn',
    defaultWidth: 300,
    min: 160,
    max: 500
  });
  return (
    <div>
      <output>{width}</output>
      <ColumnResizeHandle width={width} onResize={setWidth} onReset={reset} />
    </div>
  );
};

// Pointer only, so hidden from screen readers.
const handle = () => screen.getByRole('separator', { hidden: true });
const width = () => Number(screen.getByRole('status').textContent);
const drag = (from: number, to: number) => {
  fireEvent.pointerDown(handle(), { button: 0, clientX: from, pointerId: 1 });
  fireEvent.pointerMove(handle(), { clientX: to, pointerId: 1 });
  fireEvent.pointerUp(handle(), { clientX: to, pointerId: 1 });
};

beforeEach(() => window.localStorage.clear());

describe('ColumnResizeHandle', () => {
  it('resizes by the distance dragged, within the limits', () => {
    render(<Column />);
    expect(width()).toBe(300);
    drag(100, 150);
    expect(width()).toBe(350);
    drag(100, 900);
    expect(width()).toBe(500);
    expect(window.localStorage.getItem('testColumn')).toBe('500');
  });

  it('only follows the pointer while dragging', () => {
    render(<Column />);
    fireEvent.pointerMove(handle(), { clientX: 400, pointerId: 1 });
    expect(width()).toBe(300);
  });

  it('goes back to the default on double-click', () => {
    render(<Column />);
    drag(100, 50);
    expect(width()).toBe(250);
    fireEvent.doubleClick(handle());
    expect(width()).toBe(300);
    expect(window.localStorage.getItem('testColumn')).toBeNull();
  });
});
