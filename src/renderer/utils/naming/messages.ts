// What the form says about a name it can't create.
import { NAME_ERRORS } from './validate';
import type { NameError } from './validate';

export const nameErrorText = (error: NameError, delimiter: string) =>
  ({
    [NAME_ERRORS.spaces]: "Names can't contain spaces.",
    [NAME_ERRORS.characters]: `Use letters, digits, _ . - and ${delimiter} only.`,
    [NAME_ERRORS.leadingDelimiter]: `The key starts after the service. Remove the leading ${delimiter}.`,
    [NAME_ERRORS.notRooted]: `Paths start with ${delimiter}.`,
    [NAME_ERRORS.emptySegment]: `Folder names can't be empty. Remove the extra ${delimiter}.`,
    [NAME_ERRORS.noName]: `Add a name after the last ${delimiter}.`
  })[error];

export const listEnvs = (envs: string[]) =>
  `${envs.join(', ')}. Deselect ${envs.length > 1 ? 'them' : 'it'}`;

// What Create multiple says about its folder.
export const folderErrorText = (error: NameError, delimiter: string) =>
  ({
    [NAME_ERRORS.spaces]: "Folders can't contain spaces.",
    [NAME_ERRORS.characters]: `Use letters, digits, _ . - and ${delimiter} only.`,
    [NAME_ERRORS.leadingDelimiter]: `The folder starts after the service. Remove the leading ${delimiter}.`,
    [NAME_ERRORS.notRooted]: `Paths start with ${delimiter}.`,
    [NAME_ERRORS.emptySegment]: `Folder names can't be empty. Remove the extra ${delimiter}.`,
    // A folder ends in the delimiter.
    [NAME_ERRORS.noName]: null
  })[error];

// What Create multiple says about a row's key. A key starts below the
// folder, so a delimiter at either end is the same mistake.
export const keyErrorText = (error: NameError, delimiter: string) =>
  ({
    [NAME_ERRORS.spaces]: "Keys can't contain spaces.",
    [NAME_ERRORS.characters]: `Use letters, digits, _ . - and ${delimiter} only.`,
    [NAME_ERRORS.leadingDelimiter]: `Keys can't start or end with ${delimiter}.`,
    [NAME_ERRORS.notRooted]: `Keys can't start or end with ${delimiter}.`,
    [NAME_ERRORS.emptySegment]: `Key names can't be empty. Remove the extra ${delimiter}.`,
    [NAME_ERRORS.noName]: `Keys can't start or end with ${delimiter}.`
  })[error];
