import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { dependencies, devDependencies } from './package.json';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: {
    // Тесты из корня и код приложения используют зависимости из frontend.
    dedupe: [...Object.keys(dependencies), ...Object.keys(devDependencies)],
  },
  server: {
    fs: {
      allow: [fileURLToPath(new URL('./', import.meta.url)), fileURLToPath(new URL('../tests/frontend/', import.meta.url))],
    },
  },
  test: {
    environment: 'jsdom',
    include: ['../tests/frontend/**/*.test.{ts,tsx}'],
  },
});
