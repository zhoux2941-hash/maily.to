/// <reference types="vitest" />

import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Mirrors the root vitest config (globals + happy-dom) and additionally wires up
// the `@/*` -> `src/*` path alias the editor source uses, so test files that pull
// in the real extension tree resolve those imports.
export default defineConfig({
  test: {
    globals: true,
    environment: 'happy-dom',
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
