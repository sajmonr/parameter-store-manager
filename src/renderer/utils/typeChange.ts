// Changing a parameter between String and SecureString in the edit dialog:
// the two ways to apply it, and what each one costs.
import { isSecureType } from '../../shared/parameterTypes';
import type { EditableParameterType } from '../../shared/parameterTypes';

export const TYPE_CHANGE_STRATEGY = {
  overwrite: 'overwrite',
  recreate: 'recreate'
} as const;

export type TypeChangeStrategy =
  (typeof TYPE_CHANGE_STRATEGY)[keyof typeof TYPE_CHANGE_STRATEGY];

export const DEFAULT_TYPE_CHANGE_STRATEGY: TypeChangeStrategy =
  TYPE_CHANGE_STRATEGY.overwrite;

export const typeChangeStrategies: {
  value: TypeChangeStrategy;
  label: string;
  description: string;
}[] = [
  {
    value: TYPE_CHANGE_STRATEGY.overwrite,
    label: 'Overwrite',
    description: 'Saves as a new version. Keeps version history.'
  },
  {
    value: TYPE_CHANGE_STRATEGY.recreate,
    label: 'Delete and recreate',
    description: 'Starts over at version 1. Removes version history.'
  }
];

// "Changing String → SecureString"
export const typeChangeLabel = (from: string, to: string) =>
  `Changing ${from} → ${to}`;

export interface TypeChangeWarning {
  tone: 'danger' | 'warning';
  text: string;
}

// What the user should know before saving: where plain text ends up, and
// what a recreate removes. `name` is the parameter's short name.
export const typeChangeWarnings = ({
  to,
  strategy,
  name
}: {
  to: EditableParameterType;
  strategy: TypeChangeStrategy;
  name: string;
}): TypeChangeWarning[] => {
  const overwrite = strategy === TYPE_CHANGE_STRATEGY.overwrite;
  const warnings: TypeChangeWarning[] = [];
  if (isSecureType(to)) {
    if (overwrite) {
      warnings.push({
        tone: 'danger',
        text: 'Older versions stay in history as plain text. Anyone who can read parameter history can still see them.'
      });
    }
  } else {
    warnings.push({
      tone: 'danger',
      text: overwrite
        ? 'The new value is stored unencrypted. Older versions stay encrypted in history.'
        : 'The new value is stored unencrypted.'
    });
  }
  if (!overwrite) {
    warnings.push({
      tone: 'warning',
      text: `Deletes ${name} and creates it again as ${to}. Version history, tags and policies will be lost, and the tier goes back to the default.`
    });
  }
  return warnings;
};

// The hint beside Save.
export const saveHint = (version: number | undefined, recreate: boolean) =>
  recreate
    ? 'Recreates as version 1'
    : `Saves as version ${(version || 0) + 1}`;

// SSM's error when it won't change a type in place.
export const isTypeMismatch = ({
  name,
  code
}: {
  name?: string;
  code?: string;
}) =>
  name === 'HierarchyTypeMismatchException' ||
  code === 'HierarchyTypeMismatchException';
