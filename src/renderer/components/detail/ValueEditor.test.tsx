// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import * as api from '../../test/mockServices';
import { SOURCE_CHANGED } from '../../state/parameters';
import type { ParameterEntry } from '../../state/parameters';
import { useSettingsStore } from '../../state/settings';
import { uiActions, useUiStore } from '../../state/ui';
import { renderWithProviders } from '../../test/render';
import { createTestState, makeParameter } from '../../test/testState';
import DetailHost from './DetailHost';

vi.mock('../../services', () => import('../../test/mockServices'));

const plain = makeParameter('/dev/app/Title', {
  Value: 'Dashboard',
  Description: 'Shown in the header',
  Version: 2
});
const secret = makeParameter('/dev/app/Password', {
  Type: 'SecureString',
  KeyId: 'alias/app',
  Value: 'hunter2',
  Version: 5
});

// Opens the edit dialog of `parameter`.
const edit = async (parameter: ParameterEntry) => {
  const user = userEvent.setup();
  const queryClient = createTestState({ parameters: [plain, secret] });
  uiActions.selectParameter(parameter.Name);
  renderWithProviders(<DetailHost narrow={false} />, { queryClient });
  await user.click(screen.getByRole('button', { name: /Edit/ }));
  return { user, dialog: await screen.findByRole('dialog') };
};

// The Type control's options are labels around a radio.
const typeGroup = () => screen.getByRole('radiogroup', { name: 'Type' });
const typeLabel = (type: string) => within(typeGroup()).queryByText(type);
const typeRadio = (type: string) =>
  typeLabel(type)!.closest('label')!.querySelector('input')!;
const pickType = (user: UserEvent, type: 'String' | 'SecureString') =>
  user.click(typeLabel(type)!);
const strategy = (name: RegExp) => screen.getByRole('radio', { name });
const save = (user: UserEvent) =>
  user.click(screen.getByRole('button', { name: 'Save' }));
const kmsKey = () => screen.queryByRole('combobox', { name: 'KMS key' });

beforeEach(() => {
  vi.clearAllMocks();
  api.parametersService.delete.mockImplementation(names =>
    Promise.resolve({ deleted: names, invalid: [] })
  );
});

describe('changing the type in the edit dialog', () => {
  it('shows the strategy and warnings only while the type differs', async () => {
    const { user, dialog } = await edit(plain);
    expect(typeRadio('String')).toBeChecked();
    expect(dialog).not.toHaveTextContent('Changing');
    expect(kmsKey()).toBeNull();
    expect(dialog).toHaveTextContent('Saves as version 3');
    // StringList can't be chosen.
    expect(typeLabel('StringList')).toBeNull();

    await pickType(user, 'SecureString');
    expect(dialog).toHaveTextContent('Changing String → SecureString');
    expect(strategy(/Overwrite/)).toBeChecked();
    expect(dialog).toHaveTextContent(
      'Older versions stay in history as plain text.'
    );
    expect(kmsKey()).not.toBeNull();
    expect(dialog).toHaveTextContent('alias/aws/ssm');

    await user.click(strategy(/Delete and recreate/));
    expect(dialog).not.toHaveTextContent('Older versions stay in history');
    expect(dialog).toHaveTextContent(
      'Deletes Title and creates it again as SecureString. Version history, tags and policies will be lost, and the tier goes back to the default.'
    );
    expect(dialog).toHaveTextContent('Recreates as version 1');

    await pickType(user, 'String');
    expect(dialog).not.toHaveTextContent('Changing');
    expect(kmsKey()).toBeNull();
    expect(dialog).toHaveTextContent('Saves as version 3');
  });

  it("offers a SecureString's own KMS key without a type change", async () => {
    const { dialog } = await edit(secret);
    expect(typeRadio('SecureString')).toBeChecked();
    expect(dialog).not.toHaveTextContent('Changing');
    expect(kmsKey()).not.toBeNull();
    expect(dialog).toHaveTextContent('alias/app');
  });

  it('overwrites a String as a SecureString, keeping its history', async () => {
    api.parametersService.put.mockResolvedValue({ version: 3 });
    const { user } = await edit(plain);
    await pickType(user, 'SecureString');
    await save(user);

    expect(api.parametersService.put).toHaveBeenCalledWith({
      name: '/dev/app/Title',
      type: 'SecureString',
      kmsKey: 'alias/aws/ssm',
      value: 'Dashboard',
      description: 'Shown in the header',
      overwrite: true
    });
    expect(api.parametersService.delete).not.toHaveBeenCalled();
    expect(
      await screen.findByText('Type changed to SecureString')
    ).toBeInTheDocument();
    expect(screen.getByText('Title · version 3')).toBeInTheDocument();
    // The pane shows the new type.
    const pane = screen.getByRole('complementary', { name: 'Details' });
    expect(within(pane).getByText('SecureString')).toBeInTheDocument();
  });

  it('overwrites a SecureString as a String, without a KMS key', async () => {
    api.parametersService.put.mockResolvedValue({ version: 6 });
    const { user, dialog } = await edit(secret);
    await pickType(user, 'String');
    expect(dialog).toHaveTextContent('Changing SecureString → String');
    expect(dialog).toHaveTextContent(
      'The new value is stored unencrypted. Older versions stay encrypted in history.'
    );
    expect(kmsKey()).toBeNull();
    await save(user);

    expect(api.parametersService.put).toHaveBeenCalledWith({
      name: '/dev/app/Password',
      type: 'String',
      kmsKey: undefined,
      value: 'hunter2',
      description: '',
      overwrite: true
    });
    expect(
      await screen.findByText('Type changed to String')
    ).toBeInTheDocument();
    expect(screen.getByText('Password · version 6')).toBeInTheDocument();
  });

  it('deletes and recreates a String as a SecureString at version 1', async () => {
    api.parametersService.put.mockResolvedValue({ version: 1 });
    const { user } = await edit(plain);
    await pickType(user, 'SecureString');
    await user.click(strategy(/Delete and recreate/));
    const value = screen.getByRole('textbox', { name: 'Value' });
    await user.clear(value);
    await user.type(value, 'New title');
    await save(user);

    await screen.findByText('Parameter recreated');
    expect(api.parametersService.delete).toHaveBeenCalledWith([
      '/dev/app/Title'
    ]);
    expect(api.parametersService.put).toHaveBeenCalledWith({
      name: '/dev/app/Title',
      type: 'SecureString',
      kmsKey: 'alias/aws/ssm',
      value: 'New title',
      description: 'Shown in the header',
      overwrite: false
    });
    expect(
      api.parametersService.delete.mock.invocationCallOrder[0]
    ).toBeLessThan(api.parametersService.put.mock.invocationCallOrder[0]!);
    expect(screen.getByText('Title · version 1')).toBeInTheDocument();
    // Still selected, with the new type.
    expect(useUiStore.getState().selectedName).toBe('/dev/app/Title');
    const pane = screen.getByRole('complementary', { name: 'Details' });
    expect(within(pane).getByText('SecureString')).toBeInTheDocument();
  });

  it('deletes and recreates a SecureString as a String', async () => {
    api.parametersService.put.mockResolvedValue({ version: 1 });
    const { user, dialog } = await edit(secret);
    await pickType(user, 'String');
    await user.click(strategy(/Delete and recreate/));
    expect(dialog).toHaveTextContent('The new value is stored unencrypted.');
    expect(dialog).not.toHaveTextContent('Older versions stay encrypted');
    expect(dialog).toHaveTextContent(
      'Deletes Password and creates it again as String.'
    );
    await save(user);

    await screen.findByText('Parameter recreated');
    expect(api.parametersService.delete).toHaveBeenCalledWith([
      '/dev/app/Password'
    ]);
    expect(api.parametersService.put).toHaveBeenCalledWith({
      name: '/dev/app/Password',
      type: 'String',
      kmsKey: undefined,
      value: 'hunter2',
      description: '',
      overwrite: false
    });
  });

  it('keeps the value, masked, when the parameter was deleted but not recreated', async () => {
    api.parametersService.put.mockRejectedValue(
      Object.assign(new Error('No access to the key'), {
        code: 'AccessDeniedException'
      })
    );
    const { user } = await edit(plain);
    await pickType(user, 'SecureString');
    await user.click(strategy(/Delete and recreate/));
    await save(user);

    const title = await screen.findByText(
      'Parameter was deleted but not recreated'
    );
    const notice = title.closest<HTMLElement>('.ant-notification-notice')!;
    expect(notice).toHaveTextContent(
      'AccessDeniedException: No access to the key'
    );
    expect(notice).toHaveTextContent('/dev/app/Title');
    expect(notice).not.toHaveTextContent('Dashboard');
    await user.click(within(notice).getByRole('button', { name: /Reveal/ }));
    expect(notice).toHaveTextContent('Dashboard');
    // It is gone from the list, so the pane closes.
    await waitFor(() =>
      expect(
        screen.queryByRole('complementary', { name: 'Details' })
      ).not.toBeInTheDocument()
    );
  });

  it("doesn't create it in another region when the settings change after the delete", async () => {
    api.parametersService.delete.mockImplementation(names => {
      useSettingsStore.setState({ ssmRegion: 'eu-west-1' });
      return Promise.resolve({ deleted: names, invalid: [] });
    });
    const { user } = await edit(secret);
    await pickType(user, 'String');
    await user.click(strategy(/Delete and recreate/));
    await save(user);

    const title = await screen.findByText(
      'Parameter was deleted but not recreated'
    );
    const notice = title.closest<HTMLElement>('.ant-notification-notice')!;
    expect(notice).toHaveTextContent(SOURCE_CHANGED);
    expect(notice).toHaveTextContent('/dev/app/Password');
    expect(notice).not.toHaveTextContent('hunter2');
    expect(api.parametersService.put).not.toHaveBeenCalled();
  });

  it('changes nothing when the delete fails', async () => {
    api.parametersService.delete.mockRejectedValue(
      Object.assign(new Error('Not allowed'), { code: 'AccessDeniedException' })
    );
    const { user } = await edit(plain);
    await pickType(user, 'SecureString');
    await user.click(strategy(/Delete and recreate/));
    await save(user);

    expect(
      await screen.findByText('Parameter was not saved')
    ).toBeInTheDocument();
    expect(api.parametersService.put).not.toHaveBeenCalled();
    expect(
      screen.getByRole('complementary', { name: 'Details' })
    ).toBeInTheDocument();
    // The dialog stays open with the draft.
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('points to Delete and recreate when SSM refuses to change the type in place', async () => {
    api.parametersService.put.mockRejectedValue(
      Object.assign(new Error('Mismatch'), {
        code: 'HierarchyTypeMismatchException'
      })
    );
    const { user } = await edit(plain);
    await pickType(user, 'SecureString');
    await save(user);

    expect(await screen.findByText('Type was not changed')).toBeInTheDocument();
    expect(
      screen.getByText(/Choose Delete and recreate instead/)
    ).toBeInTheDocument();
    expect(strategy(/Overwrite/)).toBeChecked();
  });
});
