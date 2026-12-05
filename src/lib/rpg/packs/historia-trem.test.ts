import { describe, it, expect } from 'vitest'
import { HISTORIA_TREM, TREM_LINES, TREM_MEMORIA, tremLineFor, tremQuest } from './historia-trem'
import { WORLD_CATALOG, WORLD_NPCS, storyOf } from '../stories'
import { validate } from '../validate'
import { options, start, step } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { bandIx, hasChunk, unitById } from '../curriculum'

const q = tremQuest()
const cat = WORLD_CATALOG
const play = (path: string[], inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, cat, run, inv, id)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}
const livres = (r: ReturnType<typeof play>) => options(q, r.run, r.inv).filter(o => !o.bloqueio).map(o => o.edge.id)

describe('episódio histórico: o primeiro trem (1845)', () => {
  it('passa no validador anti-softlock', () => {
    expect(validate(q, cat).erros).toEqual([])
  })

  it('sem investigar só dá para vender ou guardar; investigar abre a família e o museu', () => {
    const cedo = play(['hs-brandt', 'hs-entscheiden'])
    expect(livres(cedo)).toEqual(['hs-verkaufen', 'hs-behalten', 'hs-entscheidung-zurueck'])
    const tudo = play(['hs-brandt', 'hs-gravur', 'hs-zum-archiv', 'hs-lenz', 'hs-deduzir-jornal', 'hs-entscheiden'])
    expect(livres(tudo)).toEqual(['hs-jonas', 'hs-jonas-ajuda', 'hs-museum', 'hs-verkaufen', 'hs-behalten', 'hs-entscheidung-zurueck'])
    const fim = step(q, cat, tudo.run, tudo.inv, 'hs-jonas')
    expect(fim.ok && fim.run.terminada).toBe(true)
    expect(fim.ok && fim.inv.items['hs-brezel-uhr']).toBe(1)
    expect(fim.ok && fim.inv.items['hs-uhr']).toBeUndefined()
  })

  it('vender paga uma vez; guardar mantém o relógio na estante', () => {
    const v = play(['hs-zettel', 'hs-entscheiden', 'hs-verkaufen'])
    expect(v.inv.items.euro).toBe(25)
    const g = play(['hs-zettel', 'hs-karte', 'hs-gravur', 'hs-deduzir', 'hs-entscheiden', 'hs-behalten'])
    expect(g.inv.items['hs-uhr']).toBe(1)
  })

  it('falas seguem o arquiteto: unidades da língua, chunk no texto, faixa e B1 maior', () => {
    for (const n of q.nos) for (const e of n.saidas) if (e.desafio) {
      const l = tremLineFor(e.id)
      expect(l, e.id).toBeTruthy()
      expect(l!.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l!.npc, e.id).toBe(e.npc)
    }
    for (const l of TREM_LINES) {
      for (const [lvl, v] of Object.entries(l.nivel)) {
        expect(new Set(v.opcoes).size).toBe(v.opcoes.length)
        expect(v.porque.length, l.id).toBe(v.opcoes.length)
        if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
        for (const id of v.ensina) {
          const u = unitById(id)!
          expect(u, `${l.id}/${lvl}: ${id}`).toBeTruthy()
          expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
          expect(bandIx(u.faixa)).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
        }
      }
      expect(l.nivel.B1.fala.length, l.id).toBeGreaterThan(l.nivel.A0.fala.length)
    }
  })

  it('memórias, elenco e registro no mundo', () => {
    for (const n of q.nos) for (const e of n.saidas) if (e.lembra) expect(TREM_MEMORIA[e.lembra.npc]?.[e.lembra.fato], e.id).toBeTruthy()
    for (const n of q.nos) for (const e of n.saidas) if (e.npc) expect(WORLD_NPCS[e.npc], e.npc).toBeTruthy()
    expect(storyOf('hs-trem', 'B1')?.def.id).toBe('hs-trem')
    expect(HISTORIA_TREM.items.every(i => cat.has(i.id))).toBe(true)
  })
})
