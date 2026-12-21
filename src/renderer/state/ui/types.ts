// UI state shared by the header, folder tree, table and detail pane.
import type { EditableParameterType } from '../../../shared/parameterTypes';
import type { CompareFilter } from '../../utils/compare';
import type { DuplicateOrigin } from '../../utils/duplicate';
import type { Location, LocationView } from '../../utils/location';
import type { Naming } from '../../utils/naming';

export type Page = 'parameters' | 'importExport' | 'settings';

export type SettingsSection = 'aws' | 'services' | 'display';

// The new-parameter form's starting values: when setting a key that's
// missing in an environment, or creating at a sidebar node.
export interface NewParameterPrefill {
  // The name to create instead, as a service, environment and key.
  target?: { service: string; env: string; key: string };
  // Where to start instead of the location: a sidebar node's place.
  naming?: Naming;
  description?: string;
  type?: EditableParameterType;
  kmsKey?: string;
  value?: string;
  // The value field gets the focus.
  focusValue?: boolean;
}

// One opening of the new-parameter dialog.
export interface NewParameterRequest {
  // Tells apart two openings with the same prefill.
  id: number;
  // null for a blank form.
  prefill: NewParameterPrefill | null;
}

// One opening of Create multiple.
export interface BulkCreateRequest {
  id: number;
  // Where it starts; null for the location.
  naming: Naming | null;
}

// One opening of Duplicate: what it copies, fixed when it opens.
export interface DuplicateRequest {
  id: number;
  names: string[];
  origin: DuplicateOrigin;
}

// The copy dialog's starting point.
export interface CopyRequest {
  // Tells apart two openings for the same parameter.
  id: number;
  // The parameter whose value is copied; the user can pick another
  // environment's.
  source: string;
  // The environments ticked from the start.
  preselectTargets: string[];
  // The user is asked to check the source: opened to fill a missing value.
  pickSource: boolean;
}

// Parameters waiting for the delete confirmation: the checked rows, a
// sidebar node's tree (`label` is its path) or the open parameter (`label` is
// its name).
export interface DeleteRequest {
  kind: 'selection' | 'tree' | 'parameter';
  label: string;
  names: string[];
  // The environments the names are in, when the request spans several and
  // the dialog should say so: a Services node's tree.
  environments?: string[];
  // A tree's names are only the search matches in it.
  filtered?: boolean;
}

export interface Checked {
  // The table context they were checked in (see views.useCheckContext).
  // In any other context, no rows are checked.
  context: string;
  names: ReadonlySet<string>;
}

export interface UiState {
  page: Page;
  // Where the parameter list is, as last set; null until then, which is the
  // default view's starting place. It can point at a service that was since
  // removed, so it is read through getLocation or useLocation.
  location: Location | null;
  // The environment last picked in a grouped view. Other services open on
  // it when they are in it.
  lastEnv: string | null;
  query: string;
  // The expanded tree nodes of each view.
  expanded: Record<LocationView, string[]>;
  // The parameter the detail pane shows; null while the pane is closed.
  selectedName: string | null;
  // The table rows checked for bulk actions, by full name.
  checked: Checked;
  // Whether a service shows its environments side by side instead of one
  // environment's table. Kept while moving around the Services view; only
  // a service shows it (see views.useCompareMode).
  compare: boolean;
  compareFilter: CompareFilter;
  // The SecureStrings shown unmasked in the table and the compare grid.
  revealed: ReadonlySet<string>;
  pendingDelete: DeleteRequest | null;
  // null while the copy dialog is closed.
  copyRequest: CopyRequest | null;
  // null while the new-parameter dialog is closed.
  newRequest: NewParameterRequest | null;
  // null while Create multiple is closed.
  bulkRequest: BulkCreateRequest | null;
  // null while Duplicate is closed.
  duplicateRequest: DuplicateRequest | null;
  // The section the Settings page shows; kept while the page is hidden.
  settingsSection: SettingsSection;
}
