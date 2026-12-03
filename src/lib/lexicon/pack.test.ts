import { describe, it, expect } from 'vitest'
import { indexPack, lemmaOf } from '../../data/lang/pack'
import { lemmaKey, wordStatus, encounterItems, type LexData } from './index'
import { profile } from '../words'

const RAW = import.meta.glob('../../data/lang/packs/{de,ja,ar}.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const pack = (code: string) => indexPack(JSON.parse(RAW[`../../data/lang/packs/${code}.json`]))
const withPack = (code: string, d: LexData): LexData => { const ix = pack(code); return { ...d, lem: k => { const r = lemmaOf(ix, k); return r ? lemmaKey(r.lemma) : undefined } } }

describe('lemas do pacote do W10 no léxico', () => {
  it('de: flexões de lemas conhecidos sobem a cobertura; lema próprio vence o do pacote', () => {
    const text = 'Der Patient ging gestern ins Krankenhaus, weil er seit Tagen schlechter atmete und die Ärzte ihn sahen.'
    const known = ['der', 'patient', 'gehen', 'gestern', 'ins', 'krankenhaus', 'weil', 'er', 'seit', 'tag', 'schlecht', 'und', 'die', 'arzt', 'sehen', 'atmen']
    const base: LexData = { lex: new Set(known), cards: [], lx: {} }
    const before = profile(base, text, 'de'), after = profile(withPack('de', base), text, 'de')
    expect(after.cov).toBeGreaterThan(before.cov)
    expect(wordStatus(withPack('de', base), 'ging')).toBe(4)
    expect(wordStatus(base, 'ging')).toBe(0)
    const own: LexData = withPack('de', { lex: new Set(['x']), cards: [], lx: { ging: { l: 'x' } } })
    expect(wordStatus(own, 'ging')).toBe(4)
    expect(+(before.cov * 100).toFixed(1)).toBe(58.8); expect(+(after.cov * 100).toFixed(1)).toBe(94.1)
  })
  it('ar e ja: encontros levam o lema do pacote quando há', () => {
    const ar = withPack('ar', { lex: new Set(), cards: [], lx: {} })
    const items = encounterItems(ar, ['المستشفى', 'الأطباء'])
    expect(items.length).toBeGreaterThanOrEqual(2)
    const ja = withPack('ja', { lex: new Set(), cards: [], lx: {} })
    expect(encounterItems(ja, ['病院']).includes('病院')).toBe(true)
  })
})
