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

  it.each(LANGS.map(l => l.code))('valida o arquivo léxico gerado (%s)', code => {
    const raw = RAW[`./lex/${code}.json`]
    expect(raw, `falta lex/${code}.json`).toBeTruthy()
    expect(new TextEncoder().encode(raw).length).toBeLessThan(400_000)
    const lex: unknown = JSON.parse(raw)
    if (!validLex(lex) || lex.lang !== code) throw new Error(`formato ou idioma inválido em lex/${code}.json`)
    const lemmas = new Set(JSON.parse(PACKS[`./packs/${code}.json`]).lemmas as string[])
    for (const [lemma, senses] of Object.entries(lex.sn ?? {})) {
      if (!lemmas.has(lemma)) throw new Error(`lema ausente do pacote: ${lemma}`)
      if (senses.length > 3) throw new Error(`mais de três sentidos para ${lemma}`)
      for (const sense of senses) {
        if (sense[2] !== 'pt' && sense[2] !== 'en') {
          throw new Error(`idioma de glosa inválido para ${lemma}: ${sense[2]}`)
        }
      }
    }
    for (const lemma of Object.keys(lex.co ?? {})) {
      if (!lemmas.has(lemma)) throw new Error(`lema de colocação ausente do pacote: ${lemma}`)
    }
  })
})
