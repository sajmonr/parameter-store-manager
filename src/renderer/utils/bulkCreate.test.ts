import { describe, expect, it } from 'vitest';
import { DEFAULT_STRUCTURE } from '../../shared/structure';
import type { Structure } from '../../shared/structure';
import {
  checkRows,
  emptyRow,
  folderErrorOf,
  footerHintOf,
  normalizeFolder,
  placePathOf,
  readyTargets,
  rowErrorText,
  rowFailureText,
  rowTargetsOf,
  withTrailingBlankRow
} from './bulkCreate';
import type { BulkRow } from './bulkCreate';
import type { LocationContext } from './location';
import { NAME_ERRORS } from './naming';
import type { Naming } from './naming';

const structure: Structure = {
  ...DEFAULT_STRUCTURE,
  enabled: true,
  services: [{ segment: 'compass', environments: ['development', 'staging'] }]
};
const ctx: LocationContext = { structure, delimiter: '/' };

const structured = (key: string, envs = ['development']): Naming => ({
  mode: 'structured',
  service: 'compass',
  envs,
  key,
  path: ''
});
const pathMode = (path: string): Naming => ({
  mode: 'path',
  service: 'compass',
  envs: ['development'],
  key: '',
  path
});

let ids = 0;
const row = (key: string, value = 'v', secure = false): BulkRow => ({
  id: (ids += 1),
  key,
  value,
  secure
});

const NONE: ReadonlySet<string> = new Set();

describe('rows', () => {
  it('keeps one blank row at the end', () => {
    const next = () => 99;
    expect(withTrailingBlankRow([row('a')], next).map(r => r.id)).toContain(99);
    const blank = [row('a'), emptyRow(5)];
    expect(withTrailingBlankRow(blank, next)).toBe(blank);
    expect(withTrailingBlankRow([], next)).toEqual([emptyRow(99)]);
  });
});

describe('folder', () => {
  it('adds the trailing delimiter, and fills an empty path with the root', () => {
    expect(normalizeFolder('AppServer', structured(''), '/')).toBe(
      'AppServer/'
    );
    expect(normalizeFolder('', structured(''), '/')).toBe('');
    expect(normalizeFolder('', pathMode(''), '/')).toBe('/');
    expect(normalizeFolder('/a/', pathMode(''), '/')).toBe('/a/');
  });

  it('finds what is wrong with the folder', () => {
    expect(folderErrorOf(structured('AppServer/Cache'), '/')).toBeNull();
    expect(folderErrorOf(structured(''), '/')).toBeNull();
    expect(folderErrorOf(structured('/App'), '/')).toBe(
      NAME_ERRORS.leadingDelimiter
    );
    expect(folderErrorOf(structured('a b'), '/')).toBe(NAME_ERRORS.spaces);
    expect(folderErrorOf(structured('a//b'), '/')).toBe(
      NAME_ERRORS.emptySegment
    );
    expect(folderErrorOf(structured('a*'), '/')).toBe(NAME_ERRORS.characters);
    expect(folderErrorOf(pathMode('dev/'), '/')).toBe(NAME_ERRORS.notRooted);
    expect(folderErrorOf(pathMode(''), '/')).toBeNull();
  });

  it('shows where the keys go', () => {
    expect(placePathOf(structured('AppServer/Cache'), ctx)).toBe(
      '/development/compass/AppServer/Cache/'
    );
    expect(placePathOf(structured('', ['development', 'staging']), ctx)).toBe(
      '/{environment}/compass/'
    );
    expect(placePathOf(pathMode('/x/y'), ctx)).toBe('/x/y/');
  });
});

describe('targets', () => {
  it('creates a key under the folder in every selected environment', () => {
    expect(
      rowTargetsOf(
        'Redis/Host',
        structured('Cache', ['development', 'staging']),
        ctx
      )
    ).toEqual([
      '/development/compass/Cache/Redis/Host',
      '/staging/compass/Cache/Redis/Host'
    ]);
    expect(rowTargetsOf('Host', pathMode('/x/'), ctx)).toEqual(['/x/Host']);
  });
});

describe('checkRows', () => {
  const naming = structured('Cache/', ['development', 'staging']);

  it('ignores blank rows and counts the rest', () => {
    const rows = [row('A'), row('B', ''), emptyRow(1000), row('', 'v')];
    const check = checkRows(rows, naming, ctx, NONE, NONE);
    expect(check).toMatchObject({ filled: 1, noValue: 1, errors: 1 });
    expect(check.rows.get(1000)!.status).toBe('blank');
    expect(check.rows.get(rows[3]!.id)!.error).toEqual({ kind: 'noKey' });
  });

  it('finds key errors, repeated keys and existing names', () => {
    const rows = [
      row('a b'),
      row('/a'),
      row('a/'),
      row('a//b'),
      row('Dup'),
      row('Dup'),
      row('Port')
    ];
    const existing = new Set(['/staging/compass/Cache/Port']);
    const check = checkRows(rows, naming, ctx, existing, NONE);
    const texts = rows.map(r =>
      rowErrorText(check.rows.get(r.id)!.error!, naming, '/')
    );
    expect(texts).toEqual([
      "Keys can't contain spaces.",
      "Keys can't start or end with /.",
      "Keys can't start or end with /.",
      "Key names can't be empty. Remove the extra /.",
      'This key is repeated in the list.',
      'This key is repeated in the list.',
      'Already exists in staging.'
    ]);
    expect(check.errors).toBe(7);
  });

  it('says an existing name exists in one environment', () => {
    const one = structured('', ['development']);
    const rows = [row('Port')];
    const check = checkRows(
      rows,
      one,
      ctx,
      new Set(['/development/compass/Port']),
      NONE
    );
    expect(rowErrorText(check.rows.get(rows[0]!.id)!.error!, one, '/')).toBe(
      'This name already exists.'
    );
  });

  it("doesn't count names an earlier try created as existing", () => {
    const name = '/development/compass/Cache/Port';
    const rows = [row('Port')];
    const check = checkRows(
      rows,
      structured('Cache/'),
      ctx,
      new Set([name]),
      new Set([name])
    );
    expect(check.errors).toBe(0);
  });

  it('lists the names to create row by row', () => {
    const rows = [row('A'), row('B')];
    const check = checkRows(rows, naming, ctx, NONE, NONE);
    expect(readyTargets(rows, check).map(t => t.name)).toEqual([
      '/development/compass/Cache/A',
      '/staging/compass/Cache/A',
      '/development/compass/Cache/B',
      '/staging/compass/Cache/B'
    ]);
  });

  it('has no targets while the folder has an error', () => {
    const rows = [row('A')];
    const check = checkRows(rows, structured('/bad'), ctx, NONE, NONE);
    expect(check.rows.get(rows[0]!.id)!.targets).toEqual([]);
  });
});

describe('footerHintOf', () => {
  const check = (filled: number, errors: number, noValue: number) => ({
    rows: new Map(),
    filled,
    errors,
    noValue
  });

  it('says the first thing that applies', () => {
    expect(footerHintOf(check(0, 0, 0), 1, '⌘↵').text).toBe(
      'Type a key to start.'
    );
    expect(footerHintOf(check(2, 1, 1), 1, '⌘↵')).toEqual({
      text: '1 row to fix',
      danger: true
    });
    expect(footerHintOf(check(2, 0, 1), 1, '⌘↵').text).toBe(
      '1 row still needs a value'
    );
    expect(footerHintOf(check(2, 0, 2), 1, '⌘↵').text).toBe(
      '2 rows still need a value'
    );
    expect(footerHintOf(check(4, 0, 0), 2, '⌘↵').text).toBe(
      '4 keys × 2 environments · ⌘↵ to create'
    );
    expect(footerHintOf(check(4, 0, 0), 1, '⌘↵').text).toBe('⌘↵ to create');
  });
});

describe('other layouts and delimiters', () => {
  const svcFirst: LocationContext = {
    structure: { ...structure, layout: 'svc-first' },
    delimiter: '/'
  };
  const dotted: LocationContext = { structure, delimiter: '.' };

  it('puts the service first in a service-first layout', () => {
    const naming = structured('Cache', ['development', 'staging']);
    expect(rowTargetsOf('Host', naming, svcFirst)).toEqual([
      '/compass/development/Cache/Host',
      '/compass/staging/Cache/Host'
    ]);
    expect(placePathOf(naming, svcFirst)).toBe('/compass/{environment}/Cache/');
  });

  it('uses the configured delimiter', () => {
    const naming = structured('Cache');
    expect(normalizeFolder('Cache', naming, '.')).toBe('Cache.');
    expect(normalizeFolder('', pathMode(''), '.')).toBe('');
    expect(rowTargetsOf('Redis.Host', naming, dotted)).toEqual([
      'development.compass.Cache.Redis.Host'
    ]);
    expect(folderErrorOf(structured('a..b'), '.')).toBe(
      NAME_ERRORS.emptySegment
    );
    const rows = [row('.Host'), row('a b')];
    const check = checkRows(rows, naming, dotted, NONE, NONE);
    expect(
      rows.map(r => rowErrorText(check.rows.get(r.id)!.error!, naming, '.'))
    ).toEqual([
      "Keys can't start or end with ..",
      "Keys can't contain spaces."
    ]);
  });
});

describe('rowFailureText', () => {
  const names = [
    '/development/compass/A',
    '/staging/compass/A',
    '/production/compass/A'
  ];
  const wide: LocationContext = {
    structure: {
      ...structure,
      services: [
        {
          segment: 'compass',
          environments: ['development', 'staging', 'production']
        }
      ]
    },
    delimiter: '/'
  };

  it('says which environments failed, grouped by error', () => {
    const failed = new Map([
      ['/staging/compass/A', 'AccessDenied: Denied'],
      ['/production/compass/A', 'AccessDenied: Denied'],
      ['/development/compass/A', 'ThrottlingException: Slow down']
    ]);
    expect(rowFailureText(names, failed, wide)).toBe(
      'development: ThrottlingException: Slow down · staging, production: AccessDenied: Denied'
    );
  });

  it('gives the error alone for a single name, and null without failures', () => {
    const failed = new Map([['/dev/app/A', 'Denied']]);
    expect(rowFailureText(['/dev/app/A'], failed, ctx)).toBe('Denied');
    expect(rowFailureText(names, new Map(), wide)).toBeNull();
  });
});
