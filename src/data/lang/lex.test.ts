import { describe, expect, it } from 'vitest'
import { indexLex, lexInfo, loadLex, forgetLex, senseLine, validLex, type Lex } from './lex'
import { LANGS } from '../../lib/languages'

const RAW = import.meta.glob('./lex/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const PACKS = import.meta.glob('./packs/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const mini: Lex = {
  v: 1, lang: 'de', built: '2026-12-03', sources: [],
  sn: { Bank: [['N', ['banco'], 'pt']], Zug: [['N', ['trem', 'comboio'], 'pt'], ['N', ['move'], 'en']], leicht: [['A', ['fácil'], 'pt'], ['N', ['luz'], 'pt']] },
  co: { Bank: ['sitzen auf Bank', 'alt Bank'] }, rg: { Bulle: 'g' },
}

describe('camada léxica (I-21, D-72)', () => {
  it('acha o lema pela grafia exata ou normalizada e junta sentidos, colocações e registro', () => {
    const ix = indexLex(mini)
    expect(lexInfo(ix, undefined, 'bank')).toEqual({ lemma: 'Bank', senses: [['N', ['banco'], 'pt']], colloc: ['sitzen auf Bank', 'alt Bank'], reg: undefined, cefrj: undefined })
    expect(lexInfo(ix, 'Bulle')?.reg).toBe('gíria')
    expect(lexInfo(ix, 'nada')).toBeNull()
    expect(senseLine(mini.sn!.Zug)).toBe('1. trem, comboio · 2. EN: move')
    expect(senseLine(mini.sn!.leicht)).toBe('1. adj. fácil · 2. subst. luz')
  })

  it('carrega uma vez por idioma e recusa arquivo de outro idioma', async () => {
    forgetLex()
    let n = 0
    const get = async () => { n++; return mini }
    expect(await loadLex('de', get)).not.toBeNull()
    await loadLex('de', get)
    expect(n).toBe(1)
    expect(await loadLex('ja', get)).toBeNull()
    expect(validLex({ v: 1, lang: 'de', sources: [], sn: [] })).toBe(false)
    forgetLex()
  })

  it('os 25 arquivos gerados: válidos, < 400 KB, glosas no idioma certo e lemas que existem no pacote', () => {
    const codes = LANGS.map(l => l.code)
    for (const code of codes) {
      const raw = RAW[`./lex/${code}.json`]
      expect(raw, `falta lex/${code}.json`).toBeTruthy()
      expect(new TextEncoder().encode(raw).length).toBeLessThan(400_000)
      const j = JSON.parse(raw)
      expect(validLex(j) && j.lang === code).toBe(true)
      const lemmas = new Set(JSON.parse(PACKS[`./packs/${code}.json`]).lemmas as string[])
      // Um expect por idioma, não por lema: são dezenas de milhares de lemas e o expect por item
      // estourava os 5 s com a máquina carregada.
      const bad: string[] = []
      for (const [l, ss] of Object.entries(j.sn || {}) as [string, any[]][]) {
        if (!lemmas.has(l)) bad.push(`${code}: ${l} não é lema do pacote`)
        if (ss.length > 3) bad.push(`${code}: ${l} tem ${ss.length} sentidos`)
        for (const s of ss) if (s[2] !== 'pt' && s[2] !== 'en') bad.push(`${code}: ${l} com glosa em ${s[2]}`)
      }
      for (const l of Object.keys(j.co || {})) if (!lemmas.has(l)) bad.push(`${code}: ${l} (colocação) não é lema do pacote`)
      expect(bad.slice(0, 20)).toEqual([])
    }
  }, 30_000)
})
