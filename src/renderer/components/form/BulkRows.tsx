import { useState } from 'react';
import { Button, Col, Flex, Input, Row, Tooltip } from 'antd';
import {
  CloseOutlined,
  LockOutlined,
  PlusOutlined,
  UnlockOutlined
} from '@ant-design/icons';
import { DEFAULT_KMS_KEY } from '../../../shared/parameterTypes';
import { rowErrorText } from '../../utils/bulkCreate';
import type { BulkCheck, BulkRow } from '../../utils/bulkCreate';
import type { Naming } from '../../utils/naming';
import { MAX_VALUE_LENGTH } from '../../utils/parameterValue';
import HintText from '../common/HintText';
import Mono from '../common/Mono';
import { INITIAL_FOCUS } from '../common/ScrollModal';
import SectionLabel from '../common/SectionLabel';
import type { BulkRowsState } from './useBulkRows';
import styles from './BulkCreate.module.css';

// The key and value columns share the row; the two buttons are as wide as
// they are tall.
const BUTTON_COLUMN = 'none';

const lockTooltip = (secure: boolean) =>
  secure
    ? 'SecureString. Click to store it as a String.'
    : 'String. Click to encrypt it as a SecureString.';

const RowLine = ({
  row,
  index,
  error,
  failure,
  focused,
  onFocus,
  state
}: {
  row: BulkRow;
  index: number;
  error: string | null;
  // Why the last try didn't create it.
  failure: string | undefined;
  focused: boolean;
  onFocus: (focused: boolean) => void;
  state: BulkRowsState;
}) => (
  <Flex component="li" vertical gap="var(--ant-margin-xxs)">
    <Row gutter={8} wrap={false} align="middle">
      <Col flex="1">
        <Input
          className={styles.mono}
          value={row.key}
          status={error ? 'error' : undefined}
          onChange={event => state.update(row.id, { key: event.target.value })}
          aria-label={`Key ${index + 1}`}
          {...(index === 0 && INITIAL_FOCUS)}
        />
      </Col>
      <Col flex="1">
        <Input
          className={styles.mono}
          value={row.value}
          // A SecureString is masked unless it's being edited.
          type={row.secure && !focused ? 'password' : 'text'}
          maxLength={MAX_VALUE_LENGTH}
          onChange={event =>
            state.update(row.id, { value: event.target.value })
          }
          onFocus={() => onFocus(true)}
          onBlur={() => onFocus(false)}
          aria-label={`Value ${index + 1}`}
        />
      </Col>
      <Col flex={BUTTON_COLUMN}>
        <Tooltip title={lockTooltip(row.secure)}>
          <Button
            icon={row.secure ? <LockOutlined /> : <UnlockOutlined />}
            color={row.secure ? 'gold' : 'default'}
            variant="outlined"
            className={row.secure ? styles.secure : undefined}
            aria-pressed={row.secure}
            aria-label={`SecureString ${index + 1}`}
            onClick={() => state.update(row.id, { secure: !row.secure })}
          />
        </Tooltip>
      </Col>
      <Col flex={BUTTON_COLUMN}>
        <Tooltip title="Remove row">
          <Button
            type="text"
            icon={<CloseOutlined />}
            aria-label={`Remove row ${index + 1}`}
            onClick={() => state.remove(row.id)}
          />
        </Tooltip>
      </Col>
    </Row>
    {(error ?? failure) && (
      <HintText type="danger">{error ?? failure}</HintText>
    )}
  </Flex>
);

// One line per parameter: key, value, String or SecureString, and remove.
// Below them, Add row, and the KMS key once a row is a SecureString.
const BulkRows = ({
  state,
  check,
  naming,
  delimiter,
  failed
}: {
  state: BulkRowsState;
  check: BulkCheck;
  naming: Naming;
  delimiter: string;
  // The names the last try couldn't create, with why.
  failed: ReadonlyMap<string, string> | undefined;
}) => {
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const { rows } = state;
  return (
    <Flex vertical gap="small">
      <Row gutter={8} wrap={false} align="middle">
        <Col flex="1">
          <SectionLabel>Key</SectionLabel>
        </Col>
        <Col flex="1">
          <SectionLabel>Value</SectionLabel>
        </Col>
        <Col flex={BUTTON_COLUMN} className={styles.buttonColumn}>
          <Flex justify="center">
            <LockOutlined aria-label="SecureString" />
          </Flex>
        </Col>
        <Col flex={BUTTON_COLUMN} className={styles.buttonColumn} />
      </Row>
      <Flex component="ul" vertical gap="small" className={styles.rows}>
        {rows.map((row, index) => {
          const rowCheck = check.rows.get(row.id);
          const failure = rowCheck?.targets
            .map(name => failed?.get(name))
            .find(Boolean);
          return (
            <RowLine
              key={row.id}
              row={row}
              index={index}
              error={
                rowCheck?.error
                  ? rowErrorText(rowCheck.error, naming, delimiter)
                  : null
              }
              failure={failure}
              focused={focusedId === row.id}
              onFocus={focused => setFocusedId(focused ? row.id : null)}
              state={state}
            />
          );
        })}
      </Flex>
      <Button type="dashed" icon={<PlusOutlined />} block onClick={state.add}>
        Add row
      </Button>
      {rows.some(row => row.secure) && (
        <HintText>
          SecureStrings are encrypted with{' '}
          <Mono type="secondary" size="small">
            {DEFAULT_KMS_KEY}
          </Mono>
        </HintText>
      )}
    </Flex>
  );
};

export default BulkRows;
