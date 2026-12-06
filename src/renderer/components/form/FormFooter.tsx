import { Button } from 'antd';
import { submitShortcutLabel } from '../../utils/keys';
import { ModalFooter } from '../common/ScrollModal';

// The new-parameter dialog's buttons. Create submits the form with `formId`.
const FormFooter = ({
  formId,
  targets,
  failed,
  ready,
  submitting,
  onCancel
}: {
  formId: string;
  // How many parameters the form creates, and how many failed last time.
  targets: number;
  failed: number;
  ready: boolean;
  submitting: boolean;
  onCancel: () => void;
}) => (
  <ModalFooter hint={`${submitShortcutLabel} to create`}>
    <Button onClick={onCancel} disabled={submitting}>
      Cancel
    </Button>
    <Button
      type="primary"
      htmlType="submit"
      form={formId}
      disabled={!ready}
      loading={submitting}
    >
      {failed > 0 && 'Retry failed'}
      {!failed &&
        (targets > 1
          ? `Create in ${targets} environments`
          : 'Create parameter')}
    </Button>
  </ModalFooter>
);

export default FormFooter;
