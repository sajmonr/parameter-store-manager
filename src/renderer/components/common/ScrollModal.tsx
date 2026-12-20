import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Flex, Modal } from 'antd';
import type { ModalProps } from 'antd';
import { MODAL_TOP } from '../../utils/layout';
import HintText from './HintText';
import Mono from './Mono';
import styles from './ScrollModal.module.css';

interface ScrollModalProps extends Omit<ModalProps, 'style' | 'styles'> {
  // A name under the title, in the code font.
  subtitle?: ReactNode;
}

// A dialog at a fixed distance from the top. When it's taller than the
// window, its body scrolls and the title and footer stay in place. Esc is
// left to useEscape, so it closes one thing at a time. Once open, the field
// marked with INITIAL_FOCUS gets the focus; antd would leave it on the close
// button.
const ScrollModal = ({
  title,
  subtitle,
  children,
  afterOpenChange,
  ...props
}: ScrollModalProps) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  return (
    <Modal
      keyboard={false}
      {...props}
      afterOpenChange={open => {
        if (open) {
          bodyRef.current
            ?.querySelector<HTMLElement>('[data-initial-focus]')
            ?.focus();
        }
        afterOpenChange?.(open);
      }}
      title={
        subtitle ? (
          <div className={styles.header}>
            <div>{title}</div>
            <Mono type="secondary" size="small" className={styles.subtitle}>
              {subtitle}
            </Mono>
          </div>
        ) : (
          title
        )
      }
      style={{
        top: MODAL_TOP,
        maxWidth: 'calc(100% - var(--ant-margin) * 2)'
      }}
      styles={{
        container: {
          // The body scrolls between a fixed header and footer.
          // eslint-disable-next-line no-restricted-syntax -- Modal's container can't be an antd Flex
          display: 'flex',
          flexDirection: 'column',
          maxHeight: `calc(100vh - ${MODAL_TOP}px - var(--ant-margin-xl))`
        },
        // The side padding keeps the fields' focus rings from being clipped.
        body: {
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          marginInline: 'calc(var(--ant-padding-xs) * -1)',
          paddingInline: 'var(--ant-padding-xs)'
        }
      }}
    >
      <div ref={bodyRef}>{children}</div>
    </Modal>
  );
};

// Spread on the field a ScrollModal focuses when it opens.
export const INITIAL_FOCUS = { 'data-initial-focus': true };

// A form dialog's footer: a hint on the left, the buttons on the right.
export const ModalFooter = ({
  hint,
  hintType,
  children
}: {
  hint: ReactNode;
  // 'danger' when the hint says what to fix.
  hintType?: 'danger';
  children: ReactNode;
}) => (
  <Flex align="center" gap="small" className={styles.footer}>
    <HintText className={styles.hint} {...(hintType && { type: hintType })}>
      {hint}
    </HintText>
    {children}
  </Flex>
);

export default ScrollModal;
