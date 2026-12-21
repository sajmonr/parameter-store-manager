import { Button, Tooltip, Flex } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import { uiActions } from '../../state/ui';
import { useDuplicateOf } from '../../state/views';
import { plural } from '../../utils/plural';
import { DuplicateIcon } from '../form/icons';
import styles from './SelectionBar.module.css';
import NeutralBadge from '../common/NeutralBadge';

// What Duplicate will copy, or why it can't.
const duplicateTip = ({
  names,
  everyEnvironment,
  block
}: ReturnType<typeof useDuplicateOf>) => {
  if (block) return block;
  return everyEnvironment
    ? `Copies ${plural(names.length, 'parameter')}: the checked keys in every environment`
    : `Copies the ${plural(names.length, 'checked parameter')}`;
};

// The actions for the checked rows, in a small card at the end of the
// breadcrumb row while there are any. Move and Copy to environment will join
// Duplicate and Delete here.
const SelectionBar = ({ checked }: { checked: string[] }) => {
  const duplicate = useDuplicateOf(checked);
  if (!checked.length) return null;
  return (
    <NeutralBadge solid count={checked.length} overflowCount={9999}>
      <Flex
        align="center"
        gap="small"
        role="toolbar"
        aria-label="Selection"
        className={styles.bar}
      >
        <Tooltip title="Clear selection">
          <Button
            type="text"
            size="small"
            icon={<CloseOutlined />}
            aria-label="Clear selection"
            onClick={uiActions.clearChecked}
          />
        </Tooltip>
        <Tooltip title={duplicateTip(duplicate)}>
          <Button
            type="text"
            size="small"
            icon={<DuplicateIcon />}
            disabled={!!duplicate.block}
            onClick={duplicate.open}
          >
            Duplicate
          </Button>
        </Tooltip>
        <Button
          type="text"
          danger
          size="small"
          onClick={() =>
            uiActions.requestDelete({
              kind: 'selection',
              label: '',
              names: checked
            })
          }
        >
          Delete
        </Button>
      </Flex>
    </NeutralBadge>
  );
};

export default SelectionBar;
