// Contrato dos pacotes de história: toda frente que registra um StoryPack passa por aqui sem escrever teste novo.
import { describe, expect, it } from 'vitest'
import { BONDS, HISTORIAS, PACKS, RELOGIO_ID, WORLD_CATALOG, WORLD_NPCS, storyOf } from './stories'
import { validate } from './validate'
import { unitById } from './curriculum'

const ids = (p: (typeof PACKS)[number]) => [...(p.diario || []).map(h => h.id), ...(p.bonds || []).flatMap(b => b.capitulos.map(c => c.quest)), ...(p.arcos || []).flatMap(a => a.capitulos.map(c => c.quest))]

describe('pacotes de história (StoryPack)', () => {
  it('ids de pacote, item e NPC não colidem entre frentes', () => {
    const packs = PACKS.map(p => p.id)
    expect(new Set(packs).size).toBe(packs.length)
    const items = PACKS.flatMap(p => p.items.map(i => i.id))
    expect(items.filter((x, i) => items.indexOf(x) !== i && x !== 'euro')).toEqual([])
    const npcs = PACKS.flatMap(p => Object.keys(p.npcs))
    expect(npcs.filter((x, i) => npcs.indexOf(x) !== i)).toEqual([])
  })

  // Cada grafo tem seu próprio timeout: o número de histórias cresce com o registro de pacotes.
  for (const p of PACKS) for (const id of ids(p)) for (const lv of ['A0', 'B1'] as const) {
    // A feira das descobertas é o mesmo grafo exaustivo de relogio.test.ts, nas duas faixas.
    // Só ela precisa de margem adicional no CI; os demais casos mantêm 5 s.
    it(`${p.id}: ${id} (${lv}) abre e passa no validador anti-softlock`, () => {
      const s = storyOf(id, lv)
      expect(s, `${p.id}: ${id}`).not.toBeNull()
      const r = validate(s!.def, WORLD_CATALOG)
      expect(r.erros, `${p.id}: ${id} ${lv}`).toEqual([])
    }, id === RELOGIO_ID ? 30_000 : undefined)
  }

  it('todo NPC citado numa quest existe no elenco', () => {
    for (const p of PACKS) for (const id of ids(p)) {
      const def = storyOf(id, 'A0')!.def
      for (const n of def.nos) for (const e of n.saidas) if (e.npc) expect(WORLD_NPCS[e.npc], `${id}: ${e.npc}`).toBeDefined()
    }
  })

  it('toda passagem com desafio tem fala A0 e B1 coerente, na língua do desafio, com unidades do currículo', () => {
    for (const p of PACKS) for (const id of ids(p)) {
      const s = storyOf(id, 'A0')!
      for (const e of s.def.nos.flatMap(n => n.saidas).filter(x => x.desafio)) {
        const l = s.lineFor(e.id)
        expect(l, `${id}: fala de ${e.id}`).toBeDefined()
        expect(l!.lingua).toBe(e.desafio!.lingua)
        expect(l!.modalidade).toBe(e.desafio!.modalidade)
        for (const v of [l!.nivel.A0, l!.nivel.B1]) {
          expect(v.porque.length, `${e.id}`).toBe(v.opcoes.length)
          expect(v.certa).toBeLessThan(v.opcoes.length)
          if (v.opcoesGlosa) expect(v.opcoesGlosa.length).toBe(v.opcoes.length)
          for (const u of v.ensina) expect(unitById(u), `${e.id}: unidade ${u}`).toBeDefined()
        }
      }
    }
  })

  it('elenco único: o mesmo nome não pode ser duas pessoas (ids diferentes), nem repetir moradores do mundo 3D', () => {
    const MUNDO_3D = ['Frau Lindner', 'Frau Kranz', 'Frau Albers', 'Dr. Weber', 'Dr. Ruiz'] // src/lib/world/worlds.ts
    const por: Record<string, string[]> = {}
    for (const p of PACKS) for (const [id, n] of Object.entries(p.npcs)) (por[n.nome] ||= []).includes(id) || por[n.nome].push(id)
    expect(Object.entries(por).filter(([, ids]) => ids.length > 1)).toEqual([])
    expect(Object.keys(por).filter(n => MUNDO_3D.includes(n))).toEqual([])
  })

  it('o diário e os vínculos saem da soma dos pacotes', () => {
    expect(HISTORIAS.length).toBeGreaterThanOrEqual(2)
    expect(BONDS.map(b => b.id)).toContain('luna')
  })
})
