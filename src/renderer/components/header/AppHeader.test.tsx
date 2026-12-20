// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../../test/mockServices';
import { useUiStore } from '../../state/ui';
import { renderWithProviders } from '../../test/render';
import { createTestState, makeParameter } from '../../test/testState';
import AppHeader from './AppHeader';

vi.mock('../../services', () => import('../../test/mockServices'));

const setup = () =>
  renderWithProviders(<AppHeader />, {
    queryClient: createTestState({ parameters: [makeParameter('/a')] })
  });

beforeEach(() => {
  vi.clearAllMocks();
  api.serveParameters([makeParameter('/a')]);
});

describe('AppHeader', () => {
  it('has no profile chip', () => {
    setup();
    expect(screen.queryByRole('button', { name: /default/ })).toBe(null);
  });

  it('has New parameter and Refresh, and no More menu', () => {
    setup();
    expect(
      screen.getByRole('button', { name: /New parameter/ })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'More' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Settings' })
    ).not.toBeInTheDocument();
  });

  it('refreshes the parameters', async () => {
    const user = userEvent.setup();
    setup();

    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() =>
      expect(api.parametersService.describe).toHaveBeenCalled()
    );
  });

  it('opens New parameter from the main part of the split button', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: /New parameter/ }));
    expect(useUiStore.getState().newRequest).not.toBe(null);
  });

  it('opens Create multiple from the chevron menu, which Esc closes', async () => {
    const user = userEvent.setup();
    setup();
    const chevron = screen.getByRole('button', { name: 'More ways to create' });
    await user.click(chevron);
    const menu = await screen.findByRole('menu');
    expect(menu).toHaveTextContent(
      'Create multipleSeveral keys and values in one folder'
    );
    await user.keyboard('{Escape}');
    // The menu starts to close (jsdom doesn't finish the animation).
    expect(document.querySelector('.ant-dropdown')).toHaveClass(
      'ant-slide-up-leave'
    );

    await user.click(chevron);
    await user.click(
      within(await screen.findByRole('menu')).getByRole('menuitem', {
        name: /Create multiple/
      })
    );
    expect(useUiStore.getState().bulkRequest).toMatchObject({ naming: null });
  });
});
