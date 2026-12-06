// antd is the single source of styling and layout (see Code conventions in
// AGENTS.md), so stylesheets use its CSS variables instead of their own
// colours and sizes, and antd components instead of their own flex or grid.
// An exception is a disable comment that says why.
export default {
  reportDescriptionlessDisables: true,
  reportNeedlessDisables: true,
  reportInvalidScopeDisables: true,
  rules: {
    'color-no-hex': [
      true,
      { message: 'Use an antd colour variable (var(--ant-color-*)).' }
    ],
    'color-named': [
      'never',
      { message: 'Use an antd colour variable (var(--ant-color-*)).' }
    ],
    'declaration-property-unit-disallowed-list': [
      {
        '/^(margin|padding|gap|row-gap|column-gap|font-size)/': ['px'],
        '/^border(-.+)?-radius$/': ['px']
      },
      {
        message:
          'Use an antd variable (var(--ant-margin-*), var(--ant-font-size-*), ...) for spacing, font sizes and radii.'
      }
    ],
    'declaration-property-value-disallowed-list': [
      { display: ['/^(inline-)?(flex|grid)$/'] },
      {
        message:
          'Lay out with antd components (Flex, Space, Splitter, Layout) instead of display: flex or grid.'
      }
    ]
  }
};
