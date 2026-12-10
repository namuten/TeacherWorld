import { mergeConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

// Default environment is node so src/engine and src/contracts are tested without a DOM.
// UI tests opt in with a `// @vitest-environment jsdom` first-line comment.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
      setupFiles: ['./src/test-setup.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts'],
        // Stage 2 gate: engine logic ≥ 90 % lines (roadmap Stage 2).
        thresholds: { 'src/engine/**/*.ts': { lines: 90 } },
      },
    },
  }),
);
