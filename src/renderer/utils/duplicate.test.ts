import { describe, expect, it } from 'vitest';
import { DEFAULT_STRUCTURE } from '../../shared/structure';
import type { Structure } from '../../shared/structure';
import { makeParameter } from '../test/testState';
import {
  canDuplicate,
  copyRequestOf,
  defaultDestination,
  destinationErrorOf,
  destinationPathOf,
  duplicateBlockOf,
  duplicateSourceOf,
  hintOf,
  inEveryEnvironment,
  planOf,
  sharedFolder,
  subtitleOf,
  summaryOf,
  titleOf,
  warningsOf
} from './duplicate';
import type {
  Destination,
  DuplicateOrigin,
  DuplicateSource
} from './duplicate';
import type { Location, LocationContext } from './location';
import type { ParameterEntry } from './parameterList';

const structure: Structure = {
  ...DEFAULT_STRUCTURE,
  enabled: true,
  environments: [
    { segment: 'development', color: 'green' },
    { segment: 'staging', color: 'gold' },
    { segment: 'production', color: 'red' }
  ],
  services: [
    {
      segment: 'compass',
      environments: ['development', 'staging', 'production']
    },
    { segment: 'assessment', environments: ['development', 'staging'] }
  ]
};
const ctx: LocationContext = { structure, delimiter: '/' };

const appServer: Location = {
  view: 'services',
  service: 'compass',
  env: 'development',
  folder: 'AppServer/'
};
const dashboard: Location = { ...appServer, folder: 'AppServer/Dashboard/' };
const node = (location: Location, label = ''): DuplicateOrigin => ({
  location,
  node: true,
  filtered: false,
  label
});
const rows = (location: Location): DuplicateOrigin => ({
  location,
  node: false,
  filtered: false,
  label: ''
});

const dashboardNames = [
  '/development/compass/AppServer/Dashboard/Enabled',
  '/staging/compass/AppServer/Dashboard/Enabled',
  '/production/compass/AppServer/Dashboard/Enabled',
  '/development/compass/AppServer/Dashboard/Title',
  '/staging/compass/AppServer/Dashboard/Title'
];
const listOf = (entries: ParameterEntry[]) =>
  new Map(entries.map(entry => [entry.Name, entry]));
const loaded = listOf(dashboardNames.map(name => makeParameter(name)));

const plan = (
  source: DuplicateSource,
  destination: Destination,
  byName: ReadonlyMap<string, ParameterEntry> = loaded,
  loading = false
) =>
  planOf({
    source,
    destination,
    valid: !destinationErrorOf(destination, source, ctx),
    byName,
    loading,
    ctx
  });

const statuses = (p: ReturnType<typeof plan>) =>
  p.rows.map(row => [
    row.folder + row.rest,
    ...p.columns.map(env => {
      const { status } = row.cells.get(env)!;
      return status.kind === 'skip' ? `skip:${status.reason}` : status.kind;
    })
  ]);

describe('sharedFolder', () => {
  it('is the deepest folder every name is in', () => {
    expect(sharedFolder(['a/b/c', 'a/b/d/e'], '/')).toBe('a/b/');
    expect(sharedFolder(['/x/a/b', '/x/c'], '/')).toBe('/x/');
    expect(sharedFolder(['a', 'b/c'], '/')).toBe('');
  });
});

describe('duplicateBlockOf', () => {
  const env: Location = {
    view: 'environments',
    env: 'development',
    service: null,
    folder: ''
  };

  it('keeps a grouped view to one service', () => {
    const names = ['/development/compass/A', '/development/assessment/A'];
    expect(duplicateBlockOf(names, env, ctx)).toBe(
      'Duplicate works within one service at a time.'
    );
    expect(
      duplicateBlockOf(['/development/compass/A', '/other/A'], appServer, ctx)
    ).toBe('Duplicate parameters in a service and other paths separately.');
    expect(duplicateBlockOf(['/development/compass/A'], env, ctx)).toBeNull();
  });

  it('lets any names go together in the Paths view', () => {
    const names = ['/development/compass/A', '/other/A'];
    expect(duplicateBlockOf(names, { view: 'paths', scope: '' }, ctx)).toBe(
      null
    );
    expect(duplicateBlockOf([], appServer, ctx)).toBe('Nothing to duplicate.');
  });
});

describe('inEveryEnvironment', () => {
  it('adds the key in the other environments that have it', () => {
    expect(
      inEveryEnvironment(
        ['/development/compass/AppServer/Dashboard/Title', '/other/A'],
        loaded,
        ctx
      )
    ).toEqual([
      '/development/compass/AppServer/Dashboard/Title',
      '/staging/compass/AppServer/Dashboard/Title',
      '/other/A'
    ]);
  });
});

describe('duplicateSourceOf', () => {
  it('reads a Services folder as keys in environments under its folder', () => {
    const source = duplicateSourceOf(dashboardNames, node(dashboard), ctx);
    expect(source).toMatchObject({
      mode: 'structured',
      service: 'compass',
      envs: ['development', 'staging', 'production'],
      keys: ['AppServer/Dashboard/Enabled', 'AppServer/Dashboard/Title'],
      single: false,
      base: 'AppServer/Dashboard/'
    });
    expect(defaultDestination(source, '/')).toBe('AppServer/DashboardCopy/');
  });

  it('uses the deepest shared folder for rows, and the key for one', () => {
    const several = duplicateSourceOf(
      [
        '/development/compass/AppServer/Dashboard/Title',
        '/development/compass/AppServer/Workers/Max'
      ],
      rows(appServer),
      ctx
    );
    expect(several.base).toBe('AppServer/');
    const one = duplicateSourceOf(
      dashboardNames.filter(n => n.endsWith('Title')),
      rows(appServer),
      ctx
    );
    expect(one).toMatchObject({
      single: true,
      base: 'AppServer/Dashboard/Title',
      envs: ['development', 'staging']
    });
    expect(defaultDestination(one, '/')).toBe('AppServer/Dashboard/TitleCopy');
  });

  it('copies a whole service under a Copy folder', () => {
    const whole = duplicateSourceOf(
      dashboardNames,
      node({ ...appServer, folder: '' }),
      ctx
    );
    expect(whole.base).toBe('');
    expect(defaultDestination(whole, '/')).toBe('Copy/');
  });

  it('copies path to path in the Paths view', () => {
    const source = duplicateSourceOf(
      dashboardNames.slice(0, 2),
      node({ view: 'paths', scope: '' }),
      ctx
    );
    expect(source).toMatchObject({
      mode: 'path',
      service: '',
      envs: [],
      single: false,
      base: '/'
    });
    expect(defaultDestination(source, '/')).toBe('/Copy/');
    const rowsIn = duplicateSourceOf(
      ['/other/a/X', '/other/a/b/Y'],
      rows({ view: 'paths', scope: '' }),
      ctx
    );
    expect(rowsIn.base).toBe('/other/a/');
    expect(defaultDestination(rowsIn, '/')).toBe('/other/aCopy/');
  });
});

describe('destinationErrorOf', () => {
  const folderSource = duplicateSourceOf(dashboardNames, node(dashboard), ctx);
  const keySource = duplicateSourceOf(
    [dashboardNames[0]!],
    rows(appServer),
    ctx
  );
  const pathSource = duplicateSourceOf(
    ['/other/a/X', '/other/a/Y'],
    rows({ view: 'paths', scope: '' }),
    ctx
  );
  const error = (text: string, source = folderSource, service = 'compass') =>
    destinationErrorOf({ service, text }, source, ctx)?.text ?? null;

  it('says what is wrong with the key or folder', () => {
    expect(error('/x/')).toBe(
      'Leave out the leading /. The key goes under the service.'
    );
    expect(error('', keySource)).toBe('Enter a key.');
    expect(error('a b/')).toBe("Keys can't contain spaces.");
    expect(error('a*/')).toBe('Use letters, digits, _ . - and / only.');
    expect(error('a//')).toBe('Remove the empty folder (//).');
    expect(error('a/', keySource)).toBe('Add a name after the last /.');
    expect(error('')).toBeNull();
    expect(error('NewFolder')).toBeNull();
  });

  it('asks for another place than the source, muted', () => {
    expect(
      destinationErrorOf(
        { service: 'compass', text: 'AppServer/Dashboard' },
        folderSource,
        ctx
      )
    ).toEqual({
      text: 'Choose a different service or folder.',
      muted: true
    });
    expect(error('AppServer/Dashboard/Enabled', keySource)).toBe(
      'Choose a different service or key.'
    );
    expect(error('AppServer/Dashboard/', folderSource, 'assessment')).toBe(
      null
    );
  });

  it('checks full paths in path mode', () => {
    expect(error('other/', pathSource, '')).toBe('Start the path with /.');
    expect(error('/a b/', pathSource, '')).toBe("Paths can't contain spaces.");
    expect(error('/other/a/', pathSource, '')).toBe(
      'Choose a different folder.'
    );
    expect(error('/other/b', pathSource, '')).toBeNull();
  });
});

describe('planOf', () => {
  const source = duplicateSourceOf(dashboardNames, node(dashboard), ctx);

  it('marks each key New in the environments it is in', () => {
    const p = plan(source, { service: 'compass', text: 'AppServer/Copy/' });
    expect(statuses(p)).toEqual([
      ['AppServer/Copy/Enabled', 'new', 'new', 'new'],
      ['AppServer/Copy/Title', 'new', 'new', 'none']
    ]);
    expect(p.copies.map(c => c.target)).toContain(
      '/production/compass/AppServer/Copy/Enabled'
    );
    expect(summaryOf(p, 'structured')).toBe('5 parameters in 3 environments');
    expect(canDuplicate(p, true)).toBe(true);
  });

  it('skips an environment the target service lacks', () => {
    const p = plan(source, { service: 'assessment', text: 'Dashboard/' });
    expect(p.missing).toEqual(['production']);
    expect(statuses(p)[0]).toEqual([
      'Dashboard/Enabled',
      'new',
      'new',
      'skip:environment'
    ]);
    expect(warningsOf(p, 'assessment')).toEqual([
      "assessment has no production environment. 1 parameter won't be copied."
    ]);
    expect(summaryOf(p, 'structured')).toBe('4 parameters in 2 environments');
  });

  it('marks existing targets, and a type change', () => {
    const byName = listOf([
      ...loaded.values(),
      makeParameter('/development/compass/AppServer/Copy/Enabled', {
        Type: 'SecureString'
      }),
      makeParameter('/staging/compass/AppServer/Copy/Enabled')
    ]);
    const p = plan(
      source,
      { service: 'compass', text: 'AppServer/Copy/' },
      byName
    );
    const enabled = p.rows[0]!.cells;
    expect(enabled.get('development')!.status).toEqual({
      kind: 'overwrite',
      typeChange: { from: 'SecureString', to: 'String' }
    });
    expect(enabled.get('staging')!.status).toEqual({
      kind: 'overwrite',
      typeChange: null
    });
    expect(warningsOf(p, 'compass')).toEqual([
      '2 parameters already exist and will be overwritten.'
    ]);
  });

  it('skips StringList and unreadable sources, and waits for values', () => {
    const byName = listOf([
      makeParameter(dashboardNames[0]!, { Type: 'StringList' }),
      makeParameter(dashboardNames[1]!, { Value: undefined }),
      ...dashboardNames.slice(2).map(name => makeParameter(name))
    ]);
    const destination = { service: 'compass', text: 'AppServer/Copy/' };
    const done = plan(source, destination, byName);
    expect(statuses(done)[0]).toEqual([
      'AppServer/Copy/Enabled',
      'skip:stringList',
      'skip:unreadable',
      'new'
    ]);
    expect(warningsOf(done, 'compass')).toEqual([
      "1 StringList parameter won't be copied. StringList is not supported yet.",
      "1 parameter won't be copied. Its value can't be read."
    ]);
    const running = plan(source, destination, byName, true);
    expect(statuses(running)[0]![2]).toBe('loading');
    expect(canDuplicate(running, true)).toBe(false);
  });

  it('waits for a valid destination', () => {
    const p = plan(source, { service: 'compass', text: 'a b/' });
    expect(statuses(p)[0]).toEqual(['', 'pending', 'pending', 'pending']);
    expect(p.copies).toEqual([]);
    expect(summaryOf(p, 'structured')).toBe('Nothing can be copied.');
  });

  it('has one column in path mode', () => {
    const paths = duplicateSourceOf(
      ['/other/a/X', '/other/a/Y'],
      rows({ view: 'paths', scope: '' }),
      ctx
    );
    const byName = listOf([
      makeParameter('/other/a/X'),
      makeParameter('/other/a/Y'),
      makeParameter('/other/b/Y')
    ]);
    const p = plan(paths, { service: '', text: '/other/b' }, byName);
    expect(statuses(p)).toEqual([
      ['/other/b/X', 'new'],
      ['/other/b/Y', 'overwrite']
    ]);
    expect(summaryOf(p, 'path')).toBe('2 parameters');
  });
});

describe('the words', () => {
  const folder = duplicateSourceOf(dashboardNames, node(dashboard), ctx);
  const key = duplicateSourceOf([dashboardNames[0]!], rows(appServer), ctx);

  it('titles the dialog by what it copies', () => {
    expect(titleOf(folder, node(dashboard))).toBe('Duplicate 2 keys');
    expect(titleOf(key, rows(appServer))).toBe('Duplicate parameter');
    expect(
      titleOf(folder, {
        ...node(dashboard, 'AppServer/Dashboard/'),
        filtered: true
      })
    ).toBe('Duplicate the matches in AppServer/Dashboard/');
  });

  it('says where the copies go', () => {
    expect(subtitleOf(folder)).toBe(
      'Copies the keys under a new folder in 3 environments. The originals stay.'
    );
    expect(subtitleOf(key)).toBe(
      'Copies the parameter to a new name in development. The original stays.'
    );
    expect(hintOf(folder)).toBe(
      'Each copy stays in its own environment and keeps its value, type and description.'
    );
    expect(hintOf(key)).toBe(
      'The copy stays in development and keeps its value, type and description.'
    );
    expect(
      destinationPathOf(
        folder,
        { service: 'compass', text: 'AppServer/Copy' },
        ['development', 'staging'],
        ctx
      )
    ).toBe('/{environment}/compass/AppServer/Copy/');
  });

  it('copies the value, type, KMS key and description', () => {
    expect(
      copyRequestOf({
        source: makeParameter('/a', {
          Type: 'SecureString',
          Value: 's',
          KeyId: 'alias/team',
          Description: 'd'
        }),
        target: '/b'
      })
    ).toEqual({
      name: '/b',
      value: 's',
      type: 'SecureString',
      kmsKey: 'alias/team',
      description: 'd',
      overwrite: true
    });
  });
});
