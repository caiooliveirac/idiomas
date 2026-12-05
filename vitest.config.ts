import { defineConfig } from 'vitest/config'

// Harness de testes (W01). Só lógica pura: nada de DOM nem capacidades do Artifact.
// Testes ficam ao lado do código: src/**/*.test.ts e server/**/*.test.ts.
// scripts/world/*.test.mjs verifica as ferramentas de geração de ativos; scripts/rpg, a curadoria.
export default defineConfig({
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts', 'scripts/world/*.test.mjs', 'scripts/rpg/*.test.mjs'], environment: 'node' },
})
