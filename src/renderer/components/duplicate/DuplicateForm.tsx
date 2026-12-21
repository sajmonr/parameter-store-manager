import { useMemo, useRef, useState } from 'react';
import { Button, Flex, Form } from 'antd';
import { WarningFilled } from '@ant-design/icons';
import type { PutParameterRequest } from '../../../main/endpoints/parameters/putParameter/putParameter.contract';
import { useCopyValue, useParameters } from '../../state/parameters';
import { useLocationContext } from '../../state/settings';
import { uiActions, useUiStore } from '../../state/ui';
import { useFolderSet, useLocation } from '../../state/views';
import useEscape from '../../hooks/useEscape';
import {
  canDuplicate,
  copyRequestOf,
  defaultDestination,
  destinationErrorOf,
  destinationPathOf,
  duplicateSourceOf,
  hintOf,
  planOf,
  subtitleOf,
  summaryOf,
  titleOf,
  warningsOf
} from '../../utils/duplicate';
import type {
  Destination,
  DuplicateOrigin,
  DuplicatePlan
} from '../../utils/duplicate';
import { isSubmitShortcut } from '../../utils/keys';
import {
  DUPLICATE_LABEL_WIDTH,
  DUPLICATE_MODAL_WIDTH,
  DUPLICATE_SERVICE_SELECT_WIDTH,
  DUPLICATE_SUGGESTIONS
} from '../../utils/layout';
import { suggestionsFor } from '../../utils/naming';
import { notifySuccess } from '../../utils/notify';
import { plural } from '../../utils/plural';
import { parse, pathOf } from '../../utils/structure';
import HintText from '../common/HintText';
import Mono from '../common/Mono';
import PartialFailureAlert from '../common/PartialFailureAlert';
import ScrollModal, { ModalFooter } from '../common/ScrollModal';
import NameField from '../form/NameField';
import ServiceSelect from '../form/ServiceSelect';
import DuplicateFrom from './DuplicateFrom';
import DuplicatePreview from './DuplicatePreview';
import type { TryResult } from './DuplicatePreview';
import styles from './Duplicate.module.css';

// What the first try sent: the preview as it was, the saves, and where the
// copies went. A retry sends the failed saves again.
interface Sent {
  plan: DuplicatePlan;
  requests: PutParameterRequest[];
  place: string;
}

// Copies `names` to a new key, folder or service, each in its own
// environment. The sources are fixed when it opens, so copying a folder into
// itself doesn't copy the copies.
const DuplicateForm = ({
  names,
  origin,
  open,
  afterClose
}: {
  names: string[];
  origin: DuplicateOrigin;
  open: boolean;
  afterClose: () => void;
}) => {
  const context = useLocationContext();
  const { structure, delimiter } = context;
  const location = useLocation();
  const { byName, loading } = useParameters();
  const folders = useFolderSet();
  const [source] = useState(() => duplicateSourceOf(names, origin, context));
  const structured = source.mode === 'structured';
  const [destination, setDestination] = useState<Destination>(() => ({
    service: source.service,
    text: defaultDestination(source, delimiter)
  }));
  const save = useCopyValue();
  const submitting = save.isPending;
  const [sent, setSent] = useState<Sent | null>(null);
  const [result, setResult] = useState<TryResult | null>(null);

  const error = destinationErrorOf(destination, source, context);
  const live = useMemo(
    () =>
      planOf({
        source,
        destination,
        valid: !error,
        byName,
        loading,
        ctx: context
      }),
    [source, destination, error, byName, loading, context]
  );
  // From the first try on, the preview stays as it was sent.
  const plan = sent?.plan ?? live;
  const locked = submitting || !!sent;
  const failedCount = result?.failed.size ?? 0;
  const ready = locked
    ? !submitting && failedCount > 0
    : canDuplicate(live, !error);

  const suggestions = suggestionsFor(
    destination.text,
    {
      mode: source.mode,
      service: destination.service,
      envs: [],
      key: destination.text,
      path: destination.text
    },
    folders,
    context
  ).slice(0, DUPLICATE_SUGGESTIONS);

  const close = () => {
    if (!submitting) uiActions.closeDuplicate();
  };
  useEscape(close, open);

  // Opens the copy in the environment on screen, or the first one.
  const finish = ({ requests, place }: Sent) => {
    notifySuccess(`Duplicated ${plural(requests.length, 'parameter')}`, {
      description: `to ${place}`
    });
    uiActions.closeDuplicate();
    uiActions.clearChecked();
    const env = 'env' in location ? location.env : null;
    const shown =
      requests.find(
        ({ name }) => parse(name, structure, delimiter)?.env === env
      ) ?? requests[0]!;
    uiActions.showCreatedParameter(shown.name);
  };

  // A second ⌘↵ or click can come before the button shows it's busy.
  const sending = useRef(false);
  // A settings change can close the dialog while a try runs; what it
  // returns then is for a dialog that is gone. Its request holds these
  // names until then.
  const isOpen = () => useUiStore.getState().duplicateRequest?.names === names;

  const onSubmit = async () => {
    if (!ready || sending.current) return;
    sending.current = true;
    const next: Sent = sent ?? {
      plan: live,
      requests: live.copies.map(copyRequestOf),
      place: destinationPathOf(source, destination, live.copyEnvs, context)
    };
    setSent(next);
    const requests = result
      ? next.requests.filter(({ name }) => result.failed.has(name))
      : next.requests;
    const { copied, failed } = await save
      .mutateAsync({ requests })
      .finally(() => {
        sending.current = false;
      });
    if (!isOpen()) return;
    const done = new Set([...(result?.done ?? []), ...copied]);
    if (failed.size) setResult({ done, failed });
    else finish(next);
  };

  // A folder gets its trailing delimiter when the field is left.
  const onFieldFocus = (focused: boolean) => {
    const { text } = destination;
    if (
      !focused &&
      !error &&
      !source.single &&
      text &&
      !text.endsWith(delimiter)
    ) {
      setDestination({ ...destination, text: text + delimiter });
    }
  };

  const prefix =
    structured &&
    pathOf(
      source.envs.length === 1 ? source.envs[0]! : '{environment}',
      destination.service,
      '',
      structure,
      delimiter
    );
  const count = plan.copies.length;
  let label = count ? `Duplicate ${plural(count, 'parameter')}` : 'Duplicate';
  if (failedCount) label = 'Retry failed';
  const warnings = warningsOf(plan, destination.service);
  const fieldLabel = source.single ? (structured ? 'Key' : 'Path') : 'Folder';

  return (
    <ScrollModal
      open={open}
      afterClose={afterClose}
      width={DUPLICATE_MODAL_WIDTH}
      title={
        // ScrollModal's subtitle is a name, in the code font.
        <Flex vertical>
          {titleOf(source, origin)}
          <HintText className={styles.subtitle}>{subtitleOf(source)}</HintText>
        </Flex>
      }
      closable={!submitting}
      mask={{ closable: false }}
      onCancel={close}
      // ⌘↵ duplicates from anywhere in the dialog.
      modalRender={dialog => (
        <div
          onKeyDown={event => {
            if (!isSubmitShortcut(event)) return;
            event.preventDefault();
            void onSubmit();
          }}
        >
          {dialog}
        </div>
      )}
      footer={
        <ModalFooter hint={summaryOf(plan, source.mode)}>
          <Button onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="primary"
            disabled={!ready}
            loading={submitting}
            onClick={() => void onSubmit()}
          >
            {label}
          </Button>
        </ModalFooter>
      }
    >
      <Form
        layout="horizontal"
        component="div"
        disabled={locked}
        labelCol={{ flex: `${DUPLICATE_LABEL_WIDTH}px` }}
        labelAlign="left"
        colon={false}
      >
        <Form.Item label="From">
          <DuplicateFrom source={source} />
        </Form.Item>
        {structured && (
          <Form.Item label="To">
            <ServiceSelect
              value={destination.service}
              onChange={service => setDestination({ ...destination, service })}
              style={{ width: DUPLICATE_SERVICE_SELECT_WIDTH }}
            />
          </Form.Item>
        )}
        <Form.Item
          label={structured ? ' ' : 'To'}
          validateStatus={error && !error.muted ? 'error' : undefined}
          help={error?.text}
          extra={error ? undefined : hintOf(source)}
        >
          <Flex align="center" gap="small">
            {prefix && (
              <Mono type="secondary" className={styles.prefix}>
                {prefix}
              </Mono>
            )}
            <div className={styles.grow}>
              <NameField
                value={destination.text}
                onChange={text => setDestination({ ...destination, text })}
                suggestions={suggestions}
                error={!!error && !error.muted}
                onFocusChange={onFieldFocus}
                initialFocus
                compact
                aria-label={fieldLabel}
              />
            </div>
          </Flex>
        </Form.Item>
      </Form>
      <DuplicatePreview
        plan={plan}
        service={destination.service}
        structured={structured}
        result={result}
      />
      {warnings.length > 0 && (
        <Flex vertical gap="var(--ant-margin-xxs)" className={styles.warnings}>
          {warnings.map(warning => (
            <HintText key={warning} type="warning">
              <WarningFilled /> {warning}
            </HintText>
          ))}
        </Flex>
      )}
      {failedCount > 0 && sent && (
        <PartialFailureAlert
          verb="Duplicated"
          done={sent.requests.length - failedCount}
          total={sent.requests.length}
          className={styles.alert}
        />
      )}
    </ScrollModal>
  );
};

export default DuplicateForm;
