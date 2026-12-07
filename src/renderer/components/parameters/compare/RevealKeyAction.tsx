import { uiActions } from '../../../state/ui';
import { revealableNames } from '../../../utils/compare';
import type { CompareKey } from '../../../utils/compare';
import RevealButton from '../../common/RevealButton';

const LABELS = {
  reveal: 'Reveal in every environment',
  hide: 'Hide in every environment'
};

// Reveals the key's SecureString values in every environment at once, or
// hides them all once every one is shown. Nothing when no SecureString
// value loaded. The values are already in memory, so this asks AWS nothing.
const RevealKeyAction = ({
  row,
  revealed
}: {
  row: CompareKey;
  revealed: ReadonlySet<string>;
}) => {
  const names = revealableNames(row);
  if (!names.length) return null;
  const allRevealed = names.every(name => revealed.has(name));
  return (
    <RevealButton
      revealed={allRevealed}
      labels={LABELS}
      onToggle={() => uiActions.setRevealed(names, !allRevealed)}
    />
  );
};

export default RevealKeyAction;
