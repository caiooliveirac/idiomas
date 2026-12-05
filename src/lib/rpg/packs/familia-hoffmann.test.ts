import { describe, it, expect } from 'vitest'
import { FAM_BOND, FAM_LINES, FAM_MEMORIA, famLineFor, famQuest, famQuests } from './familia-hoffmann'
import { LUNA_BOND } from '../luna'
import { concluir, convites, emptyWorld, lembranca, responder, tick } from '../bonds'
import { WORLD_CATALOG } from '../stories'
import { validate } from '../validate'
import { start, step, options, type Run } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { bandIx, hasChunk, unitById } from '../curriculum'

const walk = (id: string, edges: string[], inv: Inventory = emptyInventory(), ctx = {}) => {
  const def = famQuest(id)!
  let run: Run = start(def)
  for (const e of edges) {
    const r = step(def, WORLD_CATALOG, run, inv, e, ctx)
    if (r.ok === false) throw new Error(`${id}/${e}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('família Hoffmann: quests', () => {
  it('as três quests passam no validador anti-softlock', () => {
    for (const q of famQuests()) expect(validate(q, WORLD_CATALOG).erros, q.id).toEqual([])
  })

  it('a rota da Luna só existe com a Luna junto, e não é a única', () => {
    const def = famQuest('familia-ball')!
    const run = walk('familia-ball', ['bachle-sehen']).run
    const semLuna = options(def, run, emptyInventory()).find(o => o.edge.id === 'luna-hol')!
    expect(semLuna.bloqueio).toBe('só com: luna')
    const comLuna = options(def, run, emptyInventory(), { companheiros: ['luna'] }).find(o => o.edge.id === 'luna-hol')!
    expect(comLuna.bloqueio).toBeNull()
    const r = walk('familia-ball', ['bachle-sehen', 'luna-hol', 'ball-mia'], emptyInventory(), { companheiros: ['luna'] })
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['fam-bild-ball']).toBe(1)
    expect(r.inv.items['fam-ball'] || 0).toBe(0)
  })

  it('chocolate: com desculpa, sem desculpa ou sem chocolate; o cartão sai uma vez só', () => {
    const din: Inventory = { items: { euro: 5 }, ops: [] }
    const a = walk('familia-markt', ['mia-zettel', 'papa-fragen', 'spiel-raten', 'schoko-kaufen', 'entschuldigung'], din)
    expect(a.run.terminada).toBe(true)
    expect(a.inv.items.euro).toBe(4)
    expect(a.inv.items['fam-brezelkarte']).toBe(1)
    const def = famQuest('familia-markt')!
    const noStand = walk('familia-markt', ['mia-zettel', 'papa-fragen', 'spiel-raten', 'schoko-kaufen'], din).run
    expect(options(def, noStand, din).find(o => o.edge.id === 'uebergabe')!.bloqueio).toMatch(/^já feito/)
    // sem dinheiro, recusar com carinho ou seguir em frente continua possível
    const b = walk('familia-markt', ['mia-zettel', 'papa-fragen', 'spiel-raten', 'weitergehen', 'uebergabe'])
    expect(b.run.terminada).toBe(true)
  })

  it('estrelas: binóculo emprestado volta ao Herr Brandt; o embaçado só mostra a Lua', () => {
    const a = walk('familia-sterne', ['plan-zettel', 'fernglas-leihen', 'sternkarte', 'zusammen-schauen', 'brandt-zurueck'])
    expect(a.run.terminada).toBe(true)
    expect(a.inv.items['fam-fernglas-alt'] || 0).toBe(0)
    expect(a.inv.items['fam-foto-saturn']).toBe(1)
    const def = famQuest('familia-sterne')!
    const emb = walk('familia-sterne', ['plan-zettel', 'jonas-fernglas']).run
    expect(options(def, emb, emptyInventory()).find(o => o.edge.id === 'sternkarte')!.bloqueio).toMatch(/^já feito/)
    const b = walk('familia-sterne', ['plan-zettel', 'jonas-fernglas', 'mond-zeigen', 'nach-hause'])
    expect(b.inv.items['fam-bild-mond']).toBe(1)
    expect(b.inv.items['fam-foto-saturn'] || 0).toBe(0)
  })
})

describe('família Hoffmann: vínculo e memória', () => {
  it('três capítulos em dias jogados diferentes, um convite por vez', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    const ids = () => convites([FAM_BOND], w).map(c => c.capitulo.id)
    expect(ids()).toEqual(['ball'])
    w = responder(w, FAM_BOND.id, 'ball', 'aceitar')
    w = concluir(w, FAM_BOND, 'ball')
    expect(ids()).toEqual([])
    w = tick(w, '2026-12-06')
    expect(ids()).toEqual(['markt'])
    w = concluir(w, FAM_BOND, 'markt')
    w = tick(w, '2026-12-07')
    expect(ids()).toEqual([])
    w = tick(w, '2027-03-01') // meses fora contam como um dia jogado
    expect(ids()).toEqual(['sterne'])
  })

  it('vizinhos sabem uns dos outros: a Frau Keller comenta a bola, a Mia comenta a Luna', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    w = concluir(w, FAM_BOND, 'ball')
    expect(lembranca(w, 'frau-keller', FAM_MEMORIA['frau-keller'])?.fala.de).toMatch(/Ball aus dem Bächle/)
    w = concluir(w, LUNA_BOND, 'schlossberg')
    expect(lembranca(w, 'mia-hoffmann', FAM_MEMORIA['mia-hoffmann'])?.fato).toBe('soube:luna:schlossberg')
  })

  it('a desculpa substitui a bronca na fala do Jonas', () => {
    let w = tick(emptyWorld(), '2026-12-05')
    const jonas = () => lembranca(w, 'jonas-hoffmann', FAM_MEMORIA['jonas-hoffmann'])?.fato
    w = { ...w, bonds: { 'jonas-hoffmann': { capitulos: {}, feitoEm: {}, memoria: [{ dia: 1, fato: 'fam-schoko' }] } } }
    expect(jonas()).toBe('fam-schoko')
    w = { ...w, bonds: { 'jonas-hoffmann': { capitulos: {}, feitoEm: {}, memoria: [{ dia: 1, fato: 'fam-schoko' }, { dia: 1, fato: 'fam-entschuldigt' }] } } }
    expect(jonas()).toBe('fam-entschuldigt')
  })

  it('todo fato lembrado por uma passagem tem fala', () => {
    for (const q of famQuests()) for (const n of q.nos) for (const e of n.saidas) if (e.lembra)
      expect(FAM_MEMORIA[e.lembra.npc]?.[e.lembra.fato], `${q.id}/${e.id}`).toBeDefined()
  })
})

describe('família Hoffmann: falas', () => {
  it('todo desafio tem fala na mesma língua, modalidade e NPC', () => {
    for (const q of famQuests()) for (const n of q.nos) for (const e of n.saidas) if (e.desafio) {
      const l = famLineFor(e.id)
      expect(l, e.id).toBeTruthy()
      expect(l!.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l!.npc).toBe(e.npc)
    }
  })

  it('regras do arquiteto das falas', () => {
    for (const l of FAM_LINES) {
      for (const [lvl, v] of Object.entries(l.nivel)) {
        expect(new Set(v.opcoes).size, l.id).toBe(v.opcoes.length)
        expect(v.porque.length, l.id).toBe(v.opcoes.length)
        if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
        for (const id of v.ensina) {
          const u = unitById(id)!
          expect(u, id).toBeTruthy()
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
