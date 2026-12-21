import { Table, Tag, Tooltip, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import {
  CheckCircleFilled,
  CloseCircleFilled,
  SwapOutlined
} from '@ant-design/icons';
import { useLocationContext } from '../../state/settings';
import { skipReasonText } from '../../utils/duplicate';
import type { DuplicatePlan, PlanCell, PlanRow } from '../../utils/duplicate';
import { DUPLICATE_STATUS_COLUMN_WIDTH } from '../../utils/layout';
import { breakable } from '../../utils/paths';
import { environmentColor } from '../../utils/structure';
import EnvironmentLabel from '../common/EnvironmentLabel';
import MetaText from '../common/MetaText';
import Mono from '../common/Mono';
import SecureLockIcon from '../common/SecureLockIcon';

// What happened to the copies a try sent: the ones that were saved, and
// why the others weren't.
export interface TryResult {
  done: ReadonlySet<string>;
  failed: ReadonlyMap<string, string>;
}

const OVERWRITES = 'Already exists and will be overwritten.';

const Cell = ({
  cell,
  env,
  service,
  result
}: {
  cell: PlanCell;
  env: string;
  service: string;
  result: TryResult | null;
}) => {
  const { status, target } = cell;
  const error = target ? result?.failed.get(target) : undefined;
  if (error) {
    return (
      <Tooltip title={error}>
        <Tag color="error" icon={<CloseCircleFilled />}>
          Failed
        </Tag>
      </Tooltip>
    );
  }
  if (target && result?.done.has(target)) {
    return (
      <Tag color="success" icon={<CheckCircleFilled />}>
        Copied
      </Tag>
    );
  }
  switch (status.kind) {
    case 'new':
      return <Tag color="success">New</Tag>;
    case 'overwrite': {
      const { typeChange } = status;
      return (
        <Tooltip
          title={
            typeChange
              ? `${OVERWRITES} Its type changes from ${typeChange.from} to ${typeChange.to}.`
              : OVERWRITES
          }
        >
          <Tag color="warning" icon={typeChange && <SwapOutlined />}>
            Overwrites
          </Tag>
        </Tooltip>
      );
    }
    case 'skip':
      return (
        <Tooltip title={skipReasonText(status.reason, env, service)}>
          <Tag>Not copied</Tag>
        </Tooltip>
      );
    case 'loading':
      return (
        <Tooltip title="Still loading">
          <MetaText aria-label="Still loading">…</MetaText>
        </Tooltip>
      );
    case 'pending':
      return <MetaText>…</MetaText>;
    default:
      return <MetaText aria-label="Not a source">—</MetaText>;
  }
};

// One row per key, with what happens to it in each environment: read-only.
const DuplicatePreview = ({
  plan,
  service,
  structured,
  result
}: {
  plan: DuplicatePlan;
  // The target service, for why an environment is missing.
  service: string;
  structured: boolean;
  result: TryResult | null;
}) => {
  const { structure, delimiter } = useLocationContext();
  const columns: TableColumnsType<PlanRow> = [
    {
      key: 'key',
      title: structured ? 'Key' : 'Path',
      render: (_, row) => (
        <Mono>
          <MetaText tone="tertiary" style={{ font: 'inherit' }}>
            {breakable(row.folder, delimiter)}
          </MetaText>
          {breakable(row.rest, delimiter)}
          {row.secure && (
            <>
              {' '}
              <SecureLockIcon />
            </>
          )}
        </Mono>
      )
    },
    ...plan.columns.map(env => ({
      key: env || 'status',
      width: DUPLICATE_STATUS_COLUMN_WIDTH,
      title: structured ? (
        <Typography.Text disabled={plan.missing.includes(env)}>
          <EnvironmentLabel
            color={environmentColor(structure, env)}
            name={env}
            ellipsis
          />
        </Typography.Text>
      ) : (
        'Status'
      ),
      render: (_: unknown, row: PlanRow) => (
        <Cell
          cell={row.cells.get(env)!}
          env={env}
          service={service}
          result={result}
        />
      )
    }))
  ];
  return (
    <Table
      size="small"
      rowKey="key"
      columns={columns}
      dataSource={plan.rows}
      pagination={false}
      // Many environments scroll sideways instead of squeezing the keys.
      scroll={{ x: 'max-content' }}
      aria-label="Preview"
    />
  );
};

export default DuplicatePreview;
