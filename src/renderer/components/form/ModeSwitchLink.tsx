import { Typography } from 'antd';
import { AppstoreOutlined, EditOutlined } from '@ant-design/icons';
import styles from './ParameterForm.module.css';

// Switches a create form between service and environment and a full path.
const ModeSwitchLink = ({
  structured,
  onClick,
  disabled = false
}: {
  structured: boolean;
  onClick: () => void;
  disabled?: boolean;
}) => (
  <Typography.Link
    className={styles.switch}
    onClick={onClick}
    disabled={disabled}
  >
    {structured ? (
      <>
        <EditOutlined /> Use a custom path
      </>
    ) : (
      <>
        <AppstoreOutlined /> Use service and environment
      </>
    )}
  </Typography.Link>
);

export default ModeSwitchLink;
