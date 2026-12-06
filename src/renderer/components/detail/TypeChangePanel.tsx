import { Flex, Radio, Typography } from 'antd';
import { ExclamationCircleFilled, WarningFilled } from '@ant-design/icons';
import type { EditableParameterType } from '../../../shared/parameterTypes';
import {
  typeChangeLabel,
  typeChangeStrategies,
  typeChangeWarnings
} from '../../utils/typeChange';
import type { TypeChangeStrategy } from '../../utils/typeChange';
import HintText from '../common/HintText';
import styles from './TypeChangePanel.module.css';

interface TypeChangePanelProps {
  // The parameter's short name and current type.
  name: string;
  from: string;
  to: EditableParameterType;
  strategy: TypeChangeStrategy;
  onStrategy: (strategy: TypeChangeStrategy) => void;
  disabled?: boolean;
}

// Shown in the edit dialog while the chosen type differs from the
// parameter's: how to apply the change, and what it costs.
const TypeChangePanel = ({
  name,
  from,
  to,
  strategy,
  onStrategy,
  disabled
}: TypeChangePanelProps) => {
  const label = typeChangeLabel(from, to);
  return (
    <Flex vertical gap="small" className={styles.panel}>
      <HintText>{label}</HintText>
      <Radio.Group
        aria-label={label}
        value={strategy}
        onChange={event => onStrategy(event.target.value)}
        disabled={disabled}
      >
        <Flex vertical gap="small">
          {typeChangeStrategies.map(option => (
            <Radio
              key={option.value}
              value={option.value}
              className={styles.option}
            >
              <Flex vertical>
                <Typography.Text>{option.label}</Typography.Text>
                <HintText>{option.description}</HintText>
              </Flex>
            </Radio>
          ))}
        </Flex>
      </Radio.Group>
      {typeChangeWarnings({ to, strategy, name }).map(warning => (
        <Flex key={warning.text} gap="small" align="baseline" role="alert">
          <HintText type={warning.tone}>
            {warning.tone === 'danger' ? (
              <ExclamationCircleFilled />
            ) : (
              <WarningFilled />
            )}
          </HintText>
          <HintText type={warning.tone}>{warning.text}</HintText>
        </Flex>
      ))}
    </Flex>
  );
};

export default TypeChangePanel;
