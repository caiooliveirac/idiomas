import { describe, it, expect } from 'vitest'
import { TANGO_BOND, TANGO_LINES, TANGO_MEMORIA, tangoLineFor, tangoQuest, tangoQuests } from './vizinhos-tango'
import { concluir, convites, disponiveis, emptyWorld, lembranca, responder, tick } from '../bonds'
import { BONDS, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../stories'
import { validate } from '../validate'
import { start, step, options, type Ctx, type Run } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { bandIx, hasChunk, unitById } from '../curriculum'

const walk = (id: string, edges: string[], inv: Inventory = emptyInventory(), ctx: Ctx = {}) => {
  const def = tangoQuest(id)!
  let run: Run = start(def)
  for (const e of edges) {
    const r = step(def, WORLD_CATALOG, run, inv, e, ctx)
    if (r.ok === false) throw new Error(`${id}/${e}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}


describe('a Valentina: quests', () => {
  it('as três quests passam no validador anti-softlock', () => {
    for (const q of tangoQuests()) expect(validate(q, WORLD_CATALOG).erros, q.id).toEqual([])
  })

  it('está registrada no mundo como vínculo opcional', () => {
    expect(BONDS.some(b => b.id === TANGO_BOND.id && b.tipo === 'romance')).toBe(true)
    expect(WORLD_NPCS['rom-valentina'].lingua).toBe('de')
    for (const c of TANGO_BOND.capitulos) expect(storyOf(c.quest, 'A0'), c.quest).toBeTruthy()
  })

  it('aula: ler o cartaz ou arrancar a tirinha; pedir desculpa, rir ou seguir', () => {
    for (const fim of ['rom-entschuldigung', 'lachen', 'weiter']) {
      const r = walk('rom-kurs', ['abreissen', 'nachmachen', fim])
      expect(r.run.terminada, fim).toBe(true)
      expect(r.inv.items['rom-flyer']).toBe(1)
    }
    expect(walk('rom-kurs', ['rom-flyer', 'rom-schritte', 'rom-entschuldigung']).inv.items['rom-flyer']).toBe(1)
  })

  it('milonga: dá para nem conversar com ela e ainda assim terminar', () => {
    expect(walk('rom-milonga', ['tanzen-andere']).run.terminada).toBe(true)
    expect(walk('rom-milonga', ['rom-fragen', 'rom-geschichte', 'auffordern']).run.terminada).toBe(true)
  })

  it('Schlossberg: declarar, ficar amigos ou só ver o pôr do sol; a foto sai uma vez por qualquer caminho', () => {
    for (const path of [['rom-sagen', 'rom-antwort'], ['rom-sagen', 'laecheln'], ['rom-freunde'], ['aussicht']]) {
      const r = walk('rom-spaziergang', path)
      expect(r.run.terminada, path.join()).toBe(true)
      expect(r.inv.items['rom-foto-schlossberg'], path.join()).toBe(1)
    }
  })
})

describe('a Valentina: vínculo e memória', () => {
  it('três capítulos em dias jogados diferentes; recusar não volta como cobrança', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    const ids = () => convites([TANGO_BOND], w).map(c => c.capitulo.id)
    expect(ids()).toEqual(['kurs'])
    w = responder(w, TANGO_BOND.id, 'kurs', 'recusar')
    w = tick(w, '2026-12-06')
    expect(ids()).toEqual([])
    expect(disponiveis(TANGO_BOND, w).map(c => c.id)).toEqual(['kurs'])
    w = concluir(w, TANGO_BOND, 'kurs')
    w = tick(w, '2026-12-07')
    expect(ids()).toEqual(['milonga'])
    w = concluir(w, TANGO_BOND, 'milonga')
    w = tick(w, '2027-03-01')
    expect(ids()).toEqual(['spaziergang'])
  })

  it('o Nico fica sabendo do passeio', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    for (const c of ['kurs', 'milonga', 'spaziergang']) w = concluir(w, TANGO_BOND, c)
    expect(lembranca(w, 'nico-brugger', TANGO_MEMORIA['nico-brugger'])?.fato).toBe('soube:rom-valentina:spaziergang')
  })

  it('nenhuma fala de memória cobra presença ou ameaça com abandono', () => {
    const textos = Object.values(TANGO_MEMORIA).flatMap(m => Object.values(m).map(f => f.de))
    for (const t of textos) expect(t).not.toMatch(/vermisst|traurig|enttäuscht|warum warst du nicht|allein gelassen/i)
  })

  it('todo fato lembrado por uma passagem tem fala', () => {
    for (const q of tangoQuests()) for (const n of q.nos) for (const e of n.saidas) if (e.lembra)
      expect(TANGO_MEMORIA[e.lembra.npc]?.[e.lembra.fato], `${q.id}/${e.id}`).toBeDefined()
  })
})

describe('a Valentina: falas', () => {
  it('todo desafio tem fala na mesma língua, modalidade e NPC', () => {
    for (const q of tangoQuests()) for (const n of q.nos) for (const e of n.saidas) if (e.desafio) {
      const l = tangoLineFor(e.id)
      expect(l, e.id).toBeTruthy()
      expect(l!.lingua).toBe(e.desafio.lingua)
      expect(l!.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l!.npc).toBe(e.npc)
    }
  })

  it('regras do arquiteto das falas', () => {
    for (const l of TANGO_LINES) {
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
