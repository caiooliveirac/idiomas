// I-75 (D-70): toda spec de workstream registra ao menos 2 ciclos implementar → criticar → refinar e estuda
// 3 ou mais repositórios extras por feature (marcas [INSPIRADO EM: …]) ou diz por que não havia 3 relevantes
// numa linha "Repos extras: …". As specs fechadas antes da regra ficam numa lista congelada: ela só pode
// encolher, nunca crescer.
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'

const DIR = new URL('../../docs/specs/', import.meta.url)

export function specStats(md: string) {
  const cycles = new Set([...md.matchAll(/^(?:#{2,4}\s*|\*\*|[-*]\s+\*\*)Ciclo\s+(\d+)/gim)].map(m => m[1]))
  const repos = new Set([...md.matchAll(/\[INSPIRADO EM:\s*([^,\]]+)/g)].map(m => m[1].trim().toLowerCase()))
  const waiver = /^\s*[-*]?\s*\**Repos extras:?\**\s*:?\s*\S.{20,}/im.test(md)
  return { cycles: cycles.size, repos: repos.size, waiver }
}

// Situação em 2026-12-03, antes da D-70. Não acrescente nomes aqui: escreva os ciclos na spec.
const LEGACY: Record<string, { cycles?: true; repos?: true }> = {
  'W02-fsrs-agenda.md': { cycles: true },
  'W06-cenarios.md': { repos: true },
  'W09-dominio-diretor.md': { repos: true },
  'W10-dados-linguisticos.md': { repos: true },
  'W11-fala.md': { repos: true },
  'W15-costura.md': { cycles: true, repos: true },
  'W17-pendencias.md': { repos: true },
}

describe('specs seguem a regra de ciclos e repositórios (I-75, D-70)', () => {
  const files = readdirSync(DIR).filter(f => /^W\d+-.*\.md$/.test(f))
  it.each(files)('%s', f => {
    const s = specStats(readFileSync(new URL(f, DIR), 'utf8'))
    const ok = { cycles: s.cycles >= 2, repos: s.repos >= 3 || s.waiver }
    const leg = LEGACY[f] || {}
    if (!leg.cycles) expect(ok.cycles, `${f}: ${s.cycles} ciclo(s) de crítica; a regra pede 2`).toBe(true)
    if (!leg.repos) expect(ok.repos, `${f}: ${s.repos} repositório(s) [INSPIRADO EM]; a regra pede 3 ou uma linha "Repos extras:" com o motivo`).toBe(true)
    // a lista congelada encolhe sozinha: se a spec já cumpre, o nome tem de sair dela
    if (leg.cycles) expect(ok.cycles, `${f} já tem ${s.cycles} ciclos: tire "cycles" da LEGACY`).toBe(false)
    if (leg.repos) expect(ok.repos, `${f} já cumpre a regra de repositórios: tire "repos" da LEGACY`).toBe(false)
  })
  it('contagem', () => {
    expect(specStats('### Ciclo 1 (x)\n**Ciclo 2 (y).** z\n[INSPIRADO EM: A, u] [INSPIRADO EM: B, u] [INSPIRADO EM: a, v]')).toEqual({ cycles: 2, repos: 2, waiver: false })
    expect(specStats('Repos extras: nenhum outro projeto aberto faz leitura de PDF sem dependência.').waiver).toBe(true)
  })
})
