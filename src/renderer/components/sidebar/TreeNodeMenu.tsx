import { useState } from 'react';
import type { ReactNode } from 'react';
import { Dropdown, Flex, Tooltip } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { useLocationContext } from '../../state/settings';
import { uiActions } from '../../state/ui';
import { useMatcher } from '../../state/views';
import { isServiceLocation, treePathOf } from '../../utils/location';
import { duplicateBlockOf } from '../../utils/duplicate';
import { namingAtNode } from '../../utils/naming';
import { environmentsOfNames } from '../../utils/structure';
import type { Location } from '../../utils/location';
import useEscape from '../../hooks/useEscape';
import Mono from '../common/Mono';
import styles from './FolderTree.module.css';
import { CountText } from '../common/MetaText';
import { CreateMultipleIcon, DuplicateIcon } from '../form/icons';

interface TreeNodeMenuProps {
  // Where the node goes; its tree is everything listed there.
  location: Location;
  // Shown when the location has no path of its own, like Other paths.
  label: string;
  // See views.useTreeNames.
  treeNames: (location: Location) => string[];
  children: ReactNode;
}

// A sidebar node's right-click menu, at the cursor: its path, creating at
// the node, duplicating and deleting its tree. A Services node's tree is in every
// environment, so it shows its folder within the service (or the service's
// name) and the delete dialog lists the environments.
const TreeNodeMenu = ({
  location,
  label,
  treeNames,
  children
}: TreeNodeMenuProps) => {
  const context = useLocationContext();
  const { query } = useMatcher();
  const [open, setOpen] = useState(false);
  // Esc closes the menu, not the pane behind it.
  useEscape(() => setOpen(false), open);

  const path = treePathOf(location, context) || label;
  // Counted only while open: a tree has many nodes.
  const names = open ? treeNames(location) : [];
  const duplicateBlock = duplicateBlockOf(names, location, context);

  const requestDelete = () =>
    uiActions.requestDelete({
      kind: 'tree',
      label: path,
      names,
      filtered: !!query,
      ...(isServiceLocation(location) && {
        environments: environmentsOfNames(
          names,
          context.structure,
          context.delimiter
        )
      })
    });

  return (
    <Dropdown
      trigger={['contextMenu']}
      open={open}
      onOpenChange={setOpen}
      styles={{ root: { maxWidth: 360 } }}
      // React events bubble out of the popup's portal to the tree node, which
      // would go to the node on any click in the menu.
      popupRender={menu => (
        <div onClick={event => event.stopPropagation()}>{menu}</div>
      )}
      menu={{
        items: [
          {
            type: 'group',
            key: 'path',
            // Faint, and set off by a divider, so it reads as the menu's
            // title rather than an action.
            label: (
              <Mono size="small" type="secondary" className={styles.menuPath}>
                {path}
              </Mono>
            )
          },
          { type: 'divider' },
          {
            key: 'create',
            icon: <PlusOutlined />,
            label: 'Create parameter'
          },
          {
            key: 'bulk',
            icon: <CreateMultipleIcon />,
            label: 'Create multiple'
          },
          {
            key: 'duplicate',
            icon: <DuplicateIcon />,
            disabled: !!duplicateBlock,
            label: (
              <Tooltip
                // Nothing to say about an empty node.
                title={names.length ? duplicateBlock : null}
                placement="right"
              >
                <Flex component="span" justify="space-between" gap="middle">
                  Duplicate folder
                  <CountText count={names.length} />
                </Flex>
              </Tooltip>
            )
          },
          { type: 'divider' },
          {
            key: 'delete',
            danger: true,
            icon: <DeleteOutlined />,
            disabled: !names.length,
            label: (
              <Flex component="span" justify="space-between" gap="middle">
                Delete tree
                <CountText count={names.length} />
              </Flex>
            )
          }
        ],
        onClick: ({ key }) => {
          setOpen(false);
          switch (key) {
            case 'create':
              uiActions.openNewParameter({
                naming: namingAtNode(location, context)
              });
              break;
            case 'bulk':
              uiActions.openBulkCreate(namingAtNode(location, context));
              break;
            case 'duplicate':
              uiActions.openDuplicate(names, {
                location,
                node: true,
                filtered: !!query,
                label: path
              });
              break;
            default:
              requestDelete();
          }
        }
      }}
    >
      {children}
    </Dropdown>
  );
};

export default TreeNodeMenu;
