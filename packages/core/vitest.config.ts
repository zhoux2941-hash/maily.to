/// <reference types="vitest" />

import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Resolve the `@/*` -> `src/*` path alias used throughout the package so tests
// can import modules that rely on it (mirrors tsconfig `paths`).
const srcDir = fileURLToPath(new URL('./src/', import.meta.url));

export default defineConfig({
  resolve: {
    alias: [{ find: /^@\//, replacement: srcDir }],
  },
  test: {
    globals: true,
    environment: 'happy-dom',
  },
});
