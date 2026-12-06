import { Drawer, Flex } from 'antd';
import { useParameters } from '../../state/parameters';
import { uiActions } from '../../state/ui';
import { useSelectedParameter } from '../../state/views';
import useEscape from '../../hooks/useEscape';
import usePageVisible from '../../hooks/usePageVisible';
import ParameterDetail from './ParameterDetail';
import styles from './DetailHost.module.css';
import { DRAWER_WIDTH } from '../../utils/layout';

// Hosts the selected parameter: docked on the right in a wide window, as a
// drawer in a narrow one. Not rendered at all while nothing is selected.
// The drawer renders inside the Parameters page, so its mask leaves the
// rail clickable. It closes while its page is hidden, so its focus trap
// doesn't hold focus there, and reopens, with its contents, after.
const DetailHost = ({ narrow }: { narrow: boolean }) => {
  const pageVisible = usePageVisible();
  const { loadState } = useParameters();
  const parameter = useSelectedParameter();

  const close = uiActions.closePane;

  const content = parameter && loadState === 'ready' && (
    <ParameterDetail key={parameter.Name} parameter={parameter} />
  );

  useEscape(close, !!content);

  if (narrow) {
    return (
      <Drawer
        open={!!content && pageVisible}
        onClose={close}
        getContainer={false}
        placement="right"
        size={DRAWER_WIDTH}
        closable={false}
        keyboard={false}
        styles={{ body: { padding: 0 } }}
      >
        {content && (
          <Flex vertical gap="middle" className={styles.content}>
            {content}
          </Flex>
        )}
      </Drawer>
    );
  }

  return (
    content && (
      <Flex
        component="aside"
        vertical
        gap="middle"
        className={styles.pane}
        aria-label="Details"
      >
        {content}
      </Flex>
    )
  );
};

export default DetailHost;
