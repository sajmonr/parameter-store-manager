import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { createNodeResolver, importX } from 'eslint-plugin-import-x';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';
import eslintComments from '@eslint-community/eslint-plugin-eslint-comments';

// Inline `style` and antd `styles` props, where the renderer's styling rules
// apply (see Code conventions in AGENTS.md).
const STYLE_PROP = 'JSXAttribute[name.name=/^styles?$/]';
const TOKEN_PROPERTY =
  'Property[key.name=/^(margin|padding|gap|rowGap|columnGap|fontSize|border\\w*Radius)/]';
const TOKEN_MESSAGE =
  'Use an antd token (theme.useToken(), var(--ant-*)) or a component prop for spacing, font sizes and radii.';

export default tseslint.config(
  { ignores: ['out/**', 'release/**', 'node_modules/**', '.dev-data/**'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  // Every lint exception says why.
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    plugins: { '@eslint-community/eslint-comments': eslintComments },
    rules: { '@eslint-community/eslint-comments/require-description': 'error' }
  },
  {
    files: ['**/*.{js,jsx,mjs,ts,tsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } }
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
      ],
      '@typescript-eslint/consistent-type-imports': 'error'
    }
  },
  {
    files: [
      'src/main/**',
      'src/preload/**',
      'scripts/**',
      '*.config.{js,mjs,ts}'
    ],
    languageOptions: { globals: globals.node }
  },
  {
    files: ['src/renderer/**'],
    ...react.configs.flat.recommended,
    languageOptions: {
      ...react.configs.flat.recommended.languageOptions,
      globals: globals.browser
    },
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      // TypeScript checks props.
      'react/prop-types': 'off'
    }
  },
  // antd is the single source of styling and layout (see Code conventions in
  // AGENTS.md).
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'Literal[value=/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
          message: 'Use an antd colour token instead of a hex colour.'
        },
        {
          selector: 'Literal[value=/(rgb|hsl)a?\\(/]',
          message: 'Use an antd colour token instead of rgb() or hsl().'
        },
        {
          selector:
            'TemplateElement[value.raw=/(^|[^-\\w])#[0-9a-fA-F]{3,8}\\b|(rgb|hsl)a?\\(/]',
          message: 'Use an antd colour token instead of a colour literal.'
        },
        {
          // A hex colour inside a longer value, such as a border. Only in
          // style props, where '#' followed by digits isn't ordinary text.
          selector: `${STYLE_PROP} Literal[value=/[\\s(,]#[0-9a-fA-F]{3,8}\\b/]`,
          message: 'Use an antd colour token instead of a hex colour.'
        },
        {
          // Any number but 0, written as digits (not a string).
          selector: `${STYLE_PROP} ${TOKEN_PROPERTY} > Literal.value[raw=/^[0-9.]/][value!=0]`,
          message: TOKEN_MESSAGE
        },
        {
          selector: `${STYLE_PROP} ${TOKEN_PROPERTY} > UnaryExpression.value[operator='-'] > Literal[value!=0]`,
          message: TOKEN_MESSAGE
        },
        {
          selector: `${STYLE_PROP} ${TOKEN_PROPERTY} > Literal.value[value=/[0-9]px/]`,
          message: TOKEN_MESSAGE
        },
        {
          selector: `${STYLE_PROP} ${TOKEN_PROPERTY} > TemplateLiteral.value TemplateElement[value.raw=/px/]`,
          message: TOKEN_MESSAGE
        },
        {
          selector: `${STYLE_PROP} Property[key.name='display'] > Literal.value[value=/^(inline-)?(flex|grid)$/]`,
          message:
            'Lay out with antd components (Flex, Space, Splitter, Layout) instead of display: flex or grid.'
        },
        {
          selector: `${STYLE_PROP} Property[key.name=/^margin/] > Literal.value[value=/\\bauto\\b/]`,
          message:
            'Align with props (Flex justify/align) instead of margin: auto.'
        }
      ]
    }
  },
  // Contracts in src/main are bundled into the renderer too, so the renderer
  // may import only those from main, and contracts may import only what is
  // safe in the renderer: zod, src/shared and other contracts. Type imports
  // are erased, so they're allowed.
  // Checked on the resolved file, so any spelling of a path into src/main
  // (such as a folder import of '../main') is caught.
  {
    files: ['src/renderer/**'],
    plugins: { 'import-x': importX },
    settings: {
      'import-x/resolver-next': [
        createNodeResolver({ extensions: ['.ts', '.tsx', '.js', '.json'] })
      ]
    },
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/renderer',
              // A glob, so that `except` can be one too.
              from: './src/main/**/*',
              except: ['**/*.contract.ts'],
              message:
                'The renderer may import only *.contract files from src/main.'
            }
          ]
        }
      ]
    }
  },
  {
    files: ['src/main/**/*.contract.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!zod$|.*\\.contract$|(\\.\\./)+shared/)',
              allowTypeImports: true,
              message:
                'Contracts are bundled into the renderer: import only zod, src/shared and other contracts.'
            }
          ]
        }
      ]
    }
  },
  {
    files: ['**/*.test.{js,jsx,ts,tsx}'],
    languageOptions: { globals: globals.node }
  },
  prettier
);
