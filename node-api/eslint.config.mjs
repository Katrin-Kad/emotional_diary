import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    files: ['node-api/src/**/*.js', 'tests/node-api/**/*.js', 'node-api/*.mjs'],
    languageOptions: { globals: globals.node },
    rules: { 'no-unused-vars': ['error', { args: 'none' }] },
  },
];
