// The detail pane, the create dialogs, the checked rows, compare mode and revealed values.
import type { CompareFilter } from '../../utils/compare';
import { toggleIn, withAll } from '../../utils/sets';
import { get, initialUiState, set } from './store';
import type { Naming } from '../../utils/naming';
import type { DuplicateOrigin } from '../../utils/duplicate';
import type { NewParameterPrefill } from './types';

export const selectParameter = (selectedName: string) => set({ selectedName });

let newRequests = 0;

// Opens the new-parameter dialog over whatever the pane shows. `prefill`
// when setting a missing value or creating at a node, or null for a blank
// form.
export const openNewParameter = (
  prefill: NewParameterPrefill | null = null
) => {
  newRequests += 1;
  set({ newRequest: { id: newRequests, prefill } });
};

export const closeNewParameter = () => set({ newRequest: null });

let bulkRequests = 0;

// Opens Create multiple at `naming`, or at the location.
export const openBulkCreate = (naming: Naming | null = null) => {
  bulkRequests += 1;
  set({ bulkRequest: { id: bulkRequests, naming } });
};

export const closeBulkCreate = () => set({ bulkRequest: null });

let duplicateRequests = 0;

// Opens Duplicate for `names`, which stay what it copies until it closes.
export const openDuplicate = (names: string[], origin: DuplicateOrigin) => {
  duplicateRequests += 1;
  set({ duplicateRequest: { id: duplicateRequests, names, origin } });
};

export const closeDuplicate = () => set({ duplicateRequest: null });

export const closePane = () => set({ selectedName: null });

export const setChecked = (context: string, names: Iterable<string>) =>
  set({ checked: { context, names: new Set(names) } });

export const clearChecked = () => set({ checked: initialUiState.checked });

// Switching between the table and the comparison unchecks the rows.
export const setCompare = (compare: boolean) => {
  if (compare === get().compare) return;
  set({ compare, checked: initialUiState.checked });
};

export const setCompareFilter = (compareFilter: CompareFilter) =>
  set({ compareFilter });

// Masks every SecureString again: another profile or region can have a
// parameter with the same name.
export const clearRevealed = () => set({ revealed: initialUiState.revealed });

export const toggleReveal = (name: string) =>
  set(state => ({ revealed: toggleIn(state.revealed, name) }));

// Reveals every one of `names`, or masks them all again.
export const setRevealed = (names: Iterable<string>, revealed: boolean) =>
  set(state => ({ revealed: withAll(state.revealed, names, revealed) }));
