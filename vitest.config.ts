import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: false,
    environment: 'node',
    passWithNoTests: true,
    coverage: { reporter: ['text', 'json-summary'], thresholds: { lines: 80, branches: 80 } },
  },
});
