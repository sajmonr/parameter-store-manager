import { useParameters } from '../../state/parameters';
import { useUiStore } from '../../state/ui';
import usePageVisible from '../../hooks/usePageVisible';
import useRetainWhileClosing from '../../hooks/useRetainWhileClosing';
import DuplicateForm from './DuplicateForm';

// Duplicate (see uiActions.openDuplicate). Each opening starts fresh. It
// hides while its page is hidden and comes back, as it was, after.
const DuplicateModal = () => {
  const pageVisible = usePageVisible();
  const { loadState } = useParameters();
  const request = useUiStore(state => state.duplicateRequest);
  // Kept while the dialog fades out after it closes.
  const [shown, clearShown] = useRetainWhileClosing(request);
  const loaded = loadState === 'ready' || loadState === 'empty';

  return (
    shown &&
    loaded && (
      <DuplicateForm
        key={shown.id}
        names={shown.names}
        origin={shown.origin}
        open={request === shown && pageVisible}
        // Only once the request is gone, not when the page was hidden.
        afterClose={() => {
          if (!useUiStore.getState().duplicateRequest) clearShown();
        }}
      />
    )
  );
};

export default DuplicateModal;
