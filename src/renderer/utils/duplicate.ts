// Duplicate: copies parameters to a new name, folder or service. Each copy
// stays in its source's environment and keeps its value, type, KMS key and
// description. These are its rules, without React.
import type { PutParameterRequest } from '../../main/endpoints/parameters/putParameter/putParameter.contract';
import {
  isEditableType,
  isSecureType,
  PARAMETER_TYPE
} from '../../shared/parameterTypes';
import { compareLocale } from '../../shared/sort';
import { isOtherLocation } from './location';
import type { Location, LocationContext } from './location';
import { NAME_ERRORS, nameErrorOf } from './naming';
import type { ParameterEntry } from './parameterList';
import { folderOf, foldersOf, rootFolder } from './paths';
import { plural } from './plural';
import {
  environmentsOf,
  environmentsOfNames,
  parse,
  pathOf
} from './structure';

// Where Duplicate was started.
export interface DuplicateOrigin {
  // A sidebar node's place, or the table's location for checked rows and
  // the detail pane.
  location: Location;
  // From a sidebar node, whose folder is the source folder. Rows and the
  // detail pane use the deepest folder their keys share.
  node: boolean;
  // A node's names are only the search matches in it.
  filtered: boolean;
  // The node's path, for the title while filtered.
  label: string;
}

// What is copied, fixed when the dialog opens.
export interface DuplicateSource {
  // Structured: a service's keys, each in its environments. Path: full
  // names, in the Paths view, under Other paths and with grouping off.
  mode: 'structured' | 'path';
  // The sources' service; '' in path mode.
  service: string;
  // The environments the sources are in, in the configured order; [] in
  // path mode.
  envs: string[];
  // One per preview row, sorted: keys, or full names in path mode.
  keys: string[];
  // Each key's source name by environment ('' in path mode).
  names: ReadonlyMap<string, ReadonlyMap<string, string>>;
  // One key: the destination is a key (or path), not a folder.
  single: boolean;
  // What the destination replaces: the key or name when single, otherwise
  // the folder the keys keep their paths under ('' for the whole service).
  base: string;
}

// The deepest folder every name is in: '' when they share none.
export const sharedFolder = (names: readonly string[], delimiter: string) => {
  const [first] = names;
  if (first === undefined || !delimiter) return '';
  const folders = foldersOf(first, delimiter).reverse();
  return folders.find(f => names.every(n => n.startsWith(f))) ?? '';
};

const nodeFolderOf = (location: Location, delimiter: string) => {
  if (location.view === 'paths') return location.scope || rootFolder(delimiter);
  if (isOtherLocation(location)) {
    return location.folder || rootFolder(delimiter);
  }
  return location.folder;
};

const isGrouped = (location: Location, { structure }: LocationContext) =>
  structure.enabled && location.view !== 'paths' && !isOtherLocation(location);

// Why `names` can't be duplicated together, or null when they can. Only
// where there are services: a service's keys go one service at a time.
export const duplicateBlockOf = (
  names: readonly string[],
  location: Location,
  ctx: LocationContext
) => {
  if (!names.length) return 'Nothing to duplicate.';
  if (!isGrouped(location, ctx)) return null;
  const services = new Set(
    names.map(n => parse(n, ctx.structure, ctx.delimiter)?.service ?? null)
  );
  if (services.has(null) && services.size > 1) {
    return 'Duplicate parameters in a service and other paths separately.';
  }
  return services.size > 1
    ? 'Duplicate works within one service at a time.'
    : null;
};

// Each name's key in every environment of its service that has it, in the
// loaded list: what checked rows and the detail pane mean in the Services
// view. A name under Other paths stays as it is.
export const inEveryEnvironment = (
  names: readonly string[],
  existing: { has: (name: string) => boolean },
  { structure, delimiter }: LocationContext
) => {
  const all = new Set<string>();
  names.forEach(name => {
    const match = parse(name, structure, delimiter);
    if (!match) {
      all.add(name);
      return;
    }
    environmentsOf(match.service, structure).forEach(({ segment }) => {
      const other = pathOf(
        segment,
        match.service,
        match.key,
        structure,
        delimiter
      );
      if (existing.has(other)) all.add(other);
    });
  });
  return [...all];
};

export const duplicateSourceOf = (
  names: readonly string[],
  origin: DuplicateOrigin,
  ctx: LocationContext
): DuplicateSource => {
  const { structure, delimiter } = ctx;
  const matches = names.map(name => parse(name, structure, delimiter));
  const service = matches[0]?.service;
  const structured =
    isGrouped(origin.location, ctx) &&
    !!service &&
    matches.every(m => m?.service === service);

  const byKey = new Map<string, Map<string, string>>();
  names.forEach((name, index) => {
    const match = structured ? matches[index]! : null;
    const key = match ? match.key : name;
    const envs = byKey.get(key) ?? new Map<string, string>();
    envs.set(match ? match.env : '', name);
    byKey.set(key, envs);
  });
  const keys = [...byKey.keys()].sort(compareLocale);
  const single = keys.length === 1;
  let base: string;
  if (single) base = keys[0]!;
  else if (origin.node) base = nodeFolderOf(origin.location, delimiter);
  else base = sharedFolder(keys, delimiter);
  if (!structured && !single && !base) base = rootFolder(delimiter);

  return {
    mode: structured ? 'structured' : 'path',
    service: structured ? service : '',
    envs: structured ? environmentsOfNames(names, structure, delimiter) : [],
    keys,
    names: byKey,
    single,
    base
  };
};

const COPY = 'Copy';

// The destination it starts with: the source key or folder with Copy
// added, since the source itself is not a valid destination.
export const defaultDestination = (
  { single, base, mode }: DuplicateSource,
  delimiter: string
) => {
  const root = rootFolder(delimiter);
  // SSM allows a name outside the root; its copy goes under it.
  if (single) {
    return mode === 'path' && !base.startsWith(root)
      ? root + base + COPY
      : base + COPY;
  }
  if (base && base !== root) {
    return `${base.slice(0, -delimiter.length)}${COPY}${delimiter}`;
  }
  return `${mode === 'path' ? root : ''}${COPY}${delimiter}`;
};

// A folder gets its trailing delimiter. '' stays the service's root.
export const normalizeDestination = (
  text: string,
  { single }: DuplicateSource,
  delimiter: string
) => (single || !text || text.endsWith(delimiter) ? text : text + delimiter);

export interface Destination {
  // The target service; '' in path mode.
  service: string;
  // The key or folder in structured mode, the full path or folder in path
  // mode, as typed.
  text: string;
}

export interface DestinationError {
  text: string;
  // The destination is the source: not a mistake in what was typed, so it
  // reads as guidance, not in red.
  muted: boolean;
}

// Why the destination can't be used, or null when it can.
export const destinationErrorOf = (
  destination: Destination,
  source: DuplicateSource,
  { delimiter }: LocationContext
): DestinationError | null => {
  const { single, mode } = source;
  const structured = mode === 'structured';
  const text = normalizeDestination(destination.text, source, delimiter);
  const error = (message: string) => ({ text: message, muted: false });

  if (structured && text.startsWith(delimiter)) {
    return error(
      `Leave out the leading ${delimiter}. The key goes under the service.`
    );
  }
  if (!structured && !text.startsWith(rootFolder(delimiter))) {
    return error(`Start the path with ${rootFolder(delimiter)}.`);
  }
  const root = structured ? '' : rootFolder(delimiter);
  if (single && text === root) {
    return error(structured ? 'Enter a key.' : 'Enter a path.');
  }
  switch (nameErrorOf(text, mode, delimiter)) {
    case NAME_ERRORS.spaces:
      return error(
        structured
          ? "Keys can't contain spaces."
          : "Paths can't contain spaces."
      );
    case NAME_ERRORS.characters:
      return error(`Use letters, digits, _ . - and ${delimiter} only.`);
    case NAME_ERRORS.emptySegment:
      return error(`Remove the empty folder (${delimiter}${delimiter}).`);
    case NAME_ERRORS.noName:
      if (single) return error(`Add a name after the last ${delimiter}.`);
      break;
    default:
  }
  if (destination.service === source.service && text === source.base) {
    const what = structured ? 'service or ' : '';
    return {
      text: `Choose a different ${what}${single ? (structured ? 'key' : 'path') : 'folder'}.`,
      muted: true
    };
  }
  return null;
};

// The target of a source key: a key in structured mode, a name in path mode.
export const targetKeyOf = (
  key: string,
  source: DuplicateSource,
  destination: string
) => {
  if (source.single) return destination;
  // A name outside the root keeps all of itself under the destination.
  const rest = key.startsWith(source.base)
    ? key.slice(source.base.length)
    : key;
  return destination + rest;
};

export type CellStatus =
  | { kind: 'new' }
  // The target exists and gets a new version; `typeChange` when its type
  // is different.
  | { kind: 'overwrite'; typeChange: { from: string; to: string } | null }
  | { kind: 'skip'; reason: SkipReason }
  // The source's value hasn't arrived yet.
  | { kind: 'loading' }
  // The key isn't among the sources in that environment.
  | { kind: 'none' }
  // The destination has an error, so there is no target yet.
  | { kind: 'pending' };

export type SkipReason =
  // The target service doesn't have the source's environment.
  | 'environment'
  | 'stringList'
  | 'unreadable'
  // The source was deleted since the dialog opened.
  | 'missing'
  // The target is one of the sources, which must stay as they are.
  | 'original'
  // Another source is copied to the same name.
  | 'conflict';

export interface PlanCell {
  status: CellStatus;
  // The source and target names, when the key is a source there.
  source: string | null;
  target: string | null;
}

export interface PlanRow {
  key: string;
  // The target key (or path) as its destination folder, shown muted, and
  // the rest; both '' while the destination has an error.
  folder: string;
  rest: string;
  // Any of its sources is a SecureString.
  secure: boolean;
  // By column: an environment, or '' in path mode.
  cells: ReadonlyMap<string, PlanCell>;
}

export interface DuplicatePlan {
  // The environments in order, or [''] in path mode.
  columns: string[];
  // Columns the target service doesn't have.
  missing: string[];
  rows: PlanRow[];
  // What would be saved, in row order.
  copies: { source: ParameterEntry; target: string }[];
  // The environments something is copied in.
  copyEnvs: string[];
  overwrites: number;
  skipped: Record<SkipReason, number>;
  loading: number;
}

export const planOf = ({
  source,
  destination,
  valid,
  byName,
  loading,
  ctx
}: {
  source: DuplicateSource;
  destination: Destination;
  // Whether the destination has no error.
  valid: boolean;
  byName: ReadonlyMap<string, ParameterEntry>;
  // The parameter list is still loading, so a missing value may yet arrive.
  loading: boolean;
  ctx: LocationContext;
}): DuplicatePlan => {
  const { structure, delimiter } = ctx;
  const structured = source.mode === 'structured';
  const columns = structured ? source.envs : [''];
  const targetEnvs = new Set(
    environmentsOf(destination.service, structure).map(e => e.segment)
  );
  const missing = structured ? columns.filter(env => !targetEnvs.has(env)) : [];
  const text = normalizeDestination(destination.text, source, delimiter);

  const plan: DuplicatePlan = {
    columns,
    missing,
    rows: [],
    copies: [],
    copyEnvs: [],
    overwrites: 0,
    skipped: {
      environment: 0,
      stringList: 0,
      unreadable: 0,
      missing: 0,
      original: 0,
      conflict: 0
    },
    loading: 0
  };
  const copyEnvs = new Set<string>();
  const originals = new Set(
    [...source.names.values()].flatMap(envs => [...envs.values()])
  );
  const targets = new Set<string>();

  plan.rows = source.keys.map(key => {
    const targetKey = valid ? targetKeyOf(key, source, text) : '';
    const folder = !valid
      ? ''
      : source.single
        ? folderOf(targetKey, delimiter)
        : text;
    const sources = source.names.get(key)!;
    const cells = new Map<string, PlanCell>();
    let secure = false;
    columns.forEach(env => {
      const name = sources.get(env) ?? null;
      if (!name) {
        cells.set(env, {
          status: { kind: 'none' },
          source: null,
          target: null
        });
        return;
      }
      const entry = byName.get(name);
      if (entry?.Type === PARAMETER_TYPE.SecureString) secure = true;
      const target = !valid
        ? null
        : structured
          ? pathOf(env, destination.service, targetKey, structure, delimiter)
          : targetKey;
      const cell = (status: CellStatus) =>
        cells.set(env, { status, source: name, target });
      const skip = (reason: SkipReason) => {
        plan.skipped[reason] += 1;
        cell({ kind: 'skip', reason });
      };
      // No tag means anything until the destination is valid.
      if (!target) cell({ kind: 'pending' });
      else if (!entry) skip('missing');
      else if (structured && !targetEnvs.has(env)) skip('environment');
      else if (!isEditableType(entry.Type)) skip('stringList');
      else if (entry.Value === undefined && !loading) skip('unreadable');
      else if (entry.Value === undefined) {
        plan.loading += 1;
        cell({ kind: 'loading' });
      } else if (originals.has(target)) skip('original');
      else if (targets.has(target)) skip('conflict');
      else {
        targets.add(target);
        const existing = byName.get(target);
        if (existing) {
          plan.overwrites += 1;
          const from = existing.Type;
          const to = entry.Type;
          cell({
            kind: 'overwrite',
            typeChange: from && to && from !== to ? { from, to } : null
          });
        } else cell({ kind: 'new' });
        plan.copies.push({ source: entry, target });
        copyEnvs.add(env);
      }
    });
    return {
      key,
      folder,
      rest: targetKey.slice(folder.length),
      secure,
      cells
    };
  });
  plan.copyEnvs = columns.filter(env => copyEnvs.has(env));
  return plan;
};

// A copy as a save: the source's value, type, KMS key and description,
// overwriting a target that exists by then.
export const copyRequestOf = ({
  source,
  target
}: {
  source: ParameterEntry;
  target: string;
}): PutParameterRequest => ({
  name: target,
  value: source.Value ?? '',
  // StringList sources are never copied.
  ...(isEditableType(source.Type) && { type: source.Type }),
  description: source.Description ?? '',
  ...(isSecureType(source.Type) && source.KeyId && { kmsKey: source.KeyId }),
  overwrite: true
});

export const canDuplicate = (plan: DuplicatePlan, valid: boolean) =>
  valid && !plan.loading && plan.copies.length > 0;

const environmentsText = (envs: string[]) =>
  envs.length === 1 ? envs[0]! : `${envs.length} environments`;

export const titleOf = (source: DuplicateSource, origin: DuplicateOrigin) => {
  if (origin.node && origin.filtered) {
    return `Duplicate the matches in ${origin.label}`;
  }
  if (source.single) return 'Duplicate parameter';
  return source.mode === 'structured'
    ? `Duplicate ${source.keys.length.toLocaleString()} keys`
    : `Duplicate ${plural(source.keys.length, 'parameter')}`;
};

export const subtitleOf = ({ mode, single, envs }: DuplicateSource) => {
  if (mode === 'path') {
    return single
      ? 'Copies the parameter to a new name. The original stays.'
      : 'Copies the parameters under a new folder. The originals stay.';
  }
  const where = envs.length === 1 ? envs[0]! : `${envs.length} environments`;
  if (!single) {
    return `Copies the keys under a new folder in ${where}. The originals stay.`;
  }
  return envs.length === 1
    ? `Copies the parameter to a new name in ${where}. The original stays.`
    : `Copies the key to a new name in ${where}. The original stays.`;
};

// Under the destination, while it has no error.
export const hintOf = ({ mode, envs, names }: DuplicateSource) => {
  const one = names.size === 1 && (mode === 'path' || envs.length === 1);
  if (mode === 'path') {
    return one
      ? 'The copy keeps its value, type and description.'
      : 'Each copy keeps its value, type and description.';
  }
  if (envs.length > 1) {
    return 'Each copy stays in its own environment and keeps its value, type and description.';
  }
  return one
    ? `The copy stays in ${envs[0]} and keeps its value, type and description.`
    : `Copies stay in ${envs[0]} and keep their value, type and description.`;
};

const parameters = (count: number) => plural(count, 'parameter');

// What won't happen as the user may expect, above the summary.
export const warningsOf = (plan: DuplicatePlan, service: string) => {
  const warnings: string[] = [];
  plan.missing.forEach(env => {
    const count = plan.rows.filter(row => {
      const status = row.cells.get(env)?.status;
      return status?.kind === 'skip' && status.reason === 'environment';
    }).length;
    if (count) {
      warnings.push(
        `${service} has no ${env} environment. ${parameters(count)} won't be copied.`
      );
    }
  });
  const { stringList, unreadable, missing, original, conflict } = plan.skipped;
  if (missing) {
    warnings.push(
      `${parameters(missing)} no longer ${missing === 1 ? 'exists' : 'exist'} and won't be copied.`
    );
  }
  if (original) {
    warnings.push(
      `${parameters(original)} won't be copied: ${original === 1 ? 'its copy' : 'their copies'} would overwrite an original.`
    );
  }
  if (conflict) {
    warnings.push(
      `${parameters(conflict)} won't be copied: another copy has the same name.`
    );
  }
  if (stringList) {
    warnings.push(
      `${plural(stringList, 'StringList parameter')} won't be copied. StringList is not supported yet.`
    );
  }
  if (unreadable) {
    warnings.push(
      `${parameters(unreadable)} won't be copied. ${unreadable === 1 ? 'Its value' : 'Their values'} can't be read.`
    );
  }
  if (plan.overwrites) {
    warnings.push(
      plan.overwrites === 1
        ? '1 parameter already exists and will be overwritten.'
        : `${parameters(plan.overwrites)} already exist and will be overwritten.`
    );
  }
  return warnings;
};

export const summaryOf = (
  plan: DuplicatePlan,
  mode: DuplicateSource['mode']
) => {
  const count = plan.copies.length;
  if (!count) return 'Nothing can be copied.';
  if (mode === 'path') return parameters(count);
  return `${parameters(count)} in ${environmentsText(plan.copyEnvs)}`;
};

// Why a cell isn't copied, for its tooltip.
export const skipReasonText = (
  reason: SkipReason,
  env: string,
  service: string
) =>
  ({
    environment: `${service} has no ${env} environment.`,
    stringList: 'StringList is not supported yet.',
    unreadable: "Can't read the value.",
    missing: 'It no longer exists.',
    original: 'The copy would overwrite an original.',
    conflict: 'Another copy has the same name.'
  })[reason];

// The selection bar's tooltip: what Duplicate copies, or why it can't.
export const selectionTipOf = ({
  count,
  everyEnvironment,
  block
}: {
  count: number;
  everyEnvironment: boolean;
  block: string | null;
}) => {
  if (block) return block;
  return everyEnvironment
    ? `Copies ${plural(count, 'parameter')}: the checked keys in every environment`
    : `Copies the ${plural(count, 'checked parameter')}`;
};

// Where the copies went, for the notification: the path up to the key or
// folder, with {environment} for several environments.
export const destinationPathOf = (
  source: DuplicateSource,
  destination: Destination,
  envs: string[],
  { structure, delimiter }: LocationContext
) => {
  const text = normalizeDestination(destination.text, source, delimiter);
  if (source.mode === 'path') return text;
  const env = envs.length === 1 ? envs[0]! : '{environment}';
  return pathOf(env, destination.service, text, structure, delimiter);
};
