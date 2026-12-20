import { Typography } from 'antd';
import { AppstoreOutlined, EditOutlined } from '@ant-design/icons';
import styles from './ParameterForm.module.css';

// Switches a create form between service and environment and a full path.
const ModeSwitchLink = ({
  structured,
  onClick
}: {
  structured: boolean;
  onClick: () => void;
}) => (
  <Typography.Link className={styles.switch} onClick={onClick}>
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
