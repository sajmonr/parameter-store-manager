import { useState } from 'react';
import { Button, Col, Flex, Form, Input, Row, Tooltip, theme } from 'antd';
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
  focused,
  onFocus,
  state,
  gutter
}: {
  row: BulkRow;
  index: number;
  // What's wrong with the row, or why the last try didn't create it.
  error: string | null;
  focused: boolean;
  onFocus: (focused: boolean) => void;
  state: BulkRowsState;
  gutter: number;
}) => (
  <li>
    <Row gutter={gutter} wrap={false} align="top">
      <Col flex="1">
        {/* The message goes under the key, whose border turns red. */}
        <Form.Item
          validateStatus={error ? 'error' : undefined}
          help={error ?? undefined}
          className={styles.rowItem}
        >
          <Input
            className={styles.mono}
            value={row.key}
            onChange={event =>
              state.update(row.id, { key: event.target.value })
            }
            aria-label={`Key ${index + 1}`}
            {...(index === 0 && INITIAL_FOCUS)}
          />
        </Form.Item>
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
  </li>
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
  const { token } = theme.useToken();
  const gutter = token.marginXS;
  const { rows } = state;
  return (
    <Flex vertical gap="small">
      <Row gutter={gutter} wrap={false} align="middle">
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
                  : (failure ?? null)
              }
              focused={focusedId === row.id}
              onFocus={focused => setFocusedId(focused ? row.id : null)}
              state={state}
              gutter={gutter}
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
