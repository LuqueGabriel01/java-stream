import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Mismo alias que en tsconfig.json. '/src' es relativo a la raíz del proyecto (Vite).
    alias: { '@': '/src' },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
