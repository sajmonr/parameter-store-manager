// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_STRUCTURE } from '../../shared/structure';
import type { Structure } from '../../shared/structure';
import type { Settings } from '../../shared/availableSettings';
import * as api from '../test/mockServices';
import { uiActions } from '../state/ui';
import { renderWithProviders } from '../test/render';
import { createTestState, makeParameter } from '../test/testState';
import AppShell from './AppShell';

vi.mock('../services', () => import('../test/mockServices'));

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
  makeParameter('/production/billing/Key'),
  makeParameter('/random/Thing')
];

const renderApp = (settings: Partial<Settings> = {}) =>
  renderWithProviders(<AppShell />, {
    queryClient: createTestState({ settings: { structure, ...settings } })
  });

const sidebar = () => screen.getByRole('navigation', { name: 'Sidebar' });
const openMenu = async (label: string) => {
  fireEvent.contextMenu(within(sidebar()).getByText(label));
  return screen.findByRole('menu');
};
const pick = async (menu: HTMLElement, name: RegExp) =>
  userEvent.click(within(menu).getByRole('menuitem', { name }));
const dialog = () => screen.getByRole('dialog');

beforeEach(() => {
  vi.clearAllMocks();
  api.serveParameters(parameters);
});

describe('creating from the sidebar menu', () => {
  it('offers the path, the create items, then Delete tree', async () => {
    renderApp();
    await screen.findByText('Port');
    const menu = await openMenu('AppServer');
    const items = within(menu)
      .getAllByRole('menuitem')
      .map(item => item.textContent);
    expect(items).toEqual([
      'Create parameter',
      'Create multiple',
      'Delete tree2'
    ]);
    expect(menu.textContent).not.toMatch(/…/);
    expect(
      menu.querySelectorAll('.ant-dropdown-menu-item-divider')
    ).toHaveLength(2);
  });

  it('opens Create multiple on a Services folder in the environment it opens on', async () => {
    renderApp();
    await screen.findByText('Port');
    uiActions.setLocation({
      view: 'services',
      service: 'compass',
      env: 'staging',
      folder: ''
    });
    await pick(await openMenu('AppServer'), /Create multiple/);

    expect(
      within(dialog()).getByText('Create multiple parameters')
    ).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Folder' })).toHaveValue(
      'AppServer/'
    );
    expect(screen.getByRole('checkbox', { name: 'staging' })).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'development' })
    ).not.toBeChecked();
  });

  it('opens New parameter at the node', async () => {
    renderApp();
    await screen.findByText('Port');
    await pick(await openMenu('AppServer'), /Create parameter/);
    expect(within(dialog()).getByText('New parameter')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Key' })).toHaveValue(
      'AppServer/'
    );
  });

  it('opens Create multiple in path mode on Other paths', async () => {
    renderApp();
    await screen.findByText('Port');
    // The Other paths group's node.
    await pick(await openMenu('Root'), /Create multiple/);
    expect(screen.getByRole('textbox', { name: 'Folder' })).toHaveValue('/');
    expect(screen.queryByRole('combobox', { name: 'Service' })).toBeNull();
  });
});
