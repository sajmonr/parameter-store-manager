import { Flex, Tag } from 'antd';
import {
  AppstoreOutlined,
  FileOutlined,
  FolderOutlined
} from '@ant-design/icons';
import { useLocationContext } from '../../state/settings';
import type { DuplicateSource } from '../../utils/duplicate';
import { breakable } from '../../utils/paths';
import { environmentColor } from '../../utils/structure';
import EnvironmentLabel from '../common/EnvironmentLabel';
import Mono from '../common/Mono';
import styles from './Duplicate.module.css';

// What is copied, read-only: the service, the key or folder, and the
// environments the sources are in.
const DuplicateFrom = ({ source }: { source: DuplicateSource }) => {
  const { structure, delimiter } = useLocationContext();
  const structured = source.mode === 'structured';
  const wholeService = structured && !source.single && !source.base;
  return (
    <Flex
      align="center"
      justify="space-between"
      gap="middle"
      wrap
      className={styles.from}
      aria-label="From"
    >
      <Flex align="center" gap="small" className={styles.fromName}>
        {structured && (
          <Tag color="processing" icon={<AppstoreOutlined />}>
            {source.service}
          </Tag>
        )}
        {source.single ? <FileOutlined /> : <FolderOutlined />}
        {wholeService ? (
          'Every key in the service'
        ) : (
          <Mono>{breakable(source.base, delimiter)}</Mono>
        )}
      </Flex>
      {structured && (
        <Flex gap="middle" wrap>
          {source.envs.map(env => (
            <EnvironmentLabel
              key={env}
              color={environmentColor(structure, env)}
              name={env}
            />
          ))}
        </Flex>
      )}
    </Flex>
  );
};

export default DuplicateFrom;
