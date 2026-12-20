import { useMemo, useState } from 'react';
import { Button, Flex, Form, Typography } from 'antd';
import {
  PARAMETER_TYPE,
  DEFAULT_KMS_KEY
} from '../../../shared/parameterTypes';
import { useLocationContext } from '../../state/settings';
import { uiActions } from '../../state/ui';
import { useLocation, useNameSet } from '../../state/views';
import useEscape from '../../hooks/useEscape';
import {
  checkRows,
  folderErrorOf,
  footerHintOf,
  placePathOf,
  readyTargets
} from '../../utils/bulkCreate';
import { isSubmitShortcut, submitShortcutLabel } from '../../utils/keys';
import { BULK_CREATE_MODAL_WIDTH } from '../../utils/layout';
import { initialNaming } from '../../utils/naming';
import type { Naming } from '../../utils/naming';
import { notifySuccess } from '../../utils/notify';
import { plural } from '../../utils/plural';
import HintText from '../common/HintText';
import PartialFailureAlert from '../common/PartialFailureAlert';
import ScrollModal, { ModalFooter } from '../common/ScrollModal';
import BulkPlaceFields from './BulkPlaceFields';
import BulkRows from './BulkRows';
import useBulkRows from './useBulkRows';
import useCreateSubmit from './useCreateSubmit';
import styles from './BulkCreate.module.css';

// Create multiple: a place picked once, and a key and value per row. Every
// row is created in every selected environment with the same value, no
// description and the default KMS key. `start` is a sidebar node's place;
// without it the form starts at the location.
const BulkCreateForm = ({
  start,
  open,
  afterClose
}: {
  start: Naming | null;
  open: boolean;
  afterClose: () => void;
}) => {
  const context = useLocationContext();
  const { delimiter } = context;
  const location = useLocation();
  const existing = useNameSet();
  const [naming, setNaming] = useState<Naming>(
    () => start ?? initialNaming(location, context, null)
  );
  const rowsState = useBulkRows();
  const { rows } = rowsState;
  // A failure stays in the dialog, marked on its row, even for one name.
  const { submit, submitting, outcome, created } = useCreateSubmit({
    notifySingle: false
  });

  const check = useMemo(
    () => checkRows(rows, naming, context, existing, created),
    [rows, naming, context, existing, created]
  );
  const targets = readyTargets(rows, check);
  const structured = naming.mode === 'structured';
  const envCount = structured ? naming.envs.length : 1;
  const failed = targets.filter(({ name }) => outcome?.failed.has(name));
  const pending = targets.filter(({ name }) => !created.has(name));
  const ready =
    !folderErrorOf(naming, delimiter) &&
    (!structured || (!!naming.service && envCount > 0)) &&
    check.filled > 0 &&
    !check.errors &&
    !check.noValue &&
    pending.length > 0;
  // After a partial failure the place and rows stay as they were sent, so a
  // retry creates the rest with the same values and types.
  const locked = !!outcome;
  const hint = locked
    ? { text: 'Retry to create the rest, or cancel.', danger: false }
    : footerHintOf(check, envCount, submitShortcutLabel);

  const close = () => {
    if (!submitting) uiActions.closeBulkCreate();
  };
  useEscape(close, open);

  // Opens the first created parameter.
  const finish = () => {
    notifySuccess(`Created ${plural(targets.length, 'parameter')}`, {
      description: `under ${placePathOf(naming, context)}`
    });
    uiActions.closeBulkCreate();
    uiActions.showCreatedParameter(targets[0]!.name);
  };

  const onSubmit = () => {
    if (!ready || submitting) return;
    submit(
      targets.map(({ name, row }) => ({
        name,
        type: row.secure ? PARAMETER_TYPE.SecureString : PARAMETER_TYPE.String,
        value: row.value,
        description: '',
        kmsKey: DEFAULT_KMS_KEY
      })),
      finish
    );
  };

  let label = 'Create parameters';
  if (failed.length) label = 'Retry failed';
  else if (ready) label = `Create ${plural(targets.length, 'parameter')}`;

  return (
    <ScrollModal
      open={open}
      afterClose={afterClose}
      width={BULK_CREATE_MODAL_WIDTH}
      title={
        // ScrollModal's subtitle is a name, in the code font.
        <Flex vertical>
          Create multiple parameters
          <HintText>One folder, one row per parameter.</HintText>
        </Flex>
      }
      closable={!submitting}
      // A click outside doesn't drop the draft.
      mask={{ closable: false }}
      onCancel={close}
      // ⌘↵ creates from anywhere in the dialog, the footer's buttons
      // included, instead of pressing the focused one.
      modalRender={dialog => (
        <div
          onKeyDown={event => {
            if (!isSubmitShortcut(event)) return;
            event.preventDefault();
            onSubmit();
          }}
        >
          {dialog}
        </div>
      )}
      footer={
        <ModalFooter
          hint={
            hint.danger ? (
              <Typography.Text type="danger">{hint.text}</Typography.Text>
            ) : (
              hint.text
            )
          }
        >
          <Button onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="primary"
            disabled={!ready}
            loading={submitting}
            onClick={onSubmit}
          >
            {label}
          </Button>
        </ModalFooter>
      }
    >
      <Form layout="vertical" component="div" disabled={locked}>
        <BulkPlaceFields naming={naming} onChange={setNaming} locked={locked} />
        <BulkRows
          state={rowsState}
          check={check}
          naming={naming}
          delimiter={delimiter}
          failed={outcome?.failed}
        />
        {failed.length > 0 && (
          <PartialFailureAlert
            verb="Created"
            done={targets.length - failed.length}
            total={targets.length}
            className={styles.alert}
          />
        )}
      </Form>
    </ScrollModal>
  );
};

export default BulkCreateForm;
