import swc from 'unplugin-swc';
import { configDefaults, defineConfig } from 'vitest/config';

const INTEGRATION = 'src/**/*.integration.spec.ts';

export default defineConfig({
  // Vitest transpiles with esbuild, which does not emit decorator metadata. Nest's dependency
  // injection needs it, so SWC compiles the TypeScript instead (it reads tsconfig.json, but the
  // module type is forced to ES modules: tsconfig says commonjs, which would load a second Vitest).
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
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
    projects: [
      {
        // Everything that needs no database: files run in parallel
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.spec.ts'],
          exclude: [...configDefaults.exclude, INTEGRATION],
        },
      },
      {
        // These files share ONE PostgreSQL database and each test truncates it. Run in parallel
        // they delete each other's rows mid-test (a foreign key error and a 500 in CI), so the
        // files run one after another.
        extends: true,
        test: {
          name: 'integration',
          include: [INTEGRATION],
          fileParallelism: false,
        },
      },
    ],
  },
});
