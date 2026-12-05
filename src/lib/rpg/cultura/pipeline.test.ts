// A CLI trabalha sobre uma cópia descartável: nem o catálogo do jogo nem a rede
// são alterados pelos testes do check.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import dados from '../../../data/rpg/cultura/de-freiburg.json'

const arquivos = [
  'scripts/rpg/cultura.mjs',
  'src/lib/rpg/cultura/schema.ts',
  'src/lib/rpg/calendar.ts',
  'src/lib/rpg/routines.ts',
  'src/data/rpg/cultura/de-freiburg.json',
]
let dir: string
beforeAll(() => {
  dir = mkdtempSync(resolve(tmpdir(), 'cultura-'))
  for (const arq of arquivos) {
    const destino = resolve(dir, arq)
    mkdirSync(dirname(destino), { recursive: true })
    copyFileSync(resolve(arq), destino)
  }
})
afterAll(() => { if (dir) rmSync(dir, { recursive: true, force: true }) })
const cli = (...args: string[]) => spawnSync(process.execPath, [resolve(dir, arquivos[0]), ...args], { cwd: dir, encoding: 'utf8', timeout: 10_000 })
const lote = (x: unknown) => {
  const p = resolve(dir, 'lote.json')
  writeFileSync(p, JSON.stringify(x))
  return p
}
const catalogo = () => readFileSync(resolve(dir, arquivos.at(-1)!), 'utf8')

describe('pipeline de lotes culturais, offline', () => {
  it('valida o catálogo e não altera nada ao recusar sem classe, fonte, duplicado ou candidato bruto', () => {
    expect(cli('validar').status).toBe(0)
    const antes = catalogo()
    for (const entrada of [
      { ...dados[0], fontes: [] },
      { ...dados[0], classe: undefined },
      dados[0],
      { idExterno: 'Q123', titulo: 'Descoberta', classe: 'hipotese', certeza: 'baixa' },
    ]) {
      const r = cli('incorporar', lote([entrada]))
      expect(r.status, r.stderr).toBe(1)
      expect(catalogo()).toBe(antes)
    }
  })

  it('incorpora somente lote curado válido e recusa reclassificar um ID existente', () => {
    // Usa registro sintético somente na cópia de teste, não no catálogo real.
    const nova = { ...dados[0], id: 'fato-fr-teste-lote' }
    const r = cli('incorporar', lote([nova]))
    expect(r.status, r.stderr).toBe(0)
    expect(JSON.parse(catalogo())).toEqual([...dados, nova])
    const antes = catalogo()
    expect(cli('incorporar', lote([{ ...nova, classe: 'documentado' }])).status).toBe(1)
    expect(catalogo()).toBe(antes)
    expect(cli('validar').status).toBe(0)
  })
})
