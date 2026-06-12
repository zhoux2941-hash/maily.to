import { defineConfig, Options } from 'tsup';

const packageOptions: Options = {
  splitting: false,
  sourcemap: true,
  treeshake: false,
  dts: true,
  // `@maily-to/shared` is an internal workspace package with no third-party
  // runtime deps. Bundle it into core's output so the consuming app's *client*
  // bundle never has to resolve a bare `@maily-to/shared` specifier from inside
  // `core/dist` (where it isn't linked) — see the error-location protocol.
  noExternal: ['@maily-to/shared'],
  format: ['esm', 'cjs'],
  outExtension: ({ format }) => {
    return {
      js: format === 'esm' ? '.mjs' : '.cjs',
    };
  },
};

export default defineConfig([
  {
    ...packageOptions,
    entry: {
      index: 'src/index.ts',
    },
    external: ['react'],
    banner: {
      js: "'use client'",
    },
  },
  {
    ...packageOptions,
    entry: {
      index: 'src/blocks.ts',
    },
    external: ['react'],
    outDir: 'dist/blocks',
  },
  {
    ...packageOptions,
    entry: {
      index: 'src/extensions.ts',
    },
    external: ['react'],
    outDir: 'dist/extensions',
  },
]);
