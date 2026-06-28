// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/playwright-report/**',
      '**/test-results/**',
      '**/dev-dist/**',
      'native/**/android/**',
      'native/**/ios/**',
      'native/**/src-tauri/target/**',
      'reference/**',
    ],
  },

  // Base JS + TS recommended, everywhere.
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // Core: pure TS, must stay DOM-free and framework-free.
  {
    files: ['packages/core/**/*.ts'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },

  // Web app: browser + React.
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },

  // Config + tooling + scripts run in Node.
  {
    files: [
      '**/*.config.{js,ts}',
      '**/vitest.config.ts',
      '**/playwright.config.ts',
      '**/scripts/**/*.{js,mjs,ts}',
      '**/*.mjs',
    ],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
);
