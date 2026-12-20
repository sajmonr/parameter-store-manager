import type { CSSProperties } from 'react';
import { Select } from 'antd';
import { AppstoreOutlined } from '@ant-design/icons';
import { useLocationContext } from '../../state/settings';
import styles from './ParameterForm.module.css';

// The services a new parameter can go under: those with environments.
const ServiceSelect = ({
  value,
  onChange,
  style
}: {
  value: string;
  onChange: (service: string) => void;
  style?: CSSProperties;
}) => {
  const { structure } = useLocationContext();
  const services = structure.services.filter(s => s.environments.length);
  return (
    <Select
      className={styles.mono}
      style={style}
      value={value}
      onChange={onChange}
      options={services.map(s => ({ value: s.segment, label: s.segment }))}
      prefix={<AppstoreOutlined />}
      aria-label="Service"
    />
  );
};

export default ServiceSelect;
