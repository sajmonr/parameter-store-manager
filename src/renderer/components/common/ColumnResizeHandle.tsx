import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { cx } from '../../utils/classNames';
import styles from './ColumnResizeHandle.module.css';

interface ColumnResizeHandleProps {
  width: number;
  // The new width while dragging; the caller clamps it.
  onResize: (width: number) => void;
  // Back to the default width, on double-click.
  onReset: () => void;
}

// A drag handle on the right edge of a column header; the header must be
// positioned. It captures the pointer, so a drag keeps going outside the
// header. Pointer only, like the sidebar's Splitter, so it is hidden from
// screen readers and stays out of the header's name. Our own rather than react-resizable: one handle per view, and the
// compare grid isn't an antd Table.
const ColumnResizeHandle = ({
  width,
  onResize,
  onReset
}: ColumnResizeHandleProps) => {
  // Where the drag started, or null when not dragging.
  const start = useRef<{ x: number; width: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    // No text selection, and no click on the header behind.
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, width };
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    onResize(start.current.width + event.clientX - start.current.x);
  };

  const stop = () => {
    start.current = null;
    setDragging(false);
  };

  return (
    <div
      role="separator"
      aria-hidden
      className={cx(styles.handle, dragging && styles.dragging)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onClick={event => event.stopPropagation()}
      onDoubleClick={event => {
        event.stopPropagation();
        onReset();
      }}
    />
  );
};

export default ColumnResizeHandle;
