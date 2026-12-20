import { Flex, Form, Typography } from 'antd';
import { FolderAddOutlined } from '@ant-design/icons';
import { useLocationContext } from '../../state/settings';
import { envsForService, toPath, toStructured } from '../../utils/naming';
import { breakable } from '../../utils/paths';
import { environmentsOf, pathOf } from '../../utils/structure';
import EnvironmentPicker from './EnvironmentPicker';
import EnvironmentsLabel from './EnvironmentsLabel';
import ModeSwitchLink from './ModeSwitchLink';
import NameField from './NameField';
import ServiceSelect from './ServiceSelect';
import type { NamingState } from './useNaming';
import styles from './ParameterForm.module.css';
import Mono from '../common/Mono';

// The service, environments and key in structured mode, or the full path,
// with a link to switch between the two.
const NamingFields = ({ naming: state }: { naming: NamingState }) => {
  const context = useLocationContext();
  const { structure, delimiter } = context;
  const {
    naming,
    setNaming,
    structured,
    text,
    setText,
    setLeft,
    suggestions,
    newFolders,
    fieldHelp
  } = state;

  const services = structure.services.filter(s => s.environments.length);
  const canSwitch = structure.enabled && services.length > 0;
  const environments = environmentsOf(naming.service, structure);
  const noEnvs = structured && !naming.envs.length;

  const switchLink = canSwitch && (
    <ModeSwitchLink
      structured={structured}
      onClick={() => {
        setLeft(false);
        setNaming(
          structured ? toPath(naming, context) : toStructured(naming, context)
        );
      }}
    />
  );

  const prefixEnv =
    naming.envs.length === 1 ? naming.envs[0]! : '{environment}';
  const keyLabel = (
    <Flex
      component="span"
      align="baseline"
      justify="space-between"
      gap="var(--ant-margin-sm)"
      className={styles.labelRow}
    >
      Key
      <span className={styles.prefix}>
        <span className={styles.prefixText}>
          under {pathOf(prefixEnv, naming.service, '', structure, delimiter)}
        </span>
      </span>
    </Flex>
  );

  return (
    <>
      {structured && (
        <>
          <Form.Item label="Service" required>
            <ServiceSelect
              value={naming.service}
              onChange={service =>
                setNaming({
                  ...naming,
                  service,
                  envs: envsForService(service, naming.envs, structure)
                })
              }
            />
          </Form.Item>
          <Form.Item
            label={
              <EnvironmentsLabel
                environments={environments}
                selected={naming.envs}
                onChange={envs => setNaming({ ...naming, envs })}
              />
            }
            required
            className={styles.wideLabel}
            validateStatus={noEnvs ? 'error' : undefined}
            help={noEnvs ? 'Pick at least one environment.' : undefined}
          >
            <EnvironmentPicker
              environments={environments}
              value={naming.envs}
              onChange={envs => setNaming({ ...naming, envs })}
            />
          </Form.Item>
        </>
      )}
      <Form.Item
        label={structured ? keyLabel : 'Path'}
        required
        className={styles.wideLabel}
        validateStatus={fieldHelp ? 'error' : undefined}
        help={fieldHelp || undefined}
        extra={
          (newFolders || switchLink) && (
            <Flex vertical gap="var(--ant-margin-xxs)" className={styles.extra}>
              {newFolders && (
                <Typography.Text type="secondary">
                  <FolderAddOutlined /> Creates new folder{' '}
                  <Mono type="secondary">
                    {breakable(newFolders, delimiter)}
                  </Mono>
                </Typography.Text>
              )}
              {switchLink}
            </Flex>
          )
        }
      >
        <NameField
          key={naming.mode}
          value={text}
          onChange={setText}
          suggestions={suggestions}
          error={!!fieldHelp}
          onFocusChange={focused => setLeft(!focused)}
          placeholder={
            structured
              ? undefined
              : `${delimiter}development${delimiter}compass${delimiter}AppServer${delimiter}Workers${delimiter}MaxConcurrency`
          }
          aria-label={structured ? 'Key' : 'Path'}
        />
      </Form.Item>
    </>
  );
};

export default NamingFields;
