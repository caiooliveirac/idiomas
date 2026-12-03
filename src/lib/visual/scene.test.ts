import { describe, expect, it } from 'vitest'
import { SCENES } from '../../data/scenes'
import { PACKS, builtinPack } from '../../data/scenes/packs'
import { sanitizeMnemo, sanitizePack, sanitizeScene, sceneSvg, validatePack, validateScene } from './scene'

describe('cenas embutidas', () => {
  it('são 5 e todas validam (inclusive relações conferidas na geometria)', () => {
    expect(SCENES).toHaveLength(5)
    for (const s of SCENES) expect(validateScene(s), s.id).toEqual([])
  })
  it('SVG tem um hotspot r-<chave> por objeto e nenhum código', () => {
    for (const s of SCENES) {
      const svg = sceneSvg(s)
      for (const o of s.objects) expect(svg).toContain(`id="r-${o.k}"`)
      expect(svg).not.toMatch(/<script|on\w+=|href=|foreignObject/i)
    }
  })
  it('cada cena tem pacote completo em de, ja e ar (5 cenas × 3 escritas)', () => {
    for (const lang of ['de', 'ja', 'ar']) for (const s of SCENES) {
      const p = builtinPack(lang, s.id)
      expect(p, `${lang}/${s.id}`).toBeTruthy()
      expect(validatePack(s, p!), `${lang}/${s.id}`).toEqual([])
    }
    expect(PACKS).toHaveLength(15)
  })
  it('alemão: todo substantivo tem artigo; japonês com kanji tem leitura', () => {
    for (const p of PACKS.filter(p => p.lang === 'de')) for (const it of Object.values(p.items)) expect(it.w).toMatch(/^(der|die|das) /)
    for (const p of PACKS.filter(p => p.lang === 'ja')) for (const it of Object.values(p.items)) if (/\p{Script=Han}/u.test(it.w)) expect(it.reading, it.w).toBeTruthy()
  })
})

describe('cena gerada pelo Claude', () => {
  const raw = {
    pt: 'Consultório', env: 'saúde',
    bg: [['r', 0, 0, 800, 500, 'wall']],
    objects: [
      { k: 'desk', pt: 'mesa', shapes: [['r', 200, 300, 300, 20, 'wood']] },
      { k: 'laptop', pt: 'notebook', shapes: [['r', 300, 270, 80, 30, 'steel']] },
      { k: 'Plant!', pt: 'planta', shapes: [['c', 650, 300, 40, 'green'], ['r', 0, 0, 2000, 10, 'red']] },
      { k: 'evil', pt: 'x', shapes: [['script', 1]] },
    ],
    relations: [{ a: 'laptop', rel: 'on', b: 'desk' }, { a: 'laptop', rel: 'under', b: 'desk' }, { a: 'ghost', rel: 'on', b: 'desk' }],
    actions: [{ who: 'laptop', verb: 'glow' }],
  }
  it('limpa chaves, descarta primitivas inválidas e relações falsas', () => {
    const { scene, dropped } = sanitizeScene(raw, 'g-1', '2026-12-03')
    expect(scene).toBeTruthy()
    expect(scene!.objects.map(o => o.k)).toEqual(['desk', 'laptop', 'plant_'])
    expect(scene!.objects[2].shapes).toHaveLength(1)
    expect(scene!.relations).toEqual([{ a: 'laptop', rel: 'on', b: 'desk' }])
    expect(dropped).toHaveLength(2)
    expect(scene!.prov.by).toBe('claude-gerado')
  })
  it('rejeita cena com menos de 3 objetos', () => {
    expect(sanitizeScene({ objects: raw.objects.slice(0, 2) }, 'g-2', 'd').scene).toBeNull()
  })
  it('pacote gerado: valida cobertura e respostas', () => {
    const s = SCENES[0]
    const ok = { items: Object.fromEntries(s.objects.map(o => [o.k, { w: 'x ' + o.k, lemma: o.k }])), rel: s.relations.map(() => 'frase'), ins: [{ t: 'tap', a: 'cat' }, { t: 'bad', a: 'nope' }], act: ['A gata dorme.'] }
    const r = sanitizePack(ok, s, 'pl', 'd')
    expect(r.errors).toEqual([])
    expect(r.pack!.ins).toHaveLength(1)
    expect(r.pack!.act[0]).toEqual({ t: 'A gata dorme.', a: 'cat' })
    const bad = sanitizePack({ ...ok, items: {} }, s, 'pl', 'd')
    expect(bad.pack).toBeNull()
  })
  it('mnemônico: só primitivas válidas dentro de 400×260', () => {
    expect(sanitizeMnemo({ caption: 'x', shapes: [['c', 50, 50, 20, 'red'], ['r', 10, 10, 50, 50, 'blue'], ['r', 0, 0, 900, 10, 'red']] })!.shapes).toHaveLength(2)
    expect(sanitizeMnemo({ shapes: [['c', 50, 50, 20, 'red']] })).toBeNull()
  })
})
