import { defineConfig } from 'vitest/config'

// Harness de testes (W01). Só lógica pura: nada de DOM nem capacidades do Artifact.
// Testes ficam ao lado do código: src/**/*.test.ts e server/**/*.test.ts.
// scripts/world/hd_people.test.mjs trava a pasta de extensões do Blender (I-174).
export default defineConfig({
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts', 'scripts/world/hd_people.test.mjs', 'scripts/world/meshy_npc.test.mjs'], environment: 'node' },
})
