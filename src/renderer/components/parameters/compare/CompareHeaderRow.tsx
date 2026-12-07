import { Flex } from 'antd';
import type { StructureEnvironment } from '../../../../shared/structure';
import type { ResizableWidth } from '../../../hooks/useResizableWidth';
import { cx } from '../../../utils/classNames';
import ColumnResizeHandle from '../../common/ColumnResizeHandle';
import EnvironmentLabel from '../../common/EnvironmentLabel';
import styles from '../CompareGrid.module.css';

// The column headers: the key column, resized by dragging its edge, then
// each environment with how many of the keys it has.
const CompareHeaderRow = ({
  environments,
  counts,
  ready,
  keyWidth
}: {
  environments: StructureEnvironment[];
  counts: number[];
  // Until every name is listed, the counts are placeholders.
  ready: boolean;
  keyWidth: ResizableWidth;
}) => (
  <div role="row" className={cx(styles.row, styles.headerRow)}>
    <Flex
      align="center"
      gap="small"
      role="columnheader"
      className={styles.keyCell}
    >
      Key
      <ColumnResizeHandle
        width={keyWidth.width}
        onResize={keyWidth.setWidth}
        onReset={keyWidth.reset}
      />
    </Flex>
    {environments.map(({ segment, color }, index) => (
      <Flex
        align="center"
        gap="small"
        key={segment}
        role="columnheader"
        className={styles.cell}
      >
        <EnvironmentLabel
          color={color}
          name={segment}
          count={counts[index]}
          loaded={ready}
          ellipsis
        />
      </Flex>
    ))}
  </div>
);

export default CompareHeaderRow;
