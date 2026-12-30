import { Button, Flex, theme, Tooltip } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import { uiActions } from '../../state/ui';
import { useDuplicateOf } from '../../state/views';
import { selectionTipOf } from '../../utils/duplicate';
import { DuplicateIcon } from '../form/icons';
import styles from './SelectionBar.module.css';
import NeutralBadge from '../common/NeutralBadge';

// The checked rows' actions, with their count on its corner, in a bar
// floating over the top of the table while there are any. Move and Copy to
// environment will join Duplicate and Delete here.
const SelectionBar = ({ checked }: { checked: string[] }) => {
  const duplicate = useDuplicateOf(checked);
  const { token } = theme.useToken();
  if (!checked.length) return null;
  return (
    <NeutralBadge
      solid
      count={checked.length}
      overflowCount={9999}
      // Pulled in onto the pill's rounded corner.
      offset={[-token.marginXS, token.marginXXS]}
      className={styles.float}
    >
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
            shape="circle"
            icon={<CloseOutlined />}
            aria-label="Clear selection"
            onClick={uiActions.clearChecked}
          />
        </Tooltip>
        <Tooltip
          title={selectionTipOf({
            ...duplicate,
            count: duplicate.names.length
          })}
        >
          {/* A disabled button gets no hover, so the tooltip, which says
            why, goes on a wrapper. */}
          <span>
            <Button
              type="text"
              shape="round"
              icon={<DuplicateIcon />}
              disabled={!!duplicate.block}
              onClick={duplicate.open}
            >
              Duplicate
            </Button>
          </span>
        </Tooltip>
        <Button
          type="text"
          danger
          shape="round"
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
