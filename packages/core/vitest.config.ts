/// <reference types="vitest" />

import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Mirror the `@/* -> src/*` path alias from tsconfig so vitest can resolve the
// editor source imports (tsup reads tsconfig paths automatically; vitest does not).
const srcDir = fileURLToPath(new URL('./src', import.meta.url)).replace(
  /\\/g,
  '/'
);

export default defineConfig({
  test: {
    globals: true,
    environment: 'happy-dom',
  },
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
});
