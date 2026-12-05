import { configDefaults, defineConfig } from 'vitest/config'

// Harness de testes (W01). Só lógica pura: nada de DOM nem capacidades do Artifact.
// Testes ficam ao lado do código: src/**/*.test.ts e server/**/*.test.ts.
// scripts/world/*.test.mjs verifica as ferramentas de geração de ativos.
// scripts/pwa/*.test.mjs verifica a régua de bytes do build (#370).
// Os dois validadores exaustivos de grafos RPG não são benchmarks de 5 s.
// #365 / 2054d07 adotou 30 s nesses testes; M1 mantém src/** somente leitura.
const rpgExaustivos = ['src/lib/rpg/stories.test.ts', 'src/lib/rpg/relogio.test.ts']

export default defineConfig({
  test: {
    environment: 'node',
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts', 'server/**/*.test.ts', 'scripts/world/*.test.mjs', 'scripts/pwa/*.test.mjs'],
          exclude: [...configDefaults.exclude, ...rpgExaustivos],
        },
      },
      {
        extends: true,
        test: { name: 'rpg-exaustivo', include: rpgExaustivos, testTimeout: 30_000 },
      },
    ],
  },
})
