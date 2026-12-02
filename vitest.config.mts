import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Vitest transpiles with esbuild, which does not emit decorator metadata. Nest's dependency
  // injection needs it, so SWC compiles the TypeScript instead (it reads tsconfig.json, but the
  // module type is forced to ES modules: tsconfig says commonjs, which would load a second Vitest).
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'node',
    // A timezone behind UTC makes local-time date bugs fail on every machine, not only for some users
    env: { TZ: 'America/Sao_Paulo' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.spec.ts',
        'src/test/**',
        'src/**/index.ts',
        'src/**/*.module.ts',
        'src/main.ts',
        'src/generated/**',
      ],
      reporter: ['text', 'lcov', 'html'],
    },
  },
});
