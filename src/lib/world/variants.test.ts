// W21 (issue #156): sorteio dos figurantes (semente → base, cores por região, proporções) e percursos.
import { describe, it, expect } from 'vitest'
import { DE_WORLD, ES_WORLD, worldFor, colliders, resolve } from './worlds'
import { variantFor, extrasFor, extraSource, standInLook, tints, along, routeDist, routesDist, reverseT, KIDS, KID_SIDE_M, kidVariantFor, dogVariantFor, FUR, hashSeed, toLinear, BASES, HAIR, SKIN, REGION, SAME_FACE_M, type Rgb } from './variants'

const ids = Array.from({ length: 400 }, (_, i) => `figurante-${i + 1}`)
const sat = ([r, g, b]: Rgb) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx ? (mx - mn) / mx : 0 }

describe('sorteio do figurante', () => {
  it('a mesma semente dá a mesma pessoa; outra semente, outra', () => {
    expect(variantFor('de', 'figurante-3')).toEqual(variantFor('de', 'figurante-3'))
    expect(hashSeed('de:figurante-3')).toBe(hashSeed('de:figurante-3'))
    const all = new Set(ids.slice(0, 60).map(id => JSON.stringify({ ...variantFor('de', id), seed: '' })))
    expect(all.size).toBeGreaterThan(55)
    expect(variantFor('de', 'figurante-3')).not.toEqual({ ...variantFor('es', 'figurante-3'), seed: 'de:figurante-3' })
  })

  it('altura em 0,92–1,08 e ombro/quadril em ±6%', () => {
    for (const id of ids) {
      const v = variantFor('de', id)
      expect(v.height).toBeGreaterThanOrEqual(0.92); expect(v.height).toBeLessThanOrEqual(1.08)
      expect(v.width).toBeGreaterThanOrEqual(0.94); expect(v.width).toBeLessThanOrEqual(1.06)
    }
  })

  it('usa as 4 bases, os 4 cabelos e os 4 tons de pele; grisalho não entra', () => {
    const vs = ids.map(id => variantFor('de', id))
    expect(new Set(vs.map(v => v.base))).toEqual(new Set(BASES))
    expect(Object.keys(HAIR).sort()).toEqual(['castanho', 'loiro', 'preto', 'ruivo'])
    expect(new Set(vs.map(v => v.hair).filter(Boolean))).toEqual(new Set(Object.keys(HAIR)))
    expect(Object.keys(SKIN)).toHaveLength(4)
    expect(new Set(vs.map(v => v.skin))).toEqual(new Set(Object.keys(SKIN)))
  })

  it('paleta por base: base_m não tem camada de cima; o senhor idoso pode ficar com o cabelo da textura', () => {
    const vs = ids.map(id => variantFor('de', id))
    for (const v of vs) {
      expect(v.colors).toHaveLength(7)
      expect(v.colors[REGION.outro]).toBeNull()
      expect(v.colors[REGION.pele]).toEqual(SKIN[v.skin])
      if (v.base === 'base_m') expect(v.colors[REGION.cima]).toBeNull()
      else expect(v.colors[REGION.cima]).not.toBeNull()
      if (v.base !== 'base_old') expect(v.hair).not.toBeNull()
    }
    expect(vs.some(v => v.base === 'base_old' && v.hair === null)).toBe(true)
    expect(vs.some(v => v.base === 'base_old' && v.hair !== null)).toBe(true)
  })

  it('camada de cima não some sobre a camisa, nem a calça sobre o tronco', () => {
    for (const lang of ['de', 'es', 'ja']) for (const id of ids) {
      const v = variantFor(lang, id), d = (a: Rgb | null, b: Rgb | null) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 1)
      expect(d(v.colors[REGION.cima], v.colors[REGION.camisa]), v.seed).toBeGreaterThan(0.18)
      expect(d(v.colors[REGION.calca], v.colors[REGION.camisa]), v.seed).toBeGreaterThan(0.18)
      expect(d(v.colors[REGION.calca], v.colors[REGION.cima]), v.seed).toBeGreaterThan(0.18)
    }
  })

  it('roupas mudam com o idioma; ruivo menos saturado que o do teste offline (0,62 0,24 0,09)', () => {
    const shirts = (lang: string) => new Set(ids.map(id => variantFor(lang, id).colors[REGION.camisa]!.join()))
    expect([...shirts('de')].filter(c => shirts('es').has(c))).toHaveLength(0)
    expect(shirts('ja')).toEqual(shirts('ko')) // sem paleta própria: neutra
    expect(sat(HAIR.ruivo)).toBeLessThan(sat([0.62, 0.24, 0.09]) - 0.1)
    expect(sat(HAIR.ruivo)).toBeLessThan(sat([0.5, 0.26, 0.14]) - 0.05) // o acobreado ainda saiu laranja no modelo real
    expect(HAIR.ruivo[0]).toBeGreaterThan(HAIR.ruivo[1] * 1.6) // ainda é ruivo
  })

  it('restringe o sorteio às bases que o pacote tem', () => {
    for (const id of ids.slice(0, 50)) expect(variantFor('de', id, ['base_m']).base).toBe('base_m')
  })
})

describe('tint por região', () => {
  const means = [null, [0.5, 0.3, 0.22], [0.02, 0.012, 0.008], [0.4, 0.5, 0.7], [0.8, 0.78, 0.75], [0.01, 0.012, 0.02], [0.05, 0.03, 0.02]]
  const v = variantFor('de', 'figurante-1', ['baker'])

  it('pele: razão por canal; o texel mediano vira exatamente o tom novo', () => {
    const t = tints(v, means)[REGION.pele], skin = SKIN[v.skin].map(toLinear)
    for (let c = 0; c < 3; c++) expect(t.color[c] * (means[1]![c] * t.inv[c]) ** t.color[3]).toBeCloseTo(skin[c], 6)
  })

  it('pele que escurece ganha contraste (expoente > 1); pele que clareia fica na razão pura', () => {
    const dark = tints({ ...v, colors: v.colors.map((c, i) => (i === 1 ? SKIN.escura : c)) }, means)[1]
    const light = tints({ ...v, colors: v.colors.map((c, i) => (i === 1 ? SKIN.clara : c)) }, [null, [0.2, 0.12, 0.08], ...means.slice(2)])[1]
    expect(dark.color[3]).toBeGreaterThan(1); expect(dark.color[3]).toBeLessThan(1.3)
    expect(light.color[3]).toBe(1)
  })

  it('resto: luminância relativa vezes a cor nova; região sem cor, sem média ou "outro" não muda', () => {
    const ts = tints(v, means), shirt = ts[REGION.camisa]
    expect(shirt.inv[0]).toBe(shirt.inv[1]); expect(shirt.inv[1]).toBe(shirt.inv[2])
    expect(ts[REGION.outro].color[3]).toBe(0)
    expect(tints(v, [null, null, null, null, null, null, null]).every(t => t.color[3] === 0)).toBe(true)
    expect(tints({ ...v, colors: v.colors.map(() => null) }, means).every(t => t.color[3] === 0)).toBe(true)
    // loiro sobre cabelo preto: cor muito mais clara que a original entra com expoente < 1
    const blond = tints({ ...v, colors: v.colors.map((c, i) => (i === 2 ? HAIR.loiro : c)) }, means)[2]
    expect(blond.color[3]).toBe(0.75)
  })
})

describe('figurantes da cidade', () => {
  it('percursos não se cruzam nem passam a menos de 1,2 m um do outro (segmento inteiro)', () => {
    for (const w of [DE_WORLD, ES_WORLD]) {
      const ex = extrasFor(w)
      expect(ex.length).toBeGreaterThanOrEqual(5)
      for (let i = 0; i < ex.length; i++) for (let j = i + 1; j < ex.length; j++) expect(routesDist(ex[i].route, ex[j].route)).toBeGreaterThan(1.2)
      // e, andando de verdade, nunca ficam colados (revisão do Codex no #221: 0,013 m em t=124,95 s)
      for (let t = 0; t < 600; t += 0.25) for (let i = 0; i < ex.length; i++) for (let j = i + 1; j < ex.length; j++) {
        const a = along(ex[i], t), b = along(ex[j], t)
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.2)
      }
    }
  }, 30000) // 100 mil expects: estourava os 5 s com a máquina carregada
  it('desvia dos moradores da Campanha e dá meia-volta no mesmo ponto', () => {
    const avoid = [{ x: 18.6, z: -10.1 }, { x: 0, z: 6 }, { x: -8, z: -4 }]
    for (const e of extrasFor(ES_WORLD, 7, BASES, avoid)) for (const p of avoid) expect(routeDist(e.route, p.x, p.z)).toBeGreaterThanOrEqual(1.5)
    const e = extrasFor(DE_WORLD)[0]
    for (const t of [0, 3.3, 17.9, 40.2]) {
      const a = along(e, t), b = along(e, reverseT(e, t))
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1e-6)
      expect(Math.abs(Math.cos(a.yaw - b.yaw) + 1)).toBeLessThan(1e-6)
    }
  })
  it('routesDist acha o cruzamento', () => {
    expect(routesDist([{ x: -1, z: 0 }, { x: 1, z: 0 }], [{ x: 0, z: -1 }, { x: 0, z: 1 }])).toBe(0)
    expect(routesDist([{ x: 0, z: 0 }, { x: 2, z: 0 }], [{ x: 0, z: 2 }, { x: 2, z: 2 }])).toBeCloseTo(2)
  })
  for (const w of [DE_WORLD, ES_WORLD, worldFor('ja', 'こんにちは', '#b91c1c')]) {
    it(`${w.code}: 6 a 8 figurantes estáveis, em chão livre`, () => {
      const a = extrasFor(w), col = colliders(w, w.decor)
      expect(a).toEqual(extrasFor(w))
      expect(a.length).toBeGreaterThanOrEqual(6); expect(a.length).toBeLessThanOrEqual(8)
      expect(new Set(a.map(e => e.id)).size).toBe(a.length)
      for (const e of a) for (let t = 0; t < 120; t += 0.7) {
        const p = along(e, t), [rx, rz] = resolve(w, col, p.x, p.z, 0.5)
        expect(Math.hypot(rx - p.x, rz - p.z), `${e.id} t=${t}`).toBeLessThan(1e-6)
      }
    })

    it(`${w.code}: quem tem o rosto de um personagem com nome fica a ${SAME_FACE_M} m ou mais dele`, () => {
      for (const e of extrasFor(w)) for (const m of w.missionNpcs) {
        const d = routeDist(e.route, m.x, m.z)
        if (m.look.model === e.variant.base) expect(d, `${e.id} × ${m.name}`).toBeGreaterThanOrEqual(SAME_FACE_M)
        expect(d).toBeGreaterThanOrEqual(2.5)
      }
    })
  }

  it('a Frau Yilmaz continua com o próprio modelo e há figurante com a base dela, longe', () => {
    const yilmaz = DE_WORLD.missionNpcs.find(m => m.mission === 'mercado')!
    expect(yilmaz.look.model).toBe('baker')
    // com a base dela como única opção, todos os percursos respeitam a distância
    const only = extrasFor(DE_WORLD, 7, ['baker'])
    expect(only.length).toBeGreaterThanOrEqual(5)
    for (const e of only) expect(routeDist(e.route, yilmaz.x, yilmaz.z)).toBeGreaterThanOrEqual(SAME_FACE_M)
  })

  it('os 7 figurantes da Altstadt usam as 4 bases', () => {
    expect(new Set(extrasFor(DE_WORLD).map(e => e.variant.base))).toEqual(new Set(BASES))
  })

  it('vai e volta: o rumo aponta para onde anda', () => {
    const e = extrasFor(DE_WORLD)[0], p0 = along(e, 10), p1 = along(e, 10.1)
    const d = Math.hypot(p1.x - p0.x, p1.z - p0.z)
    expect(d).toBeGreaterThan(0.05); expect(d).toBeLessThan(0.2)
    expect(Math.sin(p0.yaw)).toBeCloseTo((p1.x - p0.x) / d, 1)
    expect(Math.cos(p0.yaw)).toBeCloseTo((p1.z - p0.z) / d, 1)
  })

  it('sem base com máscara, sem figurante', () => { expect(extrasFor(DE_WORLD, 7, [])).toEqual([]) })
})

describe('famílias e cães (acompanhantes)', () => {
  const comp = { kids: KIDS, dog: true, families: 2, dogs: 2 }
  for (const w of [DE_WORLD, ES_WORLD]) {
    it(`${w.code}: até 2 crianças e 2 cães, cada um com um adulto, criança a no máximo 1,5 m durante 600 s`, () => {
      const ex = extrasFor(w, 7, BASES, [], comp)
      const kids = ex.filter(e => e.kind === 'crianca'), dogs = ex.filter(e => e.kind === 'cao')
      expect(kids.length).toBeGreaterThanOrEqual(1); expect(kids.length).toBeLessThanOrEqual(2)
      expect(dogs.length).toBeGreaterThanOrEqual(1); expect(dogs.length).toBeLessThanOrEqual(2)
      const byId = new Map(ex.map(e => [e.id, e]))
      const leaders = [...kids, ...dogs].map(e => e.follow!.leader)
      expect(new Set(leaders).size).toBe(leaders.length)              // um acompanhante por adulto
      for (const f of [...kids, ...dogs]) {
        const lead = byId.get(f.follow!.leader)!
        expect(lead.kind).toBe('adulto'); expect(lead.variant.base).not.toBe('baker')
        expect(KIDS.includes(f.variant.base as never) || f.variant.base === 'dog').toBe(true)
        for (let t = 0; t < 600; t += 0.5) {
          const a = along(lead, t), b = along(f, t)
          const d = Math.hypot(a.x - b.x, a.z - b.z)
          expect(d).toBeLessThanOrEqual(1.5)
          if (f.kind === 'crianca') expect(d).toBeCloseTo(KID_SIDE_M, 2)
        }
      }
      // ninguém atravessa ninguém: fora do próprio par, mais de 1,2 m entre quaisquer dois a cada 0,5 s
      for (let t = 0; t < 600; t += 0.5) for (let i = 0; i < ex.length; i++) for (let j = i + 1; j < ex.length; j++) {
        const [p, q] = [ex[i], ex[j]]
        if (p.follow?.leader === q.id || q.follow?.leader === p.id || (p.follow && p.follow.leader === q.follow?.leader)) continue
        const a = along(p, t), b = along(q, t)
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.2)
      }
      // percurso do acompanhante também em chão livre
      const col = colliders(w, w.decor)
      for (const f of [...kids, ...dogs]) for (const p of f.route) { const [rx, rz] = resolve(w, col, p.x, p.z, 0.4); expect(Math.hypot(rx - p.x, rz - p.z)).toBeLessThan(1e-6) }
    })
  }
  it('sem as opções (celular), só adultos', () => {
    const ex = extrasFor(DE_WORLD, 3, BASES, [])
    expect(ex.length).toBeLessThanOrEqual(3)
    expect(ex.every(e => e.kind === 'adulto' && !e.follow)).toBe(true)
  })
  it('criança herda a pele do adulto; cão tem pelagem da lista', () => {
    const parent = variantFor('de', 'figurante-1', ['base_m'])
    const k = kidVariantFor('de', 'figurante-1-filho', 'kid_girl', parent)
    expect(k.base).toBe('kid_girl'); expect(k.colors[1]).toEqual(parent.colors[1]); expect(k.skin).toBe(parent.skin)
    const d = dogVariantFor('de', 'x')
    expect(d.base).toBe('dog'); expect(Object.keys(FUR)).toContain(d.hair)
    expect(d.height).toBeGreaterThanOrEqual(0.85); expect(d.height).toBeLessThanOrEqual(1.15)
  })
})

describe('ordem do corpo do figurante (Meshy > peças #148 > kit)', () => {
  const site = { coarse: false, artifact: false }
  it('base do Meshy com máscara vem primeiro, mesmo com as peças no pacote e no celular', () => {
    expect(extraSource({ ...site, bases: 4, parts: true })).toBe('meshy')
    expect(extraSource({ ...site, bases: 1, parts: false })).toBe('meshy')
    expect(extraSource({ bases: 2, parts: false, coarse: true, artifact: false })).toBe('meshy')
  })
  it('sem base: peças por semente; sem peças: kit', () => {
    expect(extraSource({ ...site, bases: 0, parts: true })).toBe('pecas')
    expect(extraSource({ ...site, bases: 0, parts: false })).toBe('kit')
  })
  it('celular e Artifact sem base ficam sem figurante', () => {
    expect(extraSource({ bases: 0, parts: true, coarse: true, artifact: false })).toBeNull()
    expect(extraSource({ bases: 0, parts: false, coarse: false, artifact: true })).toBeNull()
  })
  it('substituto: mesma semente, mesma pessoa; cores da paleta em hex; a base da Frau Yilmaz fica com o vestido', () => {
    for (const e of extrasFor(DE_WORLD)) {
      const a = standInLook(e.variant)
      expect(a).toEqual(standInLook(e.variant))
      expect(a.seed).toBe(e.variant.seed); expect(a.scale).toBe(e.variant.height)
      for (const c of Object.values(a.colors!)) expect(c).toMatch(/^#[0-9a-f]{6}$/)
      if (e.variant.base === 'baker') expect(a.model).toBe('dress')
      expect(['man', 'shirt', 'suit', 'woman', 'dress', 'alt']).toContain(a.model)
    }
  })
})
