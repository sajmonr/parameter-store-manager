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
import type { ParameterEntry } from '../../state/parameters';
import type { Location } from '../../utils/location';
import { renderWithProviders } from '../../test/render';
import { createTestState, makeParameter } from '../../test/testState';
import DuplicateModal from './DuplicateModal';

vi.mock('../../services', () => import('../../test/mockServices'));

const structure: Structure = {
  ...DEFAULT_STRUCTURE,
  enabled: true,
  environments: [
    { segment: 'development', color: '#52c41a' },
    { segment: 'staging', color: '#faad14' },
    { segment: 'production', color: '#f5222d' }
  ],
  services: [
    {
      segment: 'compass',
      environments: ['development', 'staging', 'production']
    },
    { segment: 'assessment', environments: ['development', 'staging'] }
  ]
};

const dashboard = [
  makeParameter('/development/compass/AppServer/Dashboard/Enabled'),
  makeParameter('/staging/compass/AppServer/Dashboard/Enabled'),
  makeParameter('/production/compass/AppServer/Dashboard/Enabled'),
  makeParameter('/development/compass/AppServer/Dashboard/Password', {
    Type: 'SecureString',
    KeyId: 'alias/team',
    Description: 'Basic auth'
  })
];
const atDashboard: Location = {
  view: 'services',
  service: 'compass',
  env: 'development',
  folder: 'AppServer/Dashboard/'
};

const setup = ({
  parameters = dashboard,
  names = dashboard.map(p => p.Name),
  location = atDashboard,
  node = true,
  filtered = false
}: {
  parameters?: ParameterEntry[];
  names?: string[];
  location?: Location;
  node?: boolean;
  filtered?: boolean;
} = {}) => {
  const queryClient = createTestState({ parameters, settings: { structure } });
  uiActions.setLocation(location);
  uiActions.setChecked('context', names);
  uiActions.openDuplicate(names, {
    location,
    node,
    filtered,
    label: 'AppServer/Dashboard/'
  });
  return {
    ...renderWithProviders(<DuplicateModal />, { queryClient }),
    queryClient
  };
};

// Text as read: names have zero-width break points.
const text = (element: Element) =>
  (element.textContent ?? '').replace(/\u200b/g, '').trim();
const dialog = () => screen.getByRole('dialog');
const field = (name: RegExp | string) =>
  within(dialog()).getByRole('combobox', { name });
const duplicateButton = () =>
  within(dialog()).getByRole('button', {
    name: /^(loading )?(Duplicate|Retry)/
  });
const footer = () => document.querySelector('.ant-modal-footer')!;
// Each preview row's key and cells, as text.
const previewRows = () =>
  within(dialog())
    .getAllByRole('row')
    .slice(1)
    .map(row =>
      within(row)
        .getAllByRole('cell')
        .map(cell => text(cell))
    );

beforeEach(() => {
  vi.clearAllMocks();
  api.parametersService.put.mockResolvedValue({ version: 1 });
});

describe('Duplicate', () => {
  it('copies a folder under a new folder in every environment', async () => {
    const user = userEvent.setup();
    setup();
    expect(dialog()).toHaveTextContent('Duplicate 2 keys');
    expect(dialog()).toHaveTextContent(
      'Copies the keys under a new folder in 3 environments. The originals stay.'
    );
    const from = within(dialog()).getByLabelText('From');
    expect(text(from)).toBe(
      'compassAppServer/Dashboard/developmentstagingproduction'
    );
    expect(field('Service').closest('.ant-select')).toHaveTextContent(
      'compass'
    );
    expect(field('Folder')).toHaveValue('AppServer/DashboardCopy/');
    expect(dialog()).toHaveTextContent('/{environment}/compass/');
    expect(previewRows()).toEqual([
      ['AppServer/DashboardCopy/Enabled', 'New', 'New', 'New'],
      ['AppServer/DashboardCopy/Password', 'New', '—', '—']
    ]);
    expect(footer()).toHaveTextContent('4 parameters in 3 environments');

    await user.click(duplicateButton());
    await waitFor(() =>
      expect(useUiStore.getState().duplicateRequest).toBe(null)
    );
    expect(api.parametersService.put).toHaveBeenCalledTimes(4);
    expect(api.parametersService.put).toHaveBeenCalledWith({
      name: '/development/compass/AppServer/DashboardCopy/Password',
      value: 'value of /development/compass/AppServer/Dashboard/Password',
      type: 'SecureString',
      kmsKey: 'alias/team',
      description: 'Basic auth',
      overwrite: true
    });
    expect(
      await screen.findByText('Duplicated 4 parameters')
    ).toBeInTheDocument();
    expect(
      screen.getByText('to /{environment}/compass/AppServer/DashboardCopy/')
    ).toBeInTheDocument();
    // The selection is cleared and the copy on screen opens.
    expect(useUiStore.getState().checked.names.size).toBe(0);
    expect(useUiStore.getState().selectedName).toBe(
      '/development/compass/AppServer/DashboardCopy/Enabled'
    );
  });

  it('says what is wrong with the folder', async () => {
    const user = userEvent.setup();
    setup();
    const expectHelp = async (text: string, help: string) => {
      await user.clear(field('Folder'));
      if (text) await user.type(field('Folder'), text);
      await waitFor(() =>
        expect(field('Folder').closest('.ant-form-item')).toHaveTextContent(
          help
        )
      );
    };
    await expectHelp(
      '/x',
      'Leave out the leading /. The key goes under the service.'
    );
    await expectHelp('a b', "Keys can't contain spaces.");
    await expectHelp('a*', 'Use letters, digits, _ . - and / only.');
    await expectHelp('a//', 'Remove the empty folder (//).');
    expect(previewRows()[0]).toEqual(['', '…', '…', '…']);
    expect(duplicateButton()).toBeDisabled();

    // The source itself: guidance, not an error.
    await expectHelp(
      'AppServer/Dashboard',
      'Choose a different service or folder.'
    );
    expect(field('Folder').closest('.ant-form-item')).not.toHaveClass(
      'ant-form-item-has-error'
    );
    expect(duplicateButton()).toBeDisabled();
  });

  it('marks what another service lacks, and copies the rest', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(field('Service'));
    await user.click(
      (await screen.findAllByText('assessment')).find(el =>
        el.closest('.ant-select-item-option')
      )!
    );
    expect(previewRows()[0]).toEqual([
      'AppServer/DashboardCopy/Enabled',
      'New',
      'New',
      'Not copied'
    ]);
    expect(dialog()).toHaveTextContent(
      "assessment has no production environment. 1 parameter won't be copied."
    );
    expect(footer()).toHaveTextContent('3 parameters in 2 environments');
    expect(duplicateButton()).toHaveTextContent('Duplicate 3 parameters');
  });

  it('overwrites existing targets, and says so', async () => {
    const user = userEvent.setup();
    setup({
      parameters: [
        ...dashboard,
        makeParameter('/development/compass/AppServer/DashboardCopy/Enabled', {
          Type: 'SecureString'
        })
      ]
    });
    expect(previewRows()[0]).toEqual([
      'AppServer/DashboardCopy/Enabled',
      'Overwrites',
      'New',
      'New'
    ]);
    expect(dialog()).toHaveTextContent(
      '1 parameter already exists and will be overwritten.'
    );
    await user.hover(within(dialog()).getByText('Overwrites'));
    expect(
      await screen.findByText(
        'Already exists and will be overwritten. Its type changes from SecureString to String.'
      )
    ).toBeInTheDocument();
  });

  it('copies one key to a new name', async () => {
    const user = userEvent.setup();
    const password = dashboard[3]!;
    setup({ names: [password.Name], node: false });
    expect(dialog()).toHaveTextContent('Duplicate parameter');
    expect(dialog()).toHaveTextContent(
      'Copies the parameter to a new name in development. The original stays.'
    );
    expect(field('Key')).toHaveValue('AppServer/Dashboard/PasswordCopy');
    expect(dialog()).toHaveTextContent('/development/compass/');
    expect(dialog()).toHaveTextContent(
      'The copy stays in development and keeps its value, type and description.'
    );

    await user.clear(field('Key'));
    expect(within(dialog()).getByText('Enter a key.')).toBeInTheDocument();
    await user.type(field('Key'), 'Auth/');
    expect(
      within(dialog()).getByText('Add a name after the last /.')
    ).toBeInTheDocument();
    await user.type(field('Key'), 'Password');
    fireEvent.keyDown(field('Key'), { key: 'Enter', metaKey: true });
    await waitFor(() =>
      expect(api.parametersService.put).toHaveBeenCalledWith(
        expect.objectContaining({
          name: '/development/compass/Auth/Password'
        })
      )
    );
  });

  it('copies path to path in the Paths view', () => {
    const paths: Location = { view: 'paths', scope: '/development/compass/' };
    setup({ location: paths });
    expect(dialog()).toHaveTextContent('Duplicate 4 parameters');
    expect(dialog()).toHaveTextContent(
      'Copies the parameters under a new folder. The originals stay.'
    );
    expect(
      within(dialog()).queryByRole('combobox', { name: 'Service' })
    ).toBeNull();
    expect(field('Folder')).toHaveValue('/development/compassCopy/');
    expect(
      within(dialog()).getByRole('columnheader', { name: 'Status' })
    ).toBeInTheDocument();
    expect(footer()).toHaveTextContent('4 parameters');
  });

  it('titles a node opened while searching by its matches', () => {
    setup({ filtered: true });
    expect(dialog()).toHaveTextContent(
      'Duplicate the matches in AppServer/Dashboard/'
    );
  });

  it('skips StringList and unreadable values', () => {
    setup({
      parameters: [
        makeParameter('/development/compass/AppServer/Dashboard/Enabled', {
          Type: 'StringList'
        }),
        makeParameter('/staging/compass/AppServer/Dashboard/Enabled', {
          Value: undefined
        }),
        ...dashboard.slice(2)
      ]
    });
    expect(previewRows()[0]).toEqual([
      'AppServer/DashboardCopy/Enabled',
      'Not copied',
      'Not copied',
      'New'
    ]);
    expect(dialog()).toHaveTextContent(
      "1 StringList parameter won't be copied. StringList is not supported yet."
    );
    expect(dialog()).toHaveTextContent(
      "1 parameter won't be copied. Its value can't be read."
    );
    expect(footer()).toHaveTextContent('2 parameters in 2 environments');
  });

  it('waits for values that are still loading', async () => {
    // A load that never finishes.
    api.parametersService.describe.mockReturnValue(new Promise(() => {}));
    const { queryClient } = setup({
      parameters: [
        makeParameter('/development/compass/AppServer/Dashboard/Enabled', {
          Value: undefined
        }),
        ...dashboard.slice(1)
      ]
    });
    act(() => {
      void queryClient.refetchQueries();
    });
    expect(
      await within(dialog()).findByLabelText('Still loading')
    ).toBeInTheDocument();
    expect(duplicateButton()).toBeDisabled();
  });

  it('keeps a partial failure in the dialog, and retries it', async () => {
    const user = userEvent.setup();
    api.parametersService.put.mockImplementation(async ({ name }) => {
      if (name.startsWith('/staging/')) {
        throw Object.assign(new Error('Denied'), { code: 'AccessDenied' });
      }
      return { version: 1 };
    });
    setup();
    await user.click(duplicateButton());
    expect(
      await screen.findByText('Duplicated 3 of 4. 1 failed.')
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(duplicateButton()).not.toHaveClass('ant-btn-loading')
    );
    expect(previewRows()[0]).toEqual([
      'AppServer/DashboardCopy/Enabled',
      'Copied',
      'Failed',
      'Copied'
    ]);
    expect(duplicateButton()).toHaveTextContent('Retry failed');
    expect(field('Folder')).toBeDisabled();

    api.parametersService.put.mockResolvedValue({ version: 1 });
    await user.click(duplicateButton());
    await waitFor(() =>
      expect(useUiStore.getState().duplicateRequest).toBe(null)
    );
    expect(api.parametersService.put).toHaveBeenLastCalledWith(
      expect.objectContaining({
        name: '/staging/compass/AppServer/DashboardCopy/Enabled'
      })
    );
  });

  it('can be confirmed once the values arrive', async () => {
    let finish!: () => void;
    api.parametersService.describe.mockReturnValue(
      new Promise(resolve => {
        finish = () =>
          resolve({ parameters: dashboard.map(({ Value: _v, ...p }) => p) });
      })
    );
    api.parametersService.getValues.mockResolvedValue({
      parameters: dashboard,
      invalidParameters: []
    });
    const { queryClient } = setup({
      parameters: [
        makeParameter('/development/compass/AppServer/Dashboard/Enabled', {
          Value: undefined
        }),
        ...dashboard.slice(1)
      ]
    });
    act(() => {
      void queryClient.refetchQueries();
    });
    expect(
      await within(dialog()).findByLabelText('Still loading')
    ).toBeInTheDocument();
    expect(duplicateButton()).toBeDisabled();

    await act(async () => finish());
    await waitFor(() =>
      expect(previewRows()[0]).toEqual([
        'AppServer/DashboardCopy/Enabled',
        'New',
        'New',
        'New'
      ])
    );
    expect(duplicateButton()).toBeEnabled();
  });

  it('says when nothing can be copied', () => {
    setup({
      parameters: dashboard.map(p => ({ ...p, Type: 'StringList' as const }))
    });
    expect(footer()).toHaveTextContent('Nothing can be copied.');
    expect(duplicateButton()).toHaveTextContent(/^Duplicate$/);
    expect(duplicateButton()).toBeDisabled();
  });

  it('sends the copies once on a double ⌘↵', async () => {
    setup();
    fireEvent.keyDown(field('Folder'), { key: 'Enter', metaKey: true });
    fireEvent.keyDown(field('Folder'), { key: 'Enter', metaKey: true });
    await waitFor(() =>
      expect(useUiStore.getState().duplicateRequest).toBe(null)
    );
    expect(api.parametersService.put).toHaveBeenCalledTimes(4);
  });

  it('adds the trailing / only to a valid folder', async () => {
    const user = userEvent.setup();
    setup();
    await user.clear(field('Folder'));
    await user.type(field('Folder'), 'a b');
    await user.tab();
    expect(field('Folder')).toHaveValue('a b');
    await user.clear(field('Folder'));
    await user.type(field('Folder'), 'New');
    await user.tab();
    expect(field('Folder')).toHaveValue('New/');
  });

  it('closes when the services change, and ignores a try still running', async () => {
    let resolve!: (value: { version: number }) => void;
    api.parametersService.put.mockReturnValue(
      new Promise(done => {
        resolve = done;
      })
    );
    setup();
    fireEvent.keyDown(field('Folder'), { key: 'Enter', metaKey: true });
    await act(() =>
      saveSettingsAndApply({
        ssmRegion: 'us-east-1',
        kmsRegion: 'us-east-1',
        structure: { ...structure, services: structure.services.slice(0, 1) }
      })
    );
    expect(useUiStore.getState().duplicateRequest).toBe(null);
    await act(async () => resolve({ version: 1 }));
    // The finished try doesn't open a copy or clear the selection.
    expect(useUiStore.getState().selectedName).toBe(null);
    expect(useUiStore.getState().checked.names.size).toBe(4);
  });
});
