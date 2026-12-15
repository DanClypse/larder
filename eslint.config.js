// ESLint flat config. Prettier owns formatting: `eslint-config-prettier` (last) turns off
// every ESLint rule that would conflict with it. Do not add `eslint-plugin-prettier`.
import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import jsdoc from 'eslint-plugin-jsdoc';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import local from './tools/eslint-plugin-local.js';

export default defineConfig([
  // Build output of common stacks (Node, Rust, .NET, Gradle, Python, Minecraft dev runs).
  globalIgnores([
    'node_modules/',
    '**/coverage/',
    '**/dist/',
    '**/playwright-report/',
    '**/test-results/',
    'build/',
    'out/',
    'target/',
    'bin/',
    'obj/',
    '.gradle/',
    'run/',
    '.venv/',
    '.local/',
  ]),
  js.configs.recommended,
  jsdoc.configs['flat/recommended-error'],
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node },
    },
    plugins: { local },
    rules: {
      // Every exported function, class and method gets JSDoc that editors can show on hover.
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: true,
          require: {
            FunctionDeclaration: true,
            ArrowFunctionExpression: true,
            FunctionExpression: true,
            ClassDeclaration: true,
            MethodDefinition: true,
          },
        },
      ],
      // `@param {string} name Description.` with no hyphen before the description.
      'jsdoc/require-hyphen-before-param-description': ['error', 'never'],
      'local/comment-style': 'error',
    },
  },
  // TypeScript: type-aware rules (no floating promises, no `any`) and TSDoc without types in braces.
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      jsdoc.configs['flat/recommended-typescript-error'],
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: true,
          require: {
            FunctionDeclaration: true,
            ArrowFunctionExpression: true,
            FunctionExpression: true,
            ClassDeclaration: true,
            MethodDefinition: true,
          },
          contexts: ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration', 'VariableDeclaration'],
        },
      ],
      'jsdoc/require-hyphen-before-param-description': ['error', 'never'],
      // TSDoc names the thrown class with `@throws {@link ErrorClass}`, not a type in braces.
      'jsdoc/require-throws-type': 'off',
    },
  },
  {
    files: ['apps/web/src/**'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['test/**', 'tools/test/**', '**/*.test.ts', '**/*.test.tsx'],
    rules: { 'jsdoc/require-jsdoc': 'off' },
  },
  eslintConfigPrettier,
]);
