import { useParameters } from '../../state/parameters';
import { useUiStore } from '../../state/ui';
import usePageVisible from '../../hooks/usePageVisible';
import useRetainWhileClosing from '../../hooks/useRetainWhileClosing';
import ParameterForm from './ParameterForm';

// The new-parameter dialog (see uiActions.openNewParameter). Each opening
// starts a fresh form. It hides while its page is hidden and comes back,
// with its draft, after.
const NewParameterModal = () => {
  const pageVisible = usePageVisible();
  const { loadState } = useParameters();
  const request = useUiStore(state => state.newRequest);
  // Kept while the dialog fades out after it closes.
  const [shown, clearShown] = useRetainWhileClosing(request);
  const loaded = loadState === 'ready' || loadState === 'empty';

  return (
    shown &&
    loaded && (
      <ParameterForm
        key={shown.id}
        prefill={shown.prefill}
        open={request === shown && pageVisible}
        // Only once the request is gone, not when the page was hidden.
        afterClose={() => {
          if (!useUiStore.getState().newRequest) clearShown();
        }}
      />
    )
  );
};

export default NewParameterModal;
