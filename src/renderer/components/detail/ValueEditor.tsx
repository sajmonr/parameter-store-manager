import { useId, useState } from 'react';
import { Button, Form, Input } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import { isEditableType } from '../../../shared/parameterTypes';
import { usePutParameter } from '../../state/parameters';
import type { ParameterEntry } from '../../state/parameters';
import { usePathDelimiter } from '../../state/settings';
import useEscape from '../../hooks/useEscape';
import usePageVisible from '../../hooks/usePageVisible';
import { leafOf } from '../../utils/paths';
import { isValueValid, MAX_VALUE_LENGTH } from '../../utils/parameterValue';
import { isSubmitShortcut } from '../../utils/keys';
import { FORM_MODAL_WIDTH } from '../../utils/layout';
import styles from './ValueEditor.module.css';
import { DESCRIPTION_PLACEHOLDER } from '../../utils/labels';
import { notifyError, notifySuccess } from '../../utils/notify';
import ScrollModal, { INITIAL_FOCUS, ModalFooter } from '../common/ScrollModal';

// The dialog that edits the value and description. The name, type and KMS
// key can't be changed here. Rendered with a new key for each opening, so it
// starts from the parameter as it is then. It hides while its page is hidden
// and comes back, with its draft, after.
interface ValueEditorProps {
  parameter: ParameterEntry;
  open: boolean;
  onDone: () => void;
}

const ValueEditor = ({ parameter, open, onDone }: ValueEditorProps) => {
  const delimiter = usePathDelimiter();
  const pageVisible = usePageVisible();
  const putParameter = usePutParameter();
  const [value, setValue] = useState(parameter.Value || '');
  const [description, setDescription] = useState(parameter.Description || '');
  const saving = putParameter.isPending;
  const id = useId();
  const canSave = isValueValid(value) && !saving;

  const close = () => {
    if (!saving) onDone();
  };
  // Esc closes the dialog, not the pane under it.
  useEscape(close, open);

  const save = () => {
    // DetailActions only offers editing for these types.
    if (!canSave || !isEditableType(parameter.Type)) return;
    putParameter
      .mutateAsync({
        name: parameter.Name,
        type: parameter.Type,
        kmsKey: parameter.KeyId,
        value,
        description,
        overwrite: true
      })
      .then(result => {
        notifySuccess('Parameter saved', {
          description: `${leafOf(parameter.Name, delimiter)} · version ${result.version}`
        });
        onDone();
      })
      .catch(error => {
        notifyError('Parameter was not saved', error);
      });
  };

  return (
    <ScrollModal
      open={open && pageVisible}
      width={FORM_MODAL_WIDTH}
      title="Edit parameter"
      subtitle={parameter.Name}
      closable={!saving}
      // A click outside doesn't drop the draft.
      mask={{ closable: false }}
      onCancel={close}
      footer={
        <ModalFooter
          hint={
            <>
              <InfoCircleOutlined /> Saves as version{' '}
              {(parameter.Version || 0) + 1}
            </>
          }
        >
          <Button onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="primary"
            onClick={save}
            disabled={!canSave}
            loading={saving}
          >
            Save
          </Button>
        </ModalFooter>
      }
    >
      <Form
        layout="vertical"
        onKeyDown={event => {
          if (isSubmitShortcut(event)) save();
        }}
      >
        <Form.Item label="Value" required htmlFor={`${id}-value`}>
          <Input.TextArea
            id={`${id}-value`}
            className={styles.value}
            value={value}
            onChange={event => setValue(event.target.value)}
            autoSize={{ minRows: 4, maxRows: 12 }}
            showCount
            maxLength={MAX_VALUE_LENGTH}
            autoFocus
            {...INITIAL_FOCUS}
          />
        </Form.Item>
        <Form.Item label="Description" htmlFor={`${id}-description`}>
          <Input
            id={`${id}-description`}
            value={description}
            onChange={event => setDescription(event.target.value)}
            placeholder={DESCRIPTION_PLACEHOLDER}
          />
        </Form.Item>
      </Form>
    </ScrollModal>
  );
};

export default ValueEditor;
