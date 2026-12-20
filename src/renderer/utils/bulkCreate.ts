// Create multiple: one folder, picked once, and a row per key and value.
// In structured mode the naming's `key` is the folder below the service; in
// path mode its `path` is the full folder.
import type { LocationContext } from './location';
import { keyErrorText, nameErrorOf, NAME_ERRORS, targetsOf } from './naming';
import type { NameError, Naming } from './naming';
import { rootFolder } from './paths';
import { plural } from './plural';
import { parse, pathOf } from './structure';

export interface BulkRow {
  // Tells rows apart while they are added and removed.
  id: number;
  key: string;
  value: string;
  // SecureString; otherwise String.
  secure: boolean;
}

export const emptyRow = (id: number): BulkRow => ({
  id,
  key: '',
  value: '',
  secure: false
});

// A row with neither a key nor a value is ignored.
export const isBlankRow = (row: BulkRow) => !row.key && !row.value;

// Keeps one blank row at the end, so typing in the last row adds the next.
// `nextId` gives the id of a row it adds.
export const withTrailingBlankRow = (rows: BulkRow[], nextId: () => number) =>
  rows.length && isBlankRow(rows[rows.length - 1]!)
    ? rows
    : [...rows, emptyRow(nextId())];

// The folder as typed, or empty.
export const folderTextOf = (naming: Naming) =>
  naming.mode === 'structured' ? naming.key : naming.path;

// The folder the keys go under, ending in the delimiter: the service root
// for an empty structured folder, the root for an empty path.
export const normalizeFolder = (
  text: string,
  naming: Naming,
  delimiter: string
) => {
  if (!text) return naming.mode === 'path' ? rootFolder(delimiter) : '';
  return text.endsWith(delimiter) ? text : text + delimiter;
};

// What's wrong with the folder, or null. A folder has no name after its
// last delimiter, so that isn't an error here.
export const folderErrorOf = (naming: Naming, delimiter: string) => {
  const folder = normalizeFolder(folderTextOf(naming), naming, delimiter);
  const error = nameErrorOf(folder, naming.mode, delimiter);
  return error === NAME_ERRORS.noName ? null : error;
};

// The full names a key creates under the folder, one per selected
// environment in structured mode.
export const rowTargetsOf = (
  key: string,
  naming: Naming,
  ctx: LocationContext
) => {
  const folder = normalizeFolder(folderTextOf(naming), naming, ctx.delimiter);
  return naming.mode === 'structured'
    ? targetsOf({ ...naming, key: folder + key }, ctx)
    : [folder + key];
};

// Why a row can't be created, beyond what nameErrorOf finds in its key.
export const ROW_ERRORS = {
  // A value with no key.
  noKey: 'noKey',
  // Another row has the same key.
  repeated: 'repeated',
  // The name exists already, in `existingEnvs` when there are environments.
  exists: 'exists'
} as const;

export type RowError =
  | { kind: 'key'; error: NameError }
  | { kind: typeof ROW_ERRORS.noKey | typeof ROW_ERRORS.repeated }
  | { kind: typeof ROW_ERRORS.exists; existingEnvs: string[] };

export type RowStatus = 'blank' | 'error' | 'noValue' | 'ready';

export interface RowCheck {
  status: RowStatus;
  error: RowError | null;
  targets: string[];
}

export interface BulkCheck {
  rows: Map<number, RowCheck>;
  // The rows that create something: neither blank nor in error.
  filled: number;
  errors: number;
  noValue: number;
}

// Checks every row against the folder, the other rows and the names that
// exist already. `created` are names an earlier, partly failed try made;
// they don't count as existing. While the folder has an error, the rows
// are checked without targets.
export const checkRows = (
  rows: BulkRow[],
  naming: Naming,
  ctx: LocationContext,
  existing: ReadonlySet<string>,
  created: ReadonlySet<string>
): BulkCheck => {
  const { structure, delimiter } = ctx;
  const folderOk = !folderErrorOf(naming, delimiter);
  const keyCounts = new Map<string, number>();
  rows.forEach(row => {
    if (row.key) keyCounts.set(row.key, (keyCounts.get(row.key) ?? 0) + 1);
  });

  const checks = new Map<number, RowCheck>();
  let filled = 0;
  let errors = 0;
  let noValue = 0;
  rows.forEach(row => {
    if (isBlankRow(row)) {
      checks.set(row.id, { status: 'blank', error: null, targets: [] });
      return;
    }
    const keyError = row.key
      ? nameErrorOf(row.key, 'structured', delimiter)
      : null;
    const targets =
      folderOk && row.key && !keyError
        ? rowTargetsOf(row.key, naming, ctx)
        : [];
    const existingTargets = targets.filter(
      name => existing.has(name) && !created.has(name)
    );

    let error: RowError | null = null;
    if (!row.key) error = { kind: ROW_ERRORS.noKey };
    else if (keyError) error = { kind: 'key', error: keyError };
    else if ((keyCounts.get(row.key) ?? 0) > 1) {
      error = { kind: ROW_ERRORS.repeated };
    } else if (existingTargets.length) {
      error = {
        kind: ROW_ERRORS.exists,
        existingEnvs:
          naming.mode === 'structured'
            ? existingTargets.map(
                name => parse(name, structure, delimiter)?.env ?? name
              )
            : []
      };
    }

    let status: RowStatus = 'ready';
    if (error) {
      status = 'error';
      errors += 1;
    } else if (!row.value) {
      status = 'noValue';
      noValue += 1;
    } else {
      filled += 1;
    }
    checks.set(row.id, { status, error, targets });
  });
  return { rows: checks, filled, errors, noValue };
};

// The names to create, row by row, in the rows' order.
export const readyTargets = (rows: BulkRow[], check: BulkCheck) =>
  rows.flatMap(row => {
    const rowCheck = check.rows.get(row.id);
    return rowCheck?.status === 'ready'
      ? rowCheck.targets.map(name => ({ name, row }))
      : [];
  });

// What a row says under it. With several environments selected, an
// existing name says where it exists.
export const rowErrorText = (
  error: RowError,
  naming: Naming,
  delimiter: string
) => {
  switch (error.kind) {
    case 'key':
      return keyErrorText(error.error, delimiter);
    case ROW_ERRORS.noKey:
      return 'Add a key.';
    case ROW_ERRORS.repeated:
      return 'This key is repeated in the list.';
    default:
      return naming.mode === 'structured' && naming.envs.length > 1
        ? `Already exists in ${error.existingEnvs.join(', ')}.`
        : 'This name already exists.';
  }
};

// Where the keys go: the full folder, with `{environment}` in place of the
// environment when several are selected.
export const placePathOf = (naming: Naming, ctx: LocationContext) => {
  const { structure, delimiter } = ctx;
  const folder = normalizeFolder(folderTextOf(naming), naming, delimiter);
  if (naming.mode === 'path') return folder;
  const env = naming.envs.length === 1 ? naming.envs[0]! : '{environment}';
  return pathOf(env, naming.service, folder, structure, delimiter);
};

// The footer's note: the first that applies of nothing typed, rows to fix,
// rows without a value, and the shortcut. `danger` when rows need fixing.
export const footerHintOf = (
  check: BulkCheck,
  envCount: number,
  shortcut: string
): { text: string; danger: boolean } => {
  if (!check.filled && !check.errors && !check.noValue) {
    return { text: 'Type a key to start.', danger: false };
  }
  if (check.errors) {
    return { text: `${plural(check.errors, 'row')} to fix`, danger: true };
  }
  if (check.noValue) {
    const verb = check.noValue === 1 ? 'needs' : 'need';
    return {
      text: `${plural(check.noValue, 'row')} still ${verb} a value`,
      danger: false
    };
  }
  if (envCount > 1) {
    return {
      text: `${plural(check.filled, 'key')} × ${envCount} environments · ${shortcut} to create`,
      danger: false
    };
  }
  return { text: `${shortcut} to create`, danger: false };
};

// Why a row's names weren't created, from the last try. With several, each
// error says where: "staging: AccessDenied: Denied", and environments with
// the same error share it. Null when none of them failed.
export const rowFailureText = (
  names: string[],
  failed: ReadonlyMap<string, string>,
  { structure, delimiter }: LocationContext
) => {
  const byError = new Map<string, string[]>();
  names.forEach(name => {
    const error = failed.get(name);
    if (!error) return;
    const where = parse(name, structure, delimiter)?.env ?? name;
    byError.set(error, [...(byError.get(error) ?? []), where]);
  });
  if (!byError.size) return null;
  if (names.length === 1) return [...byError.keys()][0]!;
  return [...byError]
    .map(([error, where]) => `${where.join(', ')}: ${error}`)
    .join(' · ');
};
