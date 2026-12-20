import { useRef, useState } from 'react';
import { emptyRow, withTrailingBlankRow } from '../../utils/bulkCreate';
import type { BulkRow } from '../../utils/bulkCreate';

const INITIAL_ROWS = 3;

// Create multiple's rows: three blank ones to start, and always a blank one
// at the end, so typing in the last row adds the next.
const useBulkRows = () => {
  const lastId = useRef(INITIAL_ROWS);
  const nextId = () => (lastId.current += 1);
  const [rows, setRowsState] = useState<BulkRow[]>(() =>
    Array.from({ length: INITIAL_ROWS }, (_, index) => emptyRow(index + 1))
  );

  const setRows = (next: BulkRow[]) =>
    setRowsState(withTrailingBlankRow(next, nextId));

  return {
    rows,
    update: (id: number, change: Partial<Omit<BulkRow, 'id'>>) =>
      setRows(rows.map(row => (row.id === id ? { ...row, ...change } : row))),
    // Removing the only row leaves a blank one.
    remove: (id: number) => setRows(rows.filter(row => row.id !== id)),
    // Adds a blank row, even after the blank one at the end.
    add: () => setRowsState([...rows, emptyRow(nextId())])
  };
};

export type BulkRowsState = ReturnType<typeof useBulkRows>;

export default useBulkRows;
