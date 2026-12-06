import { describe, expect, it } from 'vitest';
import {
  isTypeMismatch,
  saveHint,
  typeChangeLabel,
  typeChangeWarnings
} from './typeChange';

const name = 'Password';

describe('typeChangeWarnings', () => {
  it('warns that older versions stay plain text when overwriting to SecureString', () => {
    expect(
      typeChangeWarnings({ to: 'SecureString', strategy: 'overwrite', name })
    ).toEqual([
      {
        tone: 'danger',
        text: 'Older versions stay in history as plain text. Anyone who can read parameter history can still see them.'
      }
    ]);
  });

  it('warns only about the lost history when recreating as SecureString', () => {
    expect(
      typeChangeWarnings({ to: 'SecureString', strategy: 'recreate', name })
    ).toEqual([
      {
        tone: 'warning',
        text: 'Deletes Password and creates it again as SecureString. Version history, tags and policies will be lost, and the tier goes back to the default.'
      }
    ]);
  });

  it('warns that the value is unencrypted when overwriting to String', () => {
    expect(
      typeChangeWarnings({ to: 'String', strategy: 'overwrite', name })
    ).toEqual([
      {
        tone: 'danger',
        text: 'The new value is stored unencrypted. Older versions stay encrypted in history.'
      }
    ]);
  });

  it('warns about both when recreating as String', () => {
    expect(
      typeChangeWarnings({ to: 'String', strategy: 'recreate', name })
    ).toEqual([
      { tone: 'danger', text: 'The new value is stored unencrypted.' },
      {
        tone: 'warning',
        text: 'Deletes Password and creates it again as String. Version history, tags and policies will be lost, and the tier goes back to the default.'
      }
    ]);
  });
});

describe('labels', () => {
  it('names the change and the version a save makes', () => {
    expect(typeChangeLabel('String', 'SecureString')).toBe(
      'Changing String → SecureString'
    );
    expect(saveHint(3, false)).toBe('Saves as version 4');
    expect(saveHint(undefined, false)).toBe('Saves as version 1');
    expect(saveHint(3, true)).toBe('Recreates as version 1');
  });
});

describe('isTypeMismatch', () => {
  it("recognises SSM's refusal by name or code", () => {
    expect(isTypeMismatch({ code: 'HierarchyTypeMismatchException' })).toBe(
      true
    );
    expect(isTypeMismatch({ name: 'HierarchyTypeMismatchException' })).toBe(
      true
    );
    expect(isTypeMismatch({ code: 'ThrottlingException' })).toBe(false);
  });
});
