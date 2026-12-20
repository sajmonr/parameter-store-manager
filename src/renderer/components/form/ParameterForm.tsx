import { useId, useState } from 'react';
import { Form } from 'antd';
import { useLocationContext } from '../../state/settings';
import { uiActions } from '../../state/ui';
import type { NewParameterPrefill } from '../../state/ui';
import useEscape from '../../hooks/useEscape';
import { isSubmitShortcut } from '../../utils/keys';
import { FORM_MODAL_WIDTH } from '../../utils/layout';
import { notifySuccess } from '../../utils/notify';
import { isValueValid } from '../../utils/parameterValue';
import PartialFailureAlert from '../common/PartialFailureAlert';
import ScrollModal from '../common/ScrollModal';
import CreatePreview from './CreatePreview';
import FormFooter from './FormFooter';
import NamingFields from './NamingFields';
import ParameterFields, { initialValuesOf } from './ParameterFields';
import type { FormValues } from './ParameterFields';
import useCreateSubmit from './useCreateSubmit';
import useNaming from './useNaming';
import styles from './ParameterForm.module.css';

// The dialog that creates a parameter, or the same key in several
// environments of a service. `prefill` comes from Duplicate or from setting a
// missing value; without it the form starts at the location.
const ParameterForm = ({
  prefill,
  open,
  afterClose
}: {
  prefill: NewParameterPrefill | null;
  open: boolean;
  afterClose: () => void;
}) => {
  const [form] = Form.useForm<FormValues>();
  const formId = useId();
  const { delimiter } = useLocationContext();
  const { submit, submitting, outcome, created, clearOutcome } =
    useCreateSubmit();
  const naming = useNaming(prefill, created, outcome?.failed, clearOutcome);
  const { targets, pending, rows } = naming;

  const [initialValues] = useState(() => initialValuesOf(prefill));
  // useWatch is undefined until the form mounts.
  const value = Form.useWatch('value', form) ?? initialValues.value;
  const type = Form.useWatch('type', form) ?? initialValues.type;

  const ready =
    targets.length > 0 &&
    !naming.blocked &&
    !!pending.length &&
    isValueValid(value);
  const failed = outcome?.failed.size ?? 0;

  const close = () => {
    if (!submitting) uiActions.closeNewParameter();
  };
  useEscape(close, open);

  // Opens the first created parameter.
  const finish = () => {
    if (targets.length > 1) {
      notifySuccess(`Created in ${targets.length} environments`, {
        description: naming.naming.key
      });
    } else {
      notifySuccess('Parameter created', { description: targets[0] });
    }
    uiActions.closeNewParameter();
    uiActions.showCreatedParameter(targets[0]!);
  };

  const onSubmit = () => {
    if (!ready || submitting) return;
    const values = form.getFieldsValue();
    submit(
      targets.map(name => ({ name, ...values })),
      finish
    );
  };

  return (
    <ScrollModal
      open={open}
      afterClose={afterClose}
      width={FORM_MODAL_WIDTH}
      title={prefill?.source ? 'Duplicate parameter' : 'New parameter'}
      closable={!submitting}
      // A click outside doesn't drop the draft.
      mask={{ closable: false }}
      onCancel={close}
      footer={
        <FormFooter
          formId={formId}
          targets={targets.length}
          failed={failed}
          ready={ready}
          submitting={submitting}
          onCancel={close}
        />
      }
    >
      <Form
        id={formId}
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onKeyDown={event => {
          if (isSubmitShortcut(event)) onSubmit();
        }}
        onFinish={onSubmit}
      >
        <NamingFields naming={naming} />
        {rows.length > 0 && <CreatePreview rows={rows} delimiter={delimiter} />}
        <ParameterFields
          type={type}
          several={targets.length > 1}
          focusValue={prefill?.focusValue}
        />
        {failed > 0 && (
          <PartialFailureAlert
            verb="Created"
            done={targets.length - failed}
            total={targets.length}
            className={styles.alert}
          />
        )}
      </Form>
    </ScrollModal>
  );
};

export default ParameterForm;
