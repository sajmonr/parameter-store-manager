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
import { DEFAULT_STRUCTURE } from '../../shared/structure';
import type { Structure } from '../../shared/structure';
import type { Settings } from '../../shared/availableSettings';
import * as api from '../test/mockServices';
import { uiActions, useUiStore } from '../state/ui';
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
// The `nth` node with the label, when several environments show it.
const openMenu = async (label: string, nth = 0) => {
  // The tree may still be redrawing after a change of view.
  const nodes = await within(sidebar()).findAllByText(label);
  fireEvent.contextMenu(nodes[nth]!);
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
      'Duplicate folder2',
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

  it('opens both create items on an Environments folder in that environment', async () => {
    renderApp();
    await screen.findByText('Port');
    act(() => {
      uiActions.setView('environments');
      uiActions.setLocation({
        view: 'environments',
        env: 'staging',
        service: 'compass',
        folder: ''
      });
    });
    // Under development, then under staging.
    await pick(await openMenu('AppServer', 1), /Create multiple/);
    expect(screen.getByRole('textbox', { name: 'Folder' })).toHaveValue(
      'AppServer/'
    );
    expect(screen.getByRole('checkbox', { name: 'staging' })).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'development' })
    ).not.toBeChecked();
    await userEvent.click(
      within(dialog()).getByRole('button', { name: 'Cancel' })
    );

    await pick(await openMenu('AppServer', 1), /Create parameter/);
    // Create multiple may still be fading out.
    const form = await waitFor(() => {
      const found = screen
        .getAllByRole('dialog')
        .find(d => !d.textContent!.includes('Create multiple'));
      expect(found).toBeTruthy();
      return found!;
    });
    expect(within(form).getByRole('combobox', { name: 'Key' })).toHaveValue(
      'AppServer/'
    );
    expect(
      within(form).getByRole('checkbox', { name: 'staging' })
    ).toBeChecked();
  });

  it('parses a Paths folder that names an environment and a service', async () => {
    renderApp();
    await screen.findByText('Port');
    act(() => {
      uiActions.setView('paths');
      uiActions.setScope('/development/compass/');
    });
    await pick(await openMenu('AppServer'), /Create multiple/);
    expect(
      screen.getByRole('combobox', { name: 'Service' })
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'development' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Folder' })).toHaveValue(
      'AppServer/'
    );
  });

  it('opens a partly matching Paths folder in path mode', async () => {
    renderApp();
    await screen.findByText('Port');
    act(() => uiActions.setView('paths'));
    await pick(await openMenu('development'), /Create multiple/);
    expect(screen.queryByRole('combobox', { name: 'Service' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Folder' })).toHaveValue(
      '/development/'
    );
  });

  it('closes on Esc and leaves the detail pane open', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText('Port');
    uiActions.selectParameter('/development/compass/AppServer/Port');
    await pick(await openMenu('AppServer'), /Create multiple/);
    await user.keyboard('{Escape}');
    expect(useUiStore.getState().bulkRequest).toBe(null);
    expect(useUiStore.getState().selectedName).toBe(
      '/development/compass/AppServer/Port'
    );
  });
});
