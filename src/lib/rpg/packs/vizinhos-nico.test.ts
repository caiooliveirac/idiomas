import { describe, it, expect } from 'vitest'
import { NICO_BOND, NICO_LINES, NICO_MEMORIA, nicoLineFor, nicoQuest, nicoQuests } from './vizinhos-nico'
import { concluir, convites, disponiveis, emptyWorld, lembranca, responder, tick } from '../bonds'
import { BONDS, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../stories'
import { validate } from '../validate'
import { start, step, options, type Ctx, type Run } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { bandIx, hasChunk, unitById } from '../curriculum'
import { ondeEsta } from '../routines'

const walk = (id: string, edges: string[], inv: Inventory = emptyInventory(), ctx: Ctx = {}) => {
  const def = nicoQuest(id)!
  let run: Run = start(def)
  for (const e of edges) {
    const r = step(def, WORLD_CATALOG, run, inv, e, ctx)
    if (r.ok === false) throw new Error(`${id}/${e}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('o Nico: quests', () => {
  it('as três quests passam no validador anti-softlock', () => {
    for (const q of nicoQuests()) expect(validate(q, WORLD_CATALOG).erros, q.id).toEqual([])
  })

  it('está registrado no mundo, com rotina na Dreisam', () => {
    expect(BONDS.some(b => b.id === NICO_BOND.id)).toBe(true)
    expect(WORLD_NPCS['viz-touristin'].lingua).toBe('fr')
    for (const c of NICO_BOND.capitulos) expect(storyOf(c.quest, 'A0'), c.quest).toBeTruthy()
    expect(ondeEsta('nico-brugger', new Date('2026-12-07T09:00:00'))?.lugar.id).toBe('dreisam')
  })

  it('pneu: oficina e instruções, Fabricação 1, ou levar a entrega', () => {
    expect(walk('viz-platten', ['viz-nico', 'werkstatt-gehen', 'viz-werkstatt', 'viz-flicken']).run.terminada).toBe(true)
    expect(walk('viz-platten', ['hinsehen', 'lieferung']).run.terminada).toBe(true)
    const def = nicoQuest('viz-platten')!
    const run = walk('viz-platten', ['hinsehen']).run
    expect(options(def, run, emptyInventory()).find(o => o.edge.id === 'selbst-flicken')!.bloqueio).toBeTruthy()
    expect(walk('viz-platten', ['hinsehen', 'selbst-flicken'], emptyInventory(), { skills: { fabricacao: 1 } }).run.terminada).toBe(true)
  })

  it('a ideia: só aponta o furo quem leu o guardanapo; a briga tem reparação e a licença sai uma vez', () => {
    const def = nicoQuest('viz-idee')!
    const semLer = walk('viz-idee', ['nicken', 'nicht-lesen']).run
    expect(options(def, semLer, emptyInventory()).find(o => o.edge.id === 'viz-bedenken')!.bloqueio).toBeTruthy()
    const paz = walk('viz-idee', ['nicken', 'viz-serviette', 'viz-bedenken', 'viz-versoehnen', 'viz-formular'])
    expect(paz.run.terminada).toBe(true)
    expect(paz.inv.items['viz-vertrag']).toBe(1)
    expect(paz.inv.items['viz-genehmigung']).toBe(1)
    const esfriou = walk('viz-idee', ['nicken', 'viz-serviette', 'viz-bedenken', 'abkuehlen'])
    expect(esfriou.run.terminada).toBe(true)
    expect(esfriou.inv.items['viz-vertrag'] || 0).toBe(0)
  })

  it('recusar termina a história sem perder nada; aceitar sem licença também vale', () => {
    const nao = walk('viz-idee', ['viz-idee-hoeren', 'nicht-lesen', 'viz-nein'])
    expect(nao.run.terminada).toBe(true)
    expect(Object.keys(nao.inv.items).length).toBe(0)
    const sim = walk('viz-idee', ['nicken', 'nicht-lesen', 'handschlag', 'spaeter'])
    expect(sim.inv.items['viz-vertrag']).toBe(1)
    expect(sim.inv.items['viz-genehmigung'] || 0).toBe(0)
  })

  it('primeiro dia: com licença fica na praça; sem licença muda para a universidade; o cartão sai uma vez', () => {
    const com = walk('viz-eroeffnung', ['viz-touristen', 'genehmigung-zeigen'], { items: { 'viz-genehmigung': 1, 'viz-vertrag': 1 }, ops: [] })
    expect(com.run.terminada).toBe(true)
    expect(com.inv.items['viz-kaffeekarte']).toBe(1)
    const sem = walk('viz-eroeffnung', ['karte-zeigen', 'viz-ordnungsamt', 'zur-uni'])
    expect(sem.run.terminada).toBe(true)
    expect(sem.inv.items['viz-kaffeekarte']).toBe(1)
    const def = nicoQuest('viz-eroeffnung')!
    expect(options(def, start(def), emptyInventory()).find(o => o.edge.id === 'schuerze')!.bloqueio).toBeTruthy()
  })
})

describe('o Nico: vínculo e memória', () => {
  it('três capítulos em dias jogados diferentes; recusar não volta como cobrança', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    const ids = () => convites([NICO_BOND], w).map(c => c.capitulo.id)
    expect(ids()).toEqual(['platten'])
    w = responder(w, NICO_BOND.id, 'platten', 'recusar')
    w = tick(w, '2026-12-06')
    expect(ids()).toEqual([])
    expect(disponiveis(NICO_BOND, w).map(c => c.id)).toEqual(['platten'])
    w = concluir(w, NICO_BOND, 'platten')
    w = tick(w, '2026-12-07')
    expect(ids()).toEqual(['idee'])
    w = concluir(w, NICO_BOND, 'idee')
    w = tick(w, '2027-01-10')
    expect(ids()).toEqual(['eroeffnung'])
  })

  it('o Jonas fica sabendo da ideia; a Frau Keller, do primeiro dia', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    w = concluir(w, NICO_BOND, 'platten')
    w = concluir(w, NICO_BOND, 'idee')
    expect(lembranca(w, 'jonas-hoffmann', NICO_MEMORIA['jonas-hoffmann'])?.fato).toBe('soube:viz-nico:idee')
    w = concluir(w, NICO_BOND, 'eroeffnung')
    expect(lembranca(w, 'frau-keller', NICO_MEMORIA['frau-keller'])?.fato).toBe('soube:viz-nico:eroeffnung')
  })

  it('todo fato lembrado por uma passagem tem fala', () => {
    for (const q of nicoQuests()) for (const n of q.nos) for (const e of n.saidas) if (e.lembra)
      expect(NICO_MEMORIA[e.lembra.npc]?.[e.lembra.fato], `${q.id}/${e.id}`).toBeDefined()
  })
})

describe('o Nico: falas', () => {
  it('todo desafio tem fala na mesma língua, modalidade e NPC', () => {
    for (const q of nicoQuests()) for (const n of q.nos) for (const e of n.saidas) if (e.desafio) {
      const l = nicoLineFor(e.id)
      expect(l, e.id).toBeTruthy()
      expect(l!.lingua).toBe(e.desafio.lingua)
      expect(l!.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l!.npc).toBe(e.npc)
    }
  })

  it('regras do arquiteto das falas', () => {
    for (const l of NICO_LINES) {
      for (const [lvl, v] of Object.entries(l.nivel)) {
        expect(new Set(v.opcoes).size, l.id).toBe(v.opcoes.length)
        expect(v.porque.length, l.id).toBe(v.opcoes.length)
        if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
        for (const id of v.ensina) {
          const u = unitById(id)!
          expect(u, id).toBeTruthy()
          expect(u.lingua, `${l.id}: ${id}`).toBe(l.lingua)
          expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
          expect(bandIx(u.faixa), `${l.id}/${lvl}: ${id}`).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
        }
      }
      const top = (ids: string[]) => Math.max(...ids.map(id => bandIx(unitById(id)!.faixa)))
      expect(top(l.nivel.B1.ensina) >= top(l.nivel.A0.ensina), l.id).toBe(true)
      expect(l.nivel.B1.fala.length, l.id).toBeGreaterThan(l.nivel.A0.fala.length)
    }
  })
})
