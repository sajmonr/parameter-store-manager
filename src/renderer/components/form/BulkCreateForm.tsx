import { useMemo, useState } from 'react';
import { Button, Flex, Form } from 'antd';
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
  readyTargets,
  rowErrorText,
  rowFailureText
} from '../../utils/bulkCreate';
import { isSubmitShortcut, submitShortcutLabel } from '../../utils/keys';
import { KMS_KEY_LABEL } from '../../utils/labels';
import { BULK_CREATE_MODAL_WIDTH } from '../../utils/layout';
import { initialNaming, reconcileNaming } from '../../utils/naming';
import type { Naming } from '../../utils/naming';
import { notifySuccess } from '../../utils/notify';
import { plural } from '../../utils/plural';
import HintText from '../common/HintText';
import PartialFailureAlert from '../common/PartialFailureAlert';
import ScrollModal, { ModalFooter } from '../common/ScrollModal';
import BulkPlaceFields from './BulkPlaceFields';
import BulkRows from './BulkRows';
import KmsKeySelect from './KmsKeySelect';
import useBulkRows from './useBulkRows';
import useCreateSubmit from './useCreateSubmit';
import type { CreateRequest } from './useCreateSubmit';
import styles from './BulkCreate.module.css';

// What a try sent: each request with the row it came from, and where the
// keys went.
interface Sent {
  requests: (CreateRequest & { rowId: number })[];
  place: string;
}

const NO_FAILURES: ReadonlyMap<string, string> = new Map();

// Create multiple: a place picked once, and a key and value per row. Every
// row is created in every selected environment with the same value and no
// description; every SecureString uses the one KMS key picked below the
// rows. `start` is a sidebar node's place;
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
  const [draft, setNaming] = useState<Naming>(
    () => start ?? initialNaming(location, context, null)
  );
  // The settings can change while the dialog is open or hidden.
  const naming = useMemo(
    () => reconcileNaming(draft, context),
    [draft, context]
  );
  const rowsState = useBulkRows();
  const { rows } = rowsState;
  // A failure stays in the dialog, marked on its row, even for one name.
  const { submit, submitting, outcome, created } = useCreateSubmit({
    notifySingle: false
  });
  const [sent, setSent] = useState<Sent | null>(null);
  // The one key every SecureString in the list is encrypted with.
  const [kmsKey, setKmsKey] = useState(DEFAULT_KMS_KEY);
  const anySecure = rows.some(row => row.secure);
  const failures = outcome?.failed ?? NO_FAILURES;

  // From the first create until the dialog closes, nothing can change what
  // was sent, so a retry creates the rest with the same values and types,
  // whatever a refresh brings in meanwhile.
  const locked = submitting || !!outcome;

  const check = useMemo(
    () => checkRows(rows, naming, context, existing, created),
    [rows, naming, context, existing, created]
  );
  const targets = readyTargets(rows, check);
  const structured = naming.mode === 'structured';
  const envCount = structured ? naming.envs.length : 1;
  const failedCount =
    sent?.requests.filter(({ name }) => failures.has(name)).length ?? 0;
  const ready = locked
    ? !submitting && failedCount > 0
    : !folderErrorOf(naming, delimiter) &&
      (!structured || (!!naming.service && envCount > 0)) &&
      check.filled > 0 &&
      !check.errors &&
      !check.noValue;
  const hint = outcome
    ? { text: 'Retry to create the rest, or cancel.', danger: false }
    : footerHintOf(check, envCount, submitShortcutLabel);

  // Under each row: what's wrong with it, or, once sent, why it failed.
  const messages = new Map<number, string>();
  rows.forEach(row => {
    let message: string | null = null;
    if (sent) {
      const names = sent.requests
        .filter(request => request.rowId === row.id)
        .map(request => request.name);
      message = rowFailureText(names, failures, context);
    } else {
      const error = check.rows.get(row.id)?.error;
      message = error ? rowErrorText(error, naming, delimiter) : null;
    }
    if (message) messages.set(row.id, message);
  });

  const close = () => {
    if (!submitting) uiActions.closeBulkCreate();
  };
  useEscape(close, open);

  // Opens the first created parameter.
  const finish = ({ requests, place }: Sent) => {
    notifySuccess(`Created ${plural(requests.length, 'parameter')}`, {
      description: `under ${place}`
    });
    uiActions.closeBulkCreate();
    uiActions.showCreatedParameter(requests[0]!.name);
  };

  const onSubmit = () => {
    if (!ready || submitting) return;
    const next: Sent = sent ?? {
      requests: targets.map(({ name, row }) => ({
        rowId: row.id,
        name,
        type: row.secure ? PARAMETER_TYPE.SecureString : PARAMETER_TYPE.String,
        value: row.value,
        description: '',
        kmsKey
      })),
      place: placePathOf(naming, context)
    };
    setSent(next);
    submit(
      next.requests.map(({ rowId: _rowId, ...request }) => request),
      () => finish(next)
    );
  };

  let label = 'Create parameters';
  if (failedCount) label = 'Retry failed';
  else if (sent) label = `Create ${plural(sent.requests.length, 'parameter')}`;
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
          <HintText className={styles.subtitle}>
            One folder, one row per parameter.
          </HintText>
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
          hint={hint.text}
          hintType={hint.danger ? 'danger' : undefined}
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
        <BulkRows state={rowsState} messages={messages} />
        {anySecure && (
          <Form.Item
            label={KMS_KEY_LABEL}
            required
            extra="Encrypts every SecureString in the list."
            className={styles.kms}
          >
            <KmsKeySelect
              value={kmsKey}
              onChange={setKmsKey}
              aria-label={KMS_KEY_LABEL}
            />
          </Form.Item>
        )}
        {failedCount > 0 && sent && (
          <PartialFailureAlert
            verb="Created"
            done={sent.requests.length - failedCount}
            total={sent.requests.length}
            className={styles.alert}
          />
        )}
      </Form>
    </ScrollModal>
  );
};

export default BulkCreateForm;
