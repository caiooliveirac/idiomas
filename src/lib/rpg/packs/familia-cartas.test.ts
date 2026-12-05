import { describe, it, expect } from 'vitest'
import { CARTAS_BOND, CARTAS_LINES, CARTAS_MEMORIA, cartasLineFor, cartasQuest, cartasQuests } from './familia-cartas'
import { concluir, convites, disponiveis, emptyWorld, lembranca, responder, tick } from '../bonds'
import { BONDS, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../stories'
import { validate } from '../validate'
import { start, step, type Run } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { bandIx, hasChunk, unitById } from '../curriculum'
import { SKILLS } from '../skills'

const walk = (id: string, edges: string[], inv: Inventory = emptyInventory()) => {
  const def = cartasQuest(id)!
  let run: Run = start(def)
  for (const e of edges) {
    const r = step(def, WORLD_CATALOG, run, inv, e, {})
    if (r.ok === false) throw new Error(`${id}/${e}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('cartas da bisavó: quests', () => {
  it('as três quests passam no validador anti-softlock', () => {
    for (const q of cartasQuests()) expect(validate(q, WORLD_CATALOG).erros, q.id).toEqual([])
  })

  it('está registrada no mundo: vínculo, NPCs e história', () => {
    expect(BONDS.some(b => b.id === CARTAS_BOND.id)).toBe(true)
    expect(WORLD_NPCS['claire-roux'].lingua).toBe('fr')
    expect(WORLD_NPCS['fam-mae'].lingua).toBe('pt')
    for (const c of CARTAS_BOND.capitulos) expect(storyOf(c.quest, 'A0'), c.quest).toBeTruthy()
  })

  it('várias soluções: com alemão, sem ler nada, ou deixando o padre escrever', () => {
    const a = walk('famc-briefe', ['aufmachen', 'famc-brief1', 'famc-keller', 'famc-lettre'])
    expect(a.run.terminada).toBe(true)
    expect(a.inv.items['famc-briefe']).toBe(1)
    const b = walk('famc-briefe', ['aufmachen', 'umschlag', 'weinstube', 'pfarrer-schreibt'])
    expect(b.run.terminada).toBe(true)
    const c = walk('famc-briefe', ['aufmachen', 'famc-brief1-ajuda', 'famc-adressbuch', 'famc-lettre-ajuda'])
    expect(c.run.terminada).toBe(true)
  })

  it('a foto de 1953 vem de qualquer jeito, e uma vez só', () => {
    for (const fim of ['famc-bonjour', 'fotos-zeigen', 'zettel-claire']) {
      const r = walk('famc-claire', ['famc-reponse', 'schild', fim])
      expect(r.run.terminada, fim).toBe(true)
      expect(r.inv.items['famc-foto-1953'], fim).toBe(1)
    }
  })

  it('na cozinha, o tradutor do celular também resolve, e a Claire lembra disso', () => {
    const r = walk('famc-kueche', ['tradutor-1', 'tradutor-2', 'tradutor-3'])
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['famc-album']).toBe(1)
  })

  it('o francês da Claire só vale nos lugares onde ela está; sem a declaração, o validador recusa', () => {
    const def = cartasQuest('famc-kueche')!
    const sem = { ...def, nos: def.nos.map(n => ({ ...n, linguas: undefined })) }
    expect(validate(sem, WORLD_CATALOG).erros.some(e => /desafio em fr/.test(e))).toBe(true)
  })

  it('a passagem do arquivo treina Investigação', () => {
    const ids = new Set(SKILLS.map(s => s.id))
    for (const q of cartasQuests()) for (const n of q.nos) for (const e of n.saidas) for (const t of e.treina || [])
      expect(ids.has(t), `${e.id}: ${t}`).toBe(true)
  })
})

describe('cartas da bisavó: vínculo e memória', () => {
  it('três capítulos em dias jogados diferentes; recusar não volta como cobrança, mas fica disponível', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    const ids = () => convites([CARTAS_BOND], w).map(c => c.capitulo.id)
    expect(ids()).toEqual(['briefe'])
    w = responder(w, CARTAS_BOND.id, 'briefe', 'recusar')
    w = tick(w, '2026-12-06')
    expect(ids()).toEqual([])
    expect(disponiveis(CARTAS_BOND, w).map(c => c.id)).toEqual(['briefe'])
    w = concluir(w, CARTAS_BOND, 'briefe')
    expect(ids()).toEqual([])
    w = tick(w, '2026-12-07')
    expect(ids()).toEqual(['claire'])
    w = concluir(w, CARTAS_BOND, 'claire')
    w = tick(w, '2027-02-01')
    expect(ids()).toEqual(['kueche'])
  })

  it('a Frau Keller fica sabendo da Claire', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    w = concluir(w, CARTAS_BOND, 'briefe')
    w = concluir(w, CARTAS_BOND, 'claire')
    expect(lembranca(w, 'frau-keller', CARTAS_MEMORIA['frau-keller'])?.fato).toBe('soube:familia-cartas:claire')
  })

  it('todo fato lembrado por uma passagem tem fala', () => {
    for (const q of cartasQuests()) for (const n of q.nos) for (const e of n.saidas) if (e.lembra)
      expect(CARTAS_MEMORIA[e.lembra.npc]?.[e.lembra.fato], `${q.id}/${e.id}`).toBeDefined()
  })
})

describe('cartas da bisavó: falas', () => {
  it('todo desafio tem fala na mesma língua, modalidade e NPC', () => {
    for (const q of cartasQuests()) for (const n of q.nos) for (const e of n.saidas) if (e.desafio) {
      const l = cartasLineFor(e.id)
      expect(l, e.id).toBeTruthy()
      expect(l!.lingua).toBe(e.desafio.lingua)
      expect(l!.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l!.npc).toBe(e.npc)
    }
  })

  it('regras do arquiteto das falas', () => {
    for (const l of CARTAS_LINES) {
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
