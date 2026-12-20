import { useState } from 'react';
import { Button, Dropdown, Flex, Space } from 'antd';
import { DownOutlined, PlusOutlined } from '@ant-design/icons';
import { uiActions } from '../../state/ui';
import useEscape from '../../hooks/useEscape';
import HintText from '../common/HintText';
import { CreateMultipleIcon } from '../form/icons';

// New parameter, with the other ways to create in a menu on its chevron.
const NewParameterButton = () => {
  const [open, setOpen] = useState(false);
  // Esc closes the menu, not what's behind it.
  useEscape(() => setOpen(false), open);

  return (
    <Space.Compact>
      <Button
        type="primary"
        icon={<PlusOutlined />}
        onClick={() => uiActions.openNewParameter()}
      >
        New parameter
      </Button>
      <Dropdown
        trigger={['click']}
        placement="bottomRight"
        open={open}
        onOpenChange={setOpen}
        menu={{
          items: [
            {
              key: 'bulk',
              icon: <CreateMultipleIcon />,
              label: (
                <Flex vertical>
                  Create multiple
                  <HintText>Several keys and values in one folder</HintText>
                </Flex>
              )
            }
          ],
          onClick: () => {
            setOpen(false);
            uiActions.openBulkCreate();
          }
        }}
      >
        <Button
          type="primary"
          icon={<DownOutlined />}
          aria-label="More ways to create"
        />
      </Dropdown>
    </Space.Compact>
  );
};

export default NewParameterButton;
