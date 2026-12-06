import { useId, useState } from 'react';
import { Button, Flex, Form, Input, Segmented } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import {
  DEFAULT_KMS_KEY,
  isEditableType,
  isSecureType
} from '../../../shared/parameterTypes';
import type { EditableParameterType } from '../../../shared/parameterTypes';
import { usePutParameter, useRecreateParameter } from '../../state/parameters';
import type { ParameterEntry } from '../../state/parameters';
import { usePathDelimiter } from '../../state/settings';
import useEscape from '../../hooks/useEscape';
import usePageVisible from '../../hooks/usePageVisible';
import { describeError } from '../../utils/awsErrors';
import { leafOf } from '../../utils/paths';
import { isValueValid, MAX_VALUE_LENGTH } from '../../utils/parameterValue';
import { isSubmitShortcut } from '../../utils/keys';
import { FORM_MODAL_WIDTH } from '../../utils/layout';
import { DESCRIPTION_PLACEHOLDER, KMS_KEY_LABEL } from '../../utils/labels';
import { notifyError, notifySuccess } from '../../utils/notify';
import {
  DEFAULT_TYPE_CHANGE_STRATEGY,
  isTypeMismatch,
  saveHint,
  TYPE_CHANGE_STRATEGY
} from '../../utils/typeChange';
import Mono from '../common/Mono';
import ScrollModal, { INITIAL_FOCUS, ModalFooter } from '../common/ScrollModal';
import KmsKeySelect from '../form/KmsKeySelect';
import { editableTypeOptions } from '../form/ParameterFields';
import TypeChangePanel from './TypeChangePanel';
import UnsavedValue from './UnsavedValue';
import styles from './ValueEditor.module.css';

// The dialog that edits the value, description, type and KMS key; the name
// can't be changed. A type change between String and SecureString is saved
// as a new version or by deleting and recreating the parameter (see
// TypeChangePanel). Rendered with a new key for each opening, so it starts
// from the parameter as it is then. It hides while its page is hidden and
// comes back, with its draft, after.
interface ValueEditorProps {
  parameter: ParameterEntry;
  open: boolean;
  onDone: () => void;
}

const ValueEditor = ({ parameter, open, onDone }: ValueEditorProps) => {
  const delimiter = usePathDelimiter();
  const pageVisible = usePageVisible();
  const putParameter = usePutParameter();
  const recreateParameter = useRecreateParameter();
  const [value, setValue] = useState(parameter.Value || '');
  const [description, setDescription] = useState(parameter.Description || '');
  // DetailActions only offers editing for the editable types.
  const [type, setType] = useState<EditableParameterType | undefined>(
    isEditableType(parameter.Type) ? parameter.Type : undefined
  );
  const [kmsKey, setKmsKey] = useState(parameter.KeyId || DEFAULT_KMS_KEY);
  const [strategy, setStrategy] = useState(DEFAULT_TYPE_CHANGE_STRATEGY);
  const saving = putParameter.isPending || recreateParameter.isPending;
  const id = useId();
  const canSave = isValueValid(value) && !saving;

  const leaf = leafOf(parameter.Name, delimiter);
  const typeChanged = !!type && type !== parameter.Type;
  const recreate = typeChanged && strategy === TYPE_CHANGE_STRATEGY.recreate;

  const close = () => {
    if (!saving) onDone();
  };
  // Esc closes the dialog, not the pane under it.
  useEscape(close, open);

  const saved = (title: string, version: number | undefined) => {
    notifySuccess(title, { description: `${leaf} · version ${version}` });
    onDone();
  };

  const save = async () => {
    if (!canSave || !type) return;
    const request = {
      name: parameter.Name,
      type,
      kmsKey: isSecureType(type) ? kmsKey : undefined,
      value,
      description
    };
    try {
      if (recreate) {
        const result = await recreateParameter.mutateAsync(request);
        if (result.status === 'recreated') {
          saved('Parameter recreated', result.version);
          return;
        }
        // The parameter is gone, and the pane with it: the value stays in
        // the notification until the user closes it. A type change always
        // has SecureString on one side, so the value is masked.
        notifyError('Parameter was deleted but not recreated', undefined, {
          description: (
            <Flex vertical gap="small">
              <span>{describeError(result.error)}</span>
              <span>
                Create <Mono copyable>{parameter.Name}</Mono> again with this
                value:
              </span>
              <UnsavedValue value={value} />
            </Flex>
          ),
          duration: 0
        });
        return;
      }
      const result = await putParameter.mutateAsync({
        ...request,
        overwrite: true
      });
      saved(
        typeChanged ? `Type changed to ${type}` : 'Parameter saved',
        result.version
      );
    } catch (error) {
      if (typeChanged && !recreate && isTypeMismatch(error as Error)) {
        notifyError('Type was not changed', undefined, {
          description:
            "SSM didn't allow changing this parameter's type in place. Choose Delete and recreate instead."
        });
        return;
      }
      notifyError('Parameter was not saved', error);
    }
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
              <InfoCircleOutlined /> {saveHint(parameter.Version, recreate)}
            </>
          }
        >
          <Button onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="primary"
            onClick={() => void save()}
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
          if (isSubmitShortcut(event)) void save();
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
        {type && (
          <Form.Item label="Type" required>
            <Flex vertical gap="small" align="flex-start">
              <Segmented
                aria-label="Type"
                options={editableTypeOptions}
                value={type}
                onChange={setType}
                disabled={saving}
              />
              {typeChanged && (
                <TypeChangePanel
                  name={leaf}
                  from={parameter.Type ?? ''}
                  to={type}
                  strategy={strategy}
                  onStrategy={setStrategy}
                  disabled={saving}
                />
              )}
            </Flex>
          </Form.Item>
        )}
        {isSecureType(type) && (
          <Form.Item label={KMS_KEY_LABEL} required htmlFor={`${id}-kms`}>
            <KmsKeySelect
              id={`${id}-kms`}
              value={kmsKey}
              onChange={setKmsKey}
              disabled={saving}
            />
          </Form.Item>
        )}
      </Form>
    </ScrollModal>
  );
};

export default ValueEditor;
