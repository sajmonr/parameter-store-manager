// What Duplicate copies from the checked rows or the detail pane.
import { useMemo } from 'react';
import { duplicateBlockOf, inEveryEnvironment } from '../../utils/duplicate';
import { isServiceLocation } from '../../utils/location';
import { useParameters } from '../parameters';
import { useLocationContext } from '../settings';
import { uiActions } from '../ui';
import { useLocation } from './location';

// `names` as Duplicate copies them at the location: in the Services view
// each key in every environment that has it, since the user picked the key,
// not the match. With why they can't be duplicated, and how to open it.
export const useDuplicateOf = (names: string[]) => {
  const location = useLocation();
  const context = useLocationContext();
  const { byName } = useParameters();
  return useMemo(() => {
    const everyEnvironment = isServiceLocation(location);
    const all = everyEnvironment
      ? inEveryEnvironment(names, byName, context)
      : names;
    return {
      names: all,
      everyEnvironment,
      block: duplicateBlockOf(all, location, context),
      open: () =>
        uiActions.openDuplicate(all, {
          location,
          node: false,
          filtered: false,
          label: ''
        })
    };
  }, [names, location, context, byName]);
};
