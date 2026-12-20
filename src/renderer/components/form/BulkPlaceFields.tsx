import { Flex, Form, Input } from 'antd';
import { useLocationContext } from '../../state/settings';
import {
  folderErrorOf,
  folderTextOf,
  normalizeFolder,
  placePathOf
} from '../../utils/bulkCreate';
import {
  envsForService,
  folderErrorText,
  toPath,
  toStructured
} from '../../utils/naming';
import type { Naming } from '../../utils/naming';
import { BULK_SERVICE_SELECT_WIDTH } from '../../utils/layout';
import { environmentsOf } from '../../utils/structure';
import HintText from '../common/HintText';
import Mono from '../common/Mono';
import EnvironmentPicker from './EnvironmentPicker';
import EnvironmentsLabel from './EnvironmentsLabel';
import ModeSwitchLink from './ModeSwitchLink';
import { optional } from './ParameterFields';
import ServiceSelect from './ServiceSelect';
import { cx } from '../../utils/classNames';
import formStyles from './ParameterForm.module.css';
import styles from './BulkCreate.module.css';

// Where Create multiple puts its keys: a service, its environments and a
// folder below the service, or one full folder path.
const BulkPlaceFields = ({
  naming,
  onChange,
  locked
}: {
  naming: Naming;
  onChange: (naming: Naming) => void;
  // After a partial failure: nothing changes until the rest is created.
  locked: boolean;
}) => {
  const context = useLocationContext();
  const { structure, delimiter } = context;
  const structured = naming.mode === 'structured';
  const text = folderTextOf(naming);
  const setText = (next: string) =>
    onChange(structured ? { ...naming, key: next } : { ...naming, path: next });

  const environments = environmentsOf(naming.service, structure);
  const noEnvs = structured && !naming.envs.length;
  const folderError = folderErrorOf(naming, delimiter);
  const canSwitch =
    structure.enabled && structure.services.some(s => s.environments.length);

  // Switching keeps the folder, completed with its delimiter, so a full
  // path that doesn't fit the structure leaves an empty folder.
  const switchMode = () => {
    const complete = { ...naming };
    if (structured) complete.key = normalizeFolder(text, naming, delimiter);
    else complete.path = normalizeFolder(text, naming, delimiter);
    onChange(
      structured ? toPath(complete, context) : toStructured(complete, context)
    );
  };

  return (
    <>
      {structured && (
        <Flex gap="middle">
          <Form.Item label="Service" required>
            <ServiceSelect
              value={naming.service}
              onChange={service =>
                onChange({
                  ...naming,
                  service,
                  envs: envsForService(service, naming.envs, structure)
                })
              }
              style={{ width: BULK_SERVICE_SELECT_WIDTH }}
            />
          </Form.Item>
          <Form.Item
            label={
              <EnvironmentsLabel
                environments={environments}
                selected={naming.envs}
                onChange={envs => onChange({ ...naming, envs })}
                disabled={locked}
              />
            }
            required
            className={cx(formStyles.wideLabel, styles.environments)}
            validateStatus={noEnvs ? 'error' : undefined}
            help={noEnvs ? 'Pick at least one environment.' : undefined}
          >
            <EnvironmentPicker
              environments={environments}
              value={naming.envs}
              onChange={envs => onChange({ ...naming, envs })}
              size="middle"
            />
          </Form.Item>
        </Flex>
      )}
      <Form.Item
        label={structured ? optional('Folder') : 'Folder'}
        validateStatus={folderError ? 'error' : undefined}
        help={
          (folderError && folderErrorText(folderError, delimiter)) || undefined
        }
        extra={
          <Flex
            vertical
            gap="var(--ant-margin-xxs)"
            className={formStyles.extra}
          >
            {!folderError && !noEnvs && (
              <HintText>
                Keys are created under{' '}
                <Mono type="secondary" size="small">
                  {placePathOf(naming, context)}
                </Mono>
              </HintText>
            )}
            {canSwitch && (
              <ModeSwitchLink
                structured={structured}
                onClick={switchMode}
                disabled={locked}
              />
            )}
          </Flex>
        }
      >
        <Input
          className={formStyles.mono}
          value={text}
          onChange={event => setText(event.target.value)}
          // The delimiter a folder ends in is added for the user.
          onBlur={() => {
            if (text && !text.endsWith(delimiter)) setText(text + delimiter);
          }}
          placeholder={
            structured
              ? `AppServer${delimiter}Cache${delimiter}`
              : `${delimiter}development${delimiter}compass${delimiter}`
          }
          aria-label="Folder"
        />
      </Form.Item>
    </>
  );
};

export default BulkPlaceFields;
