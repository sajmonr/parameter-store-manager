import { useParameters } from '../../state/parameters';
import { useUiStore } from '../../state/ui';
import usePageVisible from '../../hooks/usePageVisible';
import useRetainWhileClosing from '../../hooks/useRetainWhileClosing';
import BulkCreateForm from './BulkCreateForm';

// Create multiple (see uiActions.openBulkCreate). Each opening starts a
// fresh form. It hides while its page is hidden and comes back, with its
// draft, after.
const BulkCreateModal = () => {
  const pageVisible = usePageVisible();
  const { loadState } = useParameters();
  const request = useUiStore(state => state.bulkRequest);
  // Kept while the dialog fades out after it closes.
  const [shown, clearShown] = useRetainWhileClosing(request);
  const loaded = loadState === 'ready' || loadState === 'empty';

  return (
    shown &&
    loaded && (
      <BulkCreateForm
        key={shown.id}
        start={shown.naming}
        open={request === shown && pageVisible}
        // Only once the request is gone, not when the page was hidden.
        afterClose={() => {
          if (!useUiStore.getState().bulkRequest) clearShown();
        }}
      />
    )
  );
};

export default BulkCreateModal;
