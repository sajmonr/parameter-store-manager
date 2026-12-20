import { Flex, Typography } from 'antd';
import type { StructureEnvironment } from '../../../shared/structure';
import styles from './ParameterForm.module.css';

// The Environments field's label, with Select all or Clear on its right
// when the service has more than one.
const EnvironmentsLabel = ({
  environments,
  selected,
  onChange,
  disabled = false
}: {
  environments: StructureEnvironment[];
  selected: string[];
  onChange: (envs: string[]) => void;
  disabled?: boolean;
}) => {
  const all = selected.length === environments.length;
  return (
    <Flex
      component="span"
      align="baseline"
      justify="space-between"
      gap="var(--ant-margin-sm)"
      className={styles.labelRow}
    >
      Environments
      {environments.length > 1 && (
        <Typography.Link
          className={styles.labelAction}
          disabled={disabled}
          onClick={() => onChange(all ? [] : environments.map(e => e.segment))}
        >
          {all ? 'Clear' : 'Select all'}
        </Typography.Link>
      )}
    </Flex>
  );
};

export default EnvironmentsLabel;
