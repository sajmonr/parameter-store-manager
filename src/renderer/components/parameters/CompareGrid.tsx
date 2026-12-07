import { Flex } from 'antd';
import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { useParameters } from '../../state/parameters';
import { useUiStore } from '../../state/ui';
import {
  compareRows,
  countsByEnvironment,
  isFolderRow,
  rowHas
} from '../../utils/compare';
import type { CompareKey, Comparison } from '../../utils/compare';
import {
  COMPARE_KEY_COLUMN_WIDTH,
  COMPARE_KEY_MIN_WIDTH,
  COMPARE_KEY_WIDTH_STORAGE_KEY,
  COMPARE_MIN_ENV_COLUMN_WIDTH,
  compareKeyMaxWidth
} from '../../utils/layout';
import useElementSize from '../../hooks/useElementSize';
import useResizableWidth from '../../hooks/useResizableWidth';
import CompareProgress from './CompareProgress';
import CompareEmptyState from './compare/CompareEmptyState';
import CompareHeaderRow from './compare/CompareHeaderRow';
import FolderRow from './compare/FolderRow';
import KeyRow from './compare/KeyRow';
import LoadFailed from './compare/LoadFailed';
import PlaceholderRows from './compare/PlaceholderRows';
import styles from './CompareGrid.module.css';

interface CompareGridProps {
  comparison: Comparison;
  // The keys the filter lists.
  keys: CompareKey[];
  // False until a load has listed every name: the frame shows with
  // placeholder rows, or with no rows and a retry when the first load
  // `failed`.
  ready: boolean;
  failed: boolean;
}

// The service's keys under the folder, one column per environment. The
// header row and the key column stay put while the values scroll; the key
// column is resized by dragging its header's edge. The environment columns
// share the rest equally and never get narrower than
// COMPARE_MIN_ENV_COLUMN_WIDTH, so many environments scroll sideways. The environments are known from the settings, so the header
// shows from the start and only the rows wait for the first load.
const CompareGrid = ({ comparison, keys, ready, failed }: CompareGridProps) => {
  const selectedName = useUiStore(state => state.selectedName);
  const revealed = useUiStore(state => state.revealed);
  const filter = useUiStore(state => state.compareFilter);
  const { loading } = useParameters();
  const rows = useMemo(() => compareRows(keys), [keys]);
  const { environments } = comparison;

  // Like the filter's counts: the keys matching the search, before the
  // filter.
  const counts = useMemo(() => countsByEnvironment(comparison), [comparison]);
  // The key column is sticky, so it never gets wide enough to cover every
  // environment column; a narrower window narrows it too.
  const [scrollRef, { width: viewWidth }] = useElementSize();
  const keyWidth = useResizableWidth({
    storageKey: COMPARE_KEY_WIDTH_STORAGE_KEY,
    defaultWidth: COMPARE_KEY_COLUMN_WIDTH,
    min: COMPARE_KEY_MIN_WIDTH,
    max: compareKeyMaxWidth(viewWidth)
  });

  if (ready && !keys.length) {
    return <CompareEmptyState comparison={comparison} filter={filter} />;
  }

  const style = {
    '--compare-columns': `${keyWidth.width}px repeat(${environments.length}, minmax(${COMPARE_MIN_ENV_COLUMN_WIDTH}px, 1fr))`,
    minWidth:
      keyWidth.width + COMPARE_MIN_ENV_COLUMN_WIDTH * environments.length
  } as CSSProperties;

  return (
    <Flex vertical className={styles.frame}>
      <div ref={scrollRef} className={styles.scroll}>
        <div
          role="table"
          aria-label="Compare environments"
          aria-busy={loading || !ready}
          className={styles.grid}
          style={style}
        >
          <CompareHeaderRow
            environments={environments}
            counts={counts}
            ready={ready}
            keyWidth={keyWidth}
          />
          {!ready && !failed && (
            <PlaceholderRows columns={environments.length} />
          )}
          {ready &&
            rows.map(row => {
              if (isFolderRow(row)) return <FolderRow key={row.id} row={row} />;
              return (
                <KeyRow
                  key={row.key}
                  row={row}
                  environments={environments}
                  selectedName={rowHas(row, selectedName) ? selectedName : null}
                  revealed={revealed}
                />
              );
            })}
        </div>
      </div>
      {!ready && !failed && <CompareProgress />}
      {failed && <LoadFailed />}
    </Flex>
  );
};

export default CompareGrid;
