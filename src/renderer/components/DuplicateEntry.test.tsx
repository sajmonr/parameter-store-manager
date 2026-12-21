// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_STRUCTURE } from '../../shared/structure';
import type { Structure } from '../../shared/structure';
import * as api from '../test/mockServices';
import { uiActions, useUiStore } from '../state/ui';
import type { Location } from '../utils/location';
import { renderWithProviders } from '../test/render';
import { createTestState, makeParameter } from '../test/testState';
import AppShell from './AppShell';

vi.mock('../services', () => import('../test/mockServices'));

const structure: Structure = {
  ...DEFAULT_STRUCTURE,
  enabled: true,
  services: [
    { segment: 'compass', environments: ['development', 'staging'] },
    { segment: 'billing', environments: ['development'] }
  ]
};

const parameters = [
  makeParameter('/development/compass/AppServer/Port'),
  makeParameter('/development/compass/AppServer/Title'),
  makeParameter('/staging/compass/AppServer/Port'),
  makeParameter('/staging/compass/AppServer/Title'),
  makeParameter('/development/billing/Key'),
  makeParameter('/random/Thing')
];

const renderApp = async (location: Location) => {
  renderWithProviders(<AppShell />, {
    queryClient: createTestState({ settings: { structure } })
  });
  await screen.findAllByText('Port');
  act(() => uiActions.setLocation(location));
};

const sidebar = () => screen.getByRole('navigation', { name: 'Sidebar' });
const openMenu = async (label: string) => {
  const nodes = await within(sidebar()).findAllByText(label);
  fireEvent.contextMenu(nodes[0]!);
  return screen.findByRole('menu');
};
const menuItem = (menu: HTMLElement, name: RegExp) =>
  within(menu).getByRole('menuitem', { name });
const selectionBar = () => screen.getByRole('toolbar', { name: 'Selection' });

const atAppServer: Location = {
  view: 'services',
  service: 'compass',
  env: 'development',
  folder: 'AppServer/'
};

beforeEach(() => {
  vi.clearAllMocks();
  api.serveParameters(parameters);
});

describe('Duplicate folder in the sidebar menu', () => {
  it('counts what Delete tree counts, in every environment', async () => {
    await renderApp(atAppServer);
    const menu = await openMenu('AppServer');
    expect(menuItem(menu, /Duplicate folder/)).toHaveTextContent('4');
    expect(menuItem(menu, /Delete tree/)).toHaveTextContent('4');

    await userEvent.click(menuItem(menu, /Duplicate folder/));
    expect(useUiStore.getState().duplicateRequest).toMatchObject({
      origin: { node: true, filtered: false, label: 'AppServer/' }
    });
    expect(useUiStore.getState().duplicateRequest?.names).toHaveLength(4);
    expect(await screen.findByText('Duplicate 2 keys')).toBeInTheDocument();
  });

  it('counts only the matches while searching', async () => {
    await renderApp(atAppServer);
    act(() => uiActions.setQuery('Title'));
    const menu = await openMenu('AppServer');
    expect(menuItem(menu, /Duplicate folder/)).toHaveTextContent('2');
    expect(menuItem(menu, /Delete tree/)).toHaveTextContent('2');
    await userEvent.click(menuItem(menu, /Duplicate folder/));
    expect(
      await screen.findByText('Duplicate the matches in AppServer/')
    ).toBeInTheDocument();
  });

  it('is disabled on a node with several services', async () => {
    await renderApp({
      view: 'environments',
      env: 'development',
      service: null,
      folder: ''
    });
    const menu = await openMenu('development');
    const item = menuItem(menu, /Duplicate folder/);
    expect(item).toHaveAttribute('aria-disabled', 'true');
    await userEvent.hover(within(item).getByText('Duplicate folder'));
    expect(
      await screen.findByText('Duplicate works within one service at a time.')
    ).toBeInTheDocument();
  });
});

describe('Duplicate in the selection bar', () => {
  it('copies the checked keys in every environment in the Services view', async () => {
    const user = userEvent.setup();
    await renderApp(atAppServer);
    await user.click(
      await screen.findByRole('checkbox', {
        name: 'Select /development/compass/AppServer/Title'
      })
    );
    const duplicate = within(selectionBar()).getByRole('button', {
      name: /Duplicate/
    });
    await user.hover(duplicate);
    expect(
      await screen.findByText(
        'Copies 2 parameters: the checked keys in every environment'
      )
    ).toBeInTheDocument();
    await user.click(duplicate);
    expect(useUiStore.getState().duplicateRequest?.names).toEqual([
      '/development/compass/AppServer/Title',
      '/staging/compass/AppServer/Title'
    ]);
  });

  it('is disabled for rows of several services', async () => {
    const user = userEvent.setup();
    await renderApp({
      view: 'environments',
      env: 'development',
      service: null,
      folder: ''
    });
    await user.click(
      await screen.findByRole('checkbox', {
        name: 'Select /development/compass/AppServer/Port'
      })
    );
    await user.click(
      screen.getByRole('checkbox', { name: 'Select /development/billing/Key' })
    );
    const duplicate = within(selectionBar()).getByRole('button', {
      name: /Duplicate/
    });
    expect(duplicate).toBeDisabled();
    await user.hover(duplicate.parentElement!);
    expect(
      await screen.findByText('Duplicate works within one service at a time.')
    ).toBeInTheDocument();
  });

  it('copies any checked rows in the Paths view', async () => {
    const user = userEvent.setup();
    await renderApp({ view: 'paths', scope: '' });
    await user.click(
      await screen.findByRole('checkbox', { name: 'Select /random/Thing' })
    );
    await user.click(
      screen.getByRole('checkbox', { name: 'Select /development/billing/Key' })
    );
    const duplicate = within(selectionBar()).getByRole('button', {
      name: /Duplicate/
    });
    await user.hover(duplicate);
    expect(
      await screen.findByText('Copies the 2 checked parameters')
    ).toBeInTheDocument();
    await user.click(duplicate);
    // Path to path, with no service.
    expect(
      await screen.findByText(
        'Copies the parameters under a new folder. The originals stay.'
      )
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('dialog')).queryByRole('combobox', {
        name: 'Service'
      })
    ).toBeNull();
  });
});
