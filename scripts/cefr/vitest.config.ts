import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['scripts/cefr/**/*.test.ts'], testTimeout: 600000 } })
