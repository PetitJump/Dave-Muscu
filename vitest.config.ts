import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'worker/**/*.test.ts'],
    testTimeout: 30_000,
    environment: 'node',
    env: { TZ: 'Europe/Paris' },
  },
})
