# Agent instructions

## Ant Design

This version may contain breaking changes. The component APIs, conventions, and file structure may differ from what is included in your training data. Before writing any code, please read https://ant.design/docs/react/for-agents.md and https://raw.githubusercontent.com/ant-design/ant-design-cli/main/skills/antd/SKILL.md, pay attention to deprecation warnings, and follow the instructions to use Ant Design.

## Code conventions

Paths below are under `src/renderer/` unless they start with `src/`. `npm run lint` enforces the rules marked (lint); a lint exception is a disable comment that says why (`// eslint-disable-next-line <rule> -- <reason>`, `/* stylelint-disable-next-line <rule> -- <reason> */`).

**Styling**

- Colours come from antd tokens: `var(--ant-*)` in CSS, `theme.useToken()` in code (lint). A colour that can't be a token is defined once, with a comment saying why (`src/shared/windowBackground.ts`).
- Margins, paddings, gaps, font sizes and radii come from antd tokens or component props (`Flex gap="small"`), not numbers or `px` (lint). Values off antd's scale snap to the nearest token.
- Prefer component tokens in `theme.ts` over overriding antd classes in CSS. An override that has no token gets a comment saying why.
- Fixed layout sizes (panes, columns, dialogs, breakpoints) are named constants in `utils/layout.ts`.

**Layout**

- Build layout from antd components (`Layout`, `Flex`, `Splitter`, `Space`, `Divider`), not hand-written `display: flex` or `display: grid` (lint).
- Align and space with props (`justify`, `align`, `gap`), not `margin: auto` or spacer elements (lint).
- Custom layout CSS only for what antd can't express, with a comment saying why.

**Text**

- Text is antd Typography. Small text uses the components in `components/common/`: `HintText` (guidance), `MetaText` and `CountText` (metadata and counts), `SectionLabel`, `Mono` (the code font).
- Field errors and help use `Form.Item` `help` and `extra`.

**Structure**

- Pure logic lives in `utils/`, not in components, hooks or state modules, and is tested without React.
- Split a component, function or file that does more than one job. State is split by concern (`state/ui/`, `state/parameters/`, `state/views/`).
- Look in `components/common/` and `utils/` before writing a new helper or component.

**Shared values and behaviour**

- Domain values used in more than one place come from one constant: parameter types and defaults in `src/shared/parameterTypes.ts`, user-facing labels in `utils/labels.ts`.
- Notifications go through `notifySuccess` / `notifyError` in `utils/notify.ts`; errors are worded by `describeError`.
- Main-process events go through `sendEvent` in `src/main/events.ts`.

**Before finishing**

- Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run format:check`.
