import { describe, expect, it } from 'vitest'
import catalog from './people-parts.json'
import { drawOutfit, outfitCost, seedOf, type PartsManifest, type Part, type Sex } from './parts'

// Manifest mínimo com a mesma forma do que scripts/world/hd_parts.mjs grava, montado do catálogo do repositório.
function manifest(): PartsManifest {
  const parts: Part[] = []
  for (const sex of ['f', 'm'] as Sex[]) {
    let bit = 0
    for (const p of catalog.parts) {
      if (!p.sex.includes(sex)) continue
      parts.push({ id: p.id, slot: p.slot as Part['slot'], sex, title: p.title, file: `hd/people/parts/${sex}/${p.id}.glb`, bytes: 300_000, sha256: '', tris: 3000, maskBit: p.slot === 'hair' ? null : bit++, plaid: (p as { plaid?: boolean }).plaid, author: p.author, license: p.license, source: p.pack })
    }
  }
  const body = (sex: Sex) => ({ file: `hd/people/parts/${sex}/body.glb`, bytes: 380_000, sha256: '', title: catalog.bodies[sex].title, h: catalog.bodies[sex].h, tris: 27_000, faces: catalog.faces.map(f => f.id), author: '', license: 'CC0-1.0' })
  return {
    version: 1, bodies: { f: body('f'), m: body('m') }, parts,
    skins: catalog.skins.map(s => ({ id: s.id, sex: s.sex as Sex, tone: s.tone, file: `hd/people/parts/skins/${s.id}.webp`, normal: `hd/people/parts/skins/${s.id}-n.webp`, bytes: 100_000, sha256: '', author: s.author, license: s.license, source: s.pack })),
    faces: catalog.faces.map(f => ({ id: f.id, title: f.title })), palettes: catalog.palettes as PartsManifest['palettes'],
  }
}

describe('sorteio de peças dos NPCs (issue #138)', () => {
  const m = manifest()

  it('a mesma semente dá a mesma pessoa', () => {
    for (const seed of ['de:npc-1', 'es:npc-1', 'de:consulta']) expect(drawOutfit(m, seed)).toEqual(drawOutfit(m, seed))
    expect(seedOf('de:npc-1')).toBe(seedOf('de:npc-1'))
    expect(seedOf('de:npc-1')).not.toBe(seedOf('de:npc-2'))
  })

  it('moradores vizinhos saem diferentes entre si', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 14; i++) {
      const o = drawOutfit(m, `de:npc-${i}`)!
      seen.add(JSON.stringify([o.sex, o.skin, o.parts, o.tint]))
    }
    expect(seen.size).toBe(14)
  })

  it('só combina peças do mesmo sexo do corpo e respeita o sexo pedido', () => {
    for (let i = 0; i < 200; i++) {
      const sex: Sex = i % 2 ? 'f' : 'm'
      const o = drawOutfit(m, `x:${i}`, sex)!
      expect(o.sex).toBe(sex)
      expect(m.skins.find(s => s.id === o.skin)!.sex).toBe(sex)
      for (const [slot, id] of Object.entries(o.parts)) {
        const p = m.parts.find(x => x.id === id && x.sex === sex)
        expect(p, `${id} em ${sex}`).toBeTruthy()
        expect(p!.slot).toBe(slot)
        expect(m.palettes[p!.slot]).toContain(o.tint[p!.slot])
      }
      expect(o.face).toHaveLength(m.faces.length)
      expect(Math.max(...o.face)).toBeLessThanOrEqual(1)
      expect(o.scale).toBeGreaterThan(0.95)
      expect(o.scale).toBeLessThan(1.05)
    }
  })

  it('a máscara do corpo soma os bits das roupas escolhidas e usa todas as peças ao longo de muitas sementes', () => {
    const used = new Set<string>()
    for (let i = 0; i < 600; i++) {
      const o = drawOutfit(m, `y:${i}`)!
      let mask = 0
      for (const id of Object.values(o.parts)) {
        const p = m.parts.find(x => x.id === id && x.sex === o.sex)!
        if (p.maskBit != null) mask |= 1 << p.maskBit
        used.add(`${o.sex}/${id}`)
      }
      expect(o.mask).toBe(mask)
    }
    expect(used.size).toBe(m.parts.length)
    expect(outfitCost(m, drawOutfit(m, 'y:1')!).bytes).toBeGreaterThan(0)
  })

  it('sem corpo ou sem peça de um tipo, devolve null (o motor cai na versão de um arquivo)', () => {
    expect(drawOutfit({ ...m, parts: m.parts.filter(p => p.slot !== 'shoes') }, 'a')).toBeNull()
    expect(drawOutfit({ ...m, skins: [] }, 'a')).toBeNull()
  })

  it('catálogo: toda peça, pele e base é CC0 com autor e pacote de origem; até 12 roupas com máscara por sexo', () => {
    for (const x of [...catalog.parts, ...catalog.skins, ...catalog.face]) {
      expect(x.license).toBe('CC0-1.0')
      expect(x.author.length).toBeGreaterThan(2)
      expect(x.pack).toMatch(/^(makehuman_system_assets|[a-z]+\d\d_cc0)$/)
    }
    for (const sex of ['f', 'm']) {
      expect(catalog.parts.filter(p => p.sex.includes(sex) && p.slot !== 'hair').length).toBeLessThanOrEqual(12)
      for (const slot of ['hair', 'top', 'bottom', 'shoes']) expect(catalog.parts.filter(p => p.sex.includes(sex) && p.slot === slot).length).toBeGreaterThanOrEqual(2)
    }
  })
})
