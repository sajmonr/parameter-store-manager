// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_STRUCTURE } from '../../../shared/structure';
import type { Structure } from '../../../shared/structure';
import * as api from '../../test/mockServices';
import { saveSettingsAndApply } from '../../state/settingsChanges';
import { uiActions, useUiStore } from '../../state/ui';
import type { Location } from '../../utils/location';
import type { Naming } from '../../utils/naming';
import { renderWithProviders } from '../../test/render';
import { createTestState, makeParameter } from '../../test/testState';
import BulkCreateModal from './BulkCreateModal';

vi.mock('../../services', () => import('../../test/mockServices'));

const structure: Structure = {
  ...DEFAULT_STRUCTURE,
  enabled: true,
  services: [
    { segment: 'compass', environments: ['development', 'staging'] },
    { segment: 'billing', environments: ['production'] }
  ]
};

const parameters = [
  makeParameter('/development/compass/AppServer/Port'),
  makeParameter('/staging/compass/AppServer/Port'),
  makeParameter('/dev/app/Existing')
];

const atService: Location = {
  view: 'services',
  service: 'compass',
  env: 'development',
  folder: 'AppServer/'
};

const setup = ({
  location = atService,
  grouped = true,
  start = null
}: {
  location?: Location;
  grouped?: boolean;
  start?: Naming | null;
} = {}) => {
  const queryClient = createTestState({
    parameters,
    settings: { structure: { ...structure, enabled: grouped } }
  });
  uiActions.setLocation(location);
  uiActions.openBulkCreate(start);
  return {
    ...renderWithProviders(<BulkCreateModal />, { queryClient }),
    queryClient
  };
};

// The test's region, which a saved settings change keeps.
const sameSource = { ssmRegion: 'us-east-1', kmsRegion: 'us-east-1' };

const dialog = () => screen.getByRole('dialog');
const folderField = () => screen.getByRole('textbox', { name: 'Folder' });
const keyField = (n: number) => screen.getByLabelText(`Key ${n}`);
const valueField = (n: number) => screen.getByLabelText(`Value ${n}`);
const keyFields = () => screen.queryAllByLabelText(/^Key \d+$/);
const createButton = () =>
  within(dialog()).getByRole('button', { name: /^(loading )?(Create|Retry)/ });
const footer = () => document.querySelector('.ant-modal-footer')!;

beforeEach(() => {
  vi.clearAllMocks();
  api.parametersService.put.mockResolvedValue({ version: 1 });
});

describe('Create multiple', () => {
  it('opens at the location with three empty rows', () => {
    setup();
    expect(screen.getByText('Create multiple parameters')).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Service' })
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'development' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'staging' })).not.toBeChecked();
    expect(folderField()).toHaveValue('AppServer/');
    expect(dialog()).toHaveTextContent(
      'Keys are created under /development/compass/AppServer/'
    );
    expect(keyFields()).toHaveLength(3);
    expect(footer()).toHaveTextContent('Type a key to start.');
    expect(createButton()).toHaveTextContent('Create parameters');
    expect(createButton()).toBeDisabled();
  });

  it('adds a row when the last one is typed in, and keeps one row', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(keyField(3), 'A');
    expect(keyFields()).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: /Add row/ }));
    expect(keyFields()).toHaveLength(5);

    for (let n = 5; n > 1; n -= 1) {
      await user.click(screen.getByRole('button', { name: `Remove row ${n}` }));
    }
    expect(keyFields()).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Remove row 1' }));
    expect(keyFields()).toHaveLength(1);
    expect(keyField(1)).toHaveValue('');
  });

  it('creates every row in every selected environment', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('Select all'));
    await user.clear(folderField());
    await user.type(folderField(), 'Cache');
    await user.type(keyField(1), 'Redis/Host');
    await user.type(valueField(1), 'localhost');
    await user.type(keyField(2), 'Password');
    await user.type(valueField(2), 'secret');
    await user.click(screen.getByRole('button', { name: 'SecureString 2' }));

    expect(folderField()).toHaveValue('Cache/');
    expect(dialog()).toHaveTextContent(
      'Keys are created under /{environment}/compass/Cache/'
    );
    expect(
      screen.getByRole('combobox', { name: 'KMS key' })
    ).toBeInTheDocument();
    expect(footer()).toHaveTextContent('2 keys × 2 environments');
    expect(createButton()).toHaveTextContent('Create 4 parameters');

    await user.click(createButton());
    await waitFor(() =>
      expect(useUiStore.getState().selectedName).toBe(
        '/development/compass/Cache/Redis/Host'
      )
    );
    const calls = api.parametersService.put.mock.calls.map(([request]) => [
      request.name,
      request.type,
      request.value,
      request.overwrite
    ]);
    expect(calls).toEqual([
      ['/development/compass/Cache/Redis/Host', 'String', 'localhost', false],
      ['/staging/compass/Cache/Redis/Host', 'String', 'localhost', false],
      ['/development/compass/Cache/Password', 'SecureString', 'secret', false],
      ['/staging/compass/Cache/Password', 'SecureString', 'secret', false]
    ]);
    expect(api.parametersService.put).toHaveBeenCalledWith(
      expect.objectContaining({ kmsKey: 'alias/aws/ssm', description: '' })
    );
    expect(await screen.findByText('Created 4 parameters')).toBeInTheDocument();
    expect(
      screen.getByText('under /{environment}/compass/Cache/')
    ).toBeInTheDocument();
    expect(useUiStore.getState().bulkRequest).toBe(null);
  });

  it('masks a SecureString value unless it has the focus', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(valueField(1), 'secret');
    expect(valueField(1)).toHaveAttribute('type', 'text');
    const lock = screen.getByRole('button', { name: 'SecureString 1' });
    expect(lock).toHaveAttribute('aria-pressed', 'false');
    await user.click(lock);
    expect(lock).toHaveAttribute('aria-pressed', 'true');
    expect(valueField(1)).toHaveAttribute('type', 'password');
    await user.click(valueField(1));
    expect(valueField(1)).toHaveAttribute('type', 'text');
  });

  it('marks the rows to fix and counts them', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('Select all'));
    await user.type(keyField(1), 'Dup');
    await user.type(valueField(1), 'v');
    await user.type(keyField(2), 'Dup');
    await user.type(valueField(2), 'v');
    await user.type(keyField(3), 'Port');
    await user.type(valueField(3), 'v');
    await user.type(valueField(4), 'no key');

    expect(
      screen.getAllByText('This key is repeated in the list.')
    ).toHaveLength(2);
    expect(
      screen.getByText('Already exists in development, staging.')
    ).toBeInTheDocument();
    expect(screen.getByText('Add a key.')).toBeInTheDocument();
    expect(footer()).toHaveTextContent('4 rows to fix');
    expect(createButton()).toBeDisabled();
  });

  it('counts the rows that still need a value', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(keyField(1), 'A');
    await user.type(keyField(2), 'B');
    expect(footer()).toHaveTextContent('2 rows still need a value');
    expect(createButton()).toBeDisabled();
  });

  it('checks the folder', async () => {
    const user = userEvent.setup();
    setup();
    await user.clear(folderField());
    await user.type(folderField(), '/App');
    expect(
      screen.getByText(
        'The folder starts after the service. Remove the leading /.'
      )
    ).toBeInTheDocument();
    expect(dialog()).not.toHaveTextContent('Keys are created under');

    await user.click(screen.getByRole('checkbox', { name: 'development' }));
    expect(
      screen.getByText('Pick at least one environment.')
    ).toBeInTheDocument();
  });

  it('switches to a custom path, keeping the folder', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('Use a custom path'));
    expect(folderField()).toHaveValue('/development/compass/AppServer/');
    expect(screen.queryByRole('combobox', { name: 'Service' })).toBeNull();

    await user.clear(folderField());
    await user.type(folderField(), 'dev/');
    expect(screen.getByText('Paths start with /.')).toBeInTheDocument();

    await user.clear(folderField());
    await user.type(folderField(), '/elsewhere/');
    await user.click(screen.getByText('Use service and environment'));
    expect(folderField()).toHaveValue('');
  });

  it('works in path mode with grouping off, without the switch link', async () => {
    const user = userEvent.setup();
    setup({ grouped: false, location: { view: 'paths', scope: '/dev/app/' } });
    expect(folderField()).toHaveValue('/dev/app/');
    expect(screen.queryByText('Use service and environment')).toBeNull();

    await user.type(keyField(1), 'Existing');
    await user.type(valueField(1), 'v');
    expect(screen.getByText('This name already exists.')).toBeInTheDocument();

    await user.clear(keyField(1));
    await user.type(keyField(1), 'New');
    fireEvent.keyDown(valueField(1), { key: 'Enter', ctrlKey: true });
    await waitFor(() =>
      expect(api.parametersService.put).toHaveBeenCalledWith(
        expect.objectContaining({ name: '/dev/app/New' })
      )
    );
  });

  it('starts at a given place', () => {
    setup({
      start: {
        mode: 'structured',
        service: 'billing',
        envs: ['production'],
        key: 'Jobs/',
        path: ''
      }
    });
    expect(screen.getByTitle('billing')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'production' })).toBeChecked();
    expect(folderField()).toHaveValue('Jobs/');
  });

  it('keeps the dialog open when some fail, and retries them as sent', async () => {
    const user = userEvent.setup();
    api.parametersService.put.mockImplementation(async ({ name }) => {
      if (name === '/staging/compass/AppServer/A') {
        throw Object.assign(new Error('Denied'), { code: 'AccessDenied' });
      }
      return { version: 1 };
    });
    setup();
    await user.click(screen.getByText('Select all'));
    await user.type(keyField(1), 'A');
    await user.type(valueField(1), 'v1');
    await user.click(screen.getByRole('button', { name: 'SecureString 1' }));
    await user.click(createButton());

    expect(
      await screen.findByText('Created 1 of 2. 1 failed.')
    ).toBeInTheDocument();
    // Only staging failed, and the row says so.
    expect(
      screen.getByText('staging: AccessDenied: Denied')
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(createButton()).not.toHaveClass('ant-btn-loading')
    );
    expect(createButton()).toHaveTextContent('Retry failed');
    expect(footer()).toHaveTextContent('Retry to create the rest, or cancel.');
    // Nothing can change what the retry sends.
    expect(valueField(1)).toBeDisabled();
    expect(keyField(1)).toBeDisabled();
    expect(folderField()).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'SecureString 1' })
    ).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'staging' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Add row/ })).toBeDisabled();

    api.parametersService.put.mockClear();
    api.parametersService.put.mockResolvedValue({ version: 1 });
    await user.click(createButton());
    await waitFor(() => expect(useUiStore.getState().bulkRequest).toBe(null));
    expect(api.parametersService.put.mock.calls.map(([r]) => r)).toEqual([
      expect.objectContaining({
        name: '/staging/compass/AppServer/A',
        type: 'SecureString',
        value: 'v1'
      })
    ]);
    expect(await screen.findByText('Created 2 parameters')).toBeInTheDocument();
  });

  it('keeps a single failed create in the dialog', async () => {
    const user = userEvent.setup();
    api.parametersService.put.mockRejectedValue(
      Object.assign(new Error('Exists'), { code: 'ParameterAlreadyExists' })
    );
    setup();
    await user.type(keyField(1), 'A');
    await user.type(valueField(1), 'v');
    await user.click(createButton());

    expect(
      await screen.findByText('Created 0 of 1. 1 failed.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('ParameterAlreadyExists: Exists')
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(createButton()).not.toHaveClass('ant-btn-loading')
    );
    expect(createButton()).toHaveTextContent('Retry failed');
    expect(screen.queryByText('Parameter was not created')).toBeNull();
  });

  it('creates with Cmd/Ctrl+Enter from the footer', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(keyField(1), 'A');
    await user.type(valueField(1), 'v');
    const cancel = within(dialog()).getByRole('button', { name: 'Cancel' });
    cancel.focus();
    fireEvent.keyDown(cancel, { key: 'Enter', metaKey: true });
    await waitFor(() =>
      expect(api.parametersService.put).toHaveBeenCalledWith(
        expect.objectContaining({ name: '/development/compass/AppServer/A' })
      )
    );
  });

  it('closes when the profile, region or delimiter changes', async () => {
    setup();
    await act(() => saveSettingsAndApply({ ssmRegion: 'eu-west-1' }));
    expect(useUiStore.getState().bulkRequest).toBe(null);
  });

  it('closes on Esc', async () => {
    const user = userEvent.setup();
    setup();
    await user.keyboard('{Escape}');
    expect(useUiStore.getState().bulkRequest).toBe(null);
  });

  it('adds a row when the last row gets a value', async () => {
    const user = userEvent.setup();
    setup();
    await user.type(valueField(3), 'v');
    expect(keyFields()).toHaveLength(4);
  });

  it('says what is wrong with a key or the folder', async () => {
    const user = userEvent.setup();
    setup();
    // A message that changes fades out while the next one comes in.
    const errorsIn = (element: Element) =>
      [...element.querySelectorAll('.ant-form-item-explain-error')].map(
        error => error.textContent
      );
    const expectKey = async (key: string, message: string) => {
      await user.clear(keyField(1));
      await user.type(keyField(1), key);
      await waitFor(() =>
        expect(errorsIn(keyField(1).closest('li')!)).toEqual([message])
      );
    };
    await expectKey('a b', "Keys can't contain spaces.");
    await expectKey('a*', 'Use letters, digits, _ . - and / only.');
    await expectKey('a/', "Keys can't start or end with /.");
    await expectKey('a//b', "Key names can't be empty. Remove the extra /.");

    await user.clear(keyField(1));
    const folderItem = folderField().closest('.ant-form-item')!;
    const expectFolder = async (folder: string, message: string) => {
      await user.clear(folderField());
      await user.type(folderField(), folder);
      await waitFor(() => expect(errorsIn(folderItem)).toEqual([message]));
    };
    await expectFolder('a b', "Folders can't contain spaces.");
    await expectFolder('a*', 'Use letters, digits, _ . - and / only.');
    await expectFolder(
      'a//',
      "Folder names can't be empty. Remove the extra /."
    );
  });

  it('locks the form while the first create is running', async () => {
    const user = userEvent.setup();
    let resolve!: (value: { version: number }) => void;
    api.parametersService.put.mockReturnValue(
      new Promise(done => {
        resolve = done;
      })
    );
    setup();
    await user.type(keyField(1), 'A');
    await user.type(valueField(1), 'v');
    await user.click(createButton());

    await waitFor(() => expect(keyField(1)).toBeDisabled());
    expect(valueField(1)).toBeDisabled();
    expect(folderField()).toBeDisabled();
    expect(
      within(dialog()).getByRole('button', { name: 'Cancel' })
    ).toBeDisabled();

    act(() => resolve({ version: 1 }));
    await waitFor(() => expect(useUiStore.getState().bulkRequest).toBe(null));
  });

  it('keeps the retry when a refresh brings in a name that failed', async () => {
    const user = userEvent.setup();
    api.parametersService.put.mockImplementation(async ({ name }) => {
      if (name.endsWith('/B')) {
        throw Object.assign(new Error('Denied'), { code: 'AccessDenied' });
      }
      return { version: 1 };
    });
    const { queryClient } = setup();
    await user.type(keyField(1), 'A');
    await user.type(valueField(1), 'v');
    await user.type(keyField(2), 'B');
    await user.type(valueField(2), 'v');
    await user.click(createButton());
    expect(
      await screen.findByText('Created 1 of 2. 1 failed.')
    ).toBeInTheDocument();

    api.serveParameters([
      ...parameters,
      makeParameter('/development/compass/AppServer/A'),
      makeParameter('/development/compass/AppServer/B')
    ]);
    await act(() => queryClient.refetchQueries());

    expect(screen.getByText('Created 1 of 2. 1 failed.')).toBeInTheDocument();
    expect(screen.queryByText('This name already exists.')).toBeNull();
    await waitFor(() =>
      expect(createButton()).not.toHaveClass('ant-btn-loading')
    );
    expect(createButton()).toHaveTextContent('Retry failed');
    expect(createButton()).toBeEnabled();
  });

  it('switches to path mode when grouping is turned off meanwhile', async () => {
    setup();
    await act(() =>
      saveSettingsAndApply({
        ...sameSource,
        structure: { ...structure, enabled: false }
      })
    );
    expect(screen.queryByRole('combobox', { name: 'Service' })).toBeNull();
    expect(screen.queryByText('Use service and environment')).toBeNull();
    expect(folderField()).toHaveValue('/development/compass/AppServer/');
  });

  it('drops an environment that was removed meanwhile', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByText('Select all'));
    await user.type(keyField(1), 'A');
    await user.type(valueField(1), 'v');
    expect(footer()).toHaveTextContent('1 key × 2 environments');

    await act(() =>
      saveSettingsAndApply({
        ...sameSource,
        structure: {
          ...structure,
          services: [
            { segment: 'compass', environments: ['development'] },
            structure.services[1]!
          ]
        }
      })
    );
    expect(screen.queryByRole('checkbox', { name: 'staging' })).toBeNull();
    expect(createButton()).toHaveTextContent('Create 1 parameter');
  });

  it('asks for a KMS key once a row is a SecureString, and uses it for all', async () => {
    const user = userEvent.setup();
    api.kmsService.listAliases.mockResolvedValue([{ AliasName: 'alias/team' }]);
    setup();
    await user.type(keyField(1), 'A');
    await user.type(valueField(1), 'a');
    await user.type(keyField(2), 'B');
    await user.type(valueField(2), 'b');
    await user.type(keyField(3), 'C');
    await user.type(valueField(3), 'c');
    expect(screen.queryByRole('combobox', { name: 'KMS key' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'SecureString 1' }));
    await user.click(screen.getByRole('button', { name: 'SecureString 3' }));
    const kms = screen.getByRole('combobox', { name: 'KMS key' });
    await user.click(kms);
    await user.click(
      (await screen.findAllByText('alias/team')).find(el =>
        el.closest('.ant-select-item-option')
      )!
    );
    await user.click(createButton());

    await waitFor(() =>
      expect(api.parametersService.put).toHaveBeenCalledTimes(3)
    );
    const sent = api.parametersService.put.mock.calls.map(([request]) => [
      request.name.split('/').pop(),
      request.type,
      request.kmsKey
    ]);
    expect(sent).toEqual([
      ['A', 'SecureString', 'alias/team'],
      ['B', 'String', 'alias/team'],
      ['C', 'SecureString', 'alias/team']
    ]);
  });
});
