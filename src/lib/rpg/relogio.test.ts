import { describe, it, expect } from 'vitest'
import { RELOGIO_LINES, RELOGIO_NPCS, MEMORIA_FALAS, relogioLineFor, relogioQuest } from './relogio'
import { WORLD_CATALOG, WORLD_NPCS } from './stories'
import { validate } from './validate'
import { options, start, step, type Ctx } from './quest'
import { emptyInventory, type Inventory } from './items'
import { bandIx, hasChunk, unitById } from './curriculum'
import { NIVEIS, cleanSkillLog, nivel, niveis, praticar, treinosDe } from './skills'
import { activeEvents, inWindow, WORLD_EVENTS } from './calendar'
import { registrar } from './provenance'

const q = relogioQuest()
const cat = WORLD_CATALOG
const play = (path: string[], ctx: Ctx = {}, inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, cat, run, inv, id, ctx)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('a feira das descobertas', () => {
  // A exploração exaustiva deste grafo cíclico (incluindo NPCs ausentes e fim do evento)
  // pode ultrapassar 5 s em CI com CPU compartilhada. Preserve todos os cenários.
  it('passa no validador: sem skill, sem evento, sem dinheiro, sem NPC; e o evento acabar no meio não prende', () => {
    const r = validate(q, cat)
    expect(r.erros).toEqual([])
    expect(r.ok).toBe(true)
  }, 30_000)

  it('o caminho mínimo: pedir à vizinha, manual da oficina, guardar em casa', () => {
    const { run, inv } = play(['brandt-uhr', 'keller-kiste', 'zur-werkstatt', 'handbuch', 'einbauen-alt', 'behalten'])
    expect(run.terminada).toBe(true)
    expect(inv.items.kuckucksuhr).toBe(1)
    // com cuco de outra fábrica, a exposição não aceita: só vender ou guardar
    const r = play(['brandt-uhr', 'keller-kiste', 'zur-werkstatt', 'handbuch', 'einbauen-alt'])
    const ids = options(q, r.run, r.inv).filter(o => !o.bloqueio).map(o => o.edge.id)
    expect(ids).toEqual(['verkaufen', 'behalten'])
  })

  it('investigar muda o resultado: descobrir a oficina abre o bisneto, a réplica fiel e a exposição', () => {
    const ctx = { eventos: ['weihnachtsmarkt'] }
    const r = play(['brandt-uhr', 'marke', 'etikett', 'deduzir', 'zum-markt', 'toni-ahne', 'zur-werkstatt', 'sommer-anleitung', 'einbauen-wehrle'], ctx)
    expect(r.run.flags).toContain('amigo-toni')
    const ids = options(q, r.run, r.inv, ctx).filter(o => !o.bloqueio).map(o => o.edge.id)
    expect(ids).toContain('ausstellen-replica')
    const fim = step(q, cat, r.run, r.inv, 'ausstellen-replica', ctx)
    expect(fim.ok && fim.inv.items.plakette).toBe(1)
  })

  it('skill abre rota a mais: Avaliação acha o original e vende melhor; sem ela a opção não aparece', () => {
    const sem = play(['brandt-uhr'])
    expect(options(q, sem.run, sem.inv).find(o => o.edge.id === 'hinterzimmer')!.bloqueio).toMatch(/avaliacao/)
    const ctx = { skills: { avaliacao: 1 } }
    const r = play(['brandt-uhr', 'hinterzimmer', 'zur-werkstatt', 'handbuch', 'einbauen-original', 'verkaufen-original'], ctx)
    expect(r.inv.items.euro).toBe(45)
  })

  it('a banca do visitante só existe no evento; dinheiro de menos bloqueia com motivo', () => {
    const r = play(['brandt-uhr', 'zum-markt'])
    const o = options(q, r.run, r.inv)
    expect(o.find(x => x.edge.id === 'toni-preis')!.bloqueio).toMatch(/weihnachtsmarkt/)
    const o2 = options(q, r.run, r.inv, { eventos: ['weihnachtsmarkt'] })
    expect(o2.find(x => x.edge.id === 'toni-preis')!.bloqueio).toMatch(/euro/)
  })

  it('falas: todo desafio tem fala, NPC conhecido, unidades no texto, i+1 e porquê por opção', () => {
    for (const n of q.nos) for (const e of n.saidas) {
      if (e.npc) expect(WORLD_NPCS[e.npc], e.npc).toBeTruthy()
      if (!e.desafio) continue
      const l = relogioLineFor(e.id)!
      expect(l, e.id).toBeTruthy()
      expect(l.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l.npc).toBe(e.npc)
    }
    for (const l of RELOGIO_LINES) for (const [lvl, v] of Object.entries(l.nivel)) {
      expect(new Set(v.opcoes).size).toBe(v.opcoes.length)
      expect(v.porque.length, l.id).toBe(v.opcoes.length)
      if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
      for (const id of v.ensina) {
        const u = unitById(id)!
        expect(u, id).toBeTruthy()
        expect(u.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
        expect(bandIx(u.faixa)).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
      }
    }
    expect(Object.keys(RELOGIO_NPCS)).toContain('toni-wehrle')
  })

  it('todo fato lembrado tem fala de memória', () => {
    for (const n of q.nos) for (const e of n.saidas) if (e.lembra) expect(MEMORIA_FALAS[e.lembra.npc]?.[e.lembra.fato], `${e.lembra.npc}:${e.lembra.fato}`).toBeTruthy()
  })
})

describe('skills, calendário e procedência', () => {
  it('skill conta ação distinta uma vez (com ou sem ajuda) e sobe por limiar', () => {
    const marke = q.nos[1].saidas.find(e => e.id === 'marke')!
    const ajuda = q.nos[1].saidas.find(e => e.id === 'marke-ajuda')!
    let log = praticar({}, q.id, marke)
    log = praticar(log, q.id, ajuda)
    expect(log.avaliacao).toEqual(['feira-relogio:marke'])
    expect(nivel(log, 'avaliacao')).toBe(0)
    log = praticar(log, 'outra', marke)
    expect(nivel(log, 'avaliacao')).toBe(1)
    expect(niveis(log).avaliacao).toBe(1)
    expect(NIVEIS[0]).toBe(2)
    expect(treinosDe({ id: 'x', acao: 'comprar', texto: '', para: 'y' })).toEqual(['barganha'])
    expect(cleanSkillLog({ a: ['x', 1], b: 'y' })).toEqual({ a: ['x'] })
  })

  it('o mercado de Natal fica ativo na janela e em reprise fora dela', () => {
    const ev = WORLD_EVENTS[0]
    expect(inWindow(ev, new Date(2026, 11, 5))).toBe(true)
    expect(inWindow(ev, new Date(2026, 7, 2))).toBe(false)
    expect(activeEvents(new Date(2026, 7, 2))).toEqual([])
    expect(activeEvents(new Date(2026, 7, 2), ['weihnachtsmarkt'])).toEqual(['weihnachtsmarkt'])
  })

  it('procedência registra a primeira vez e não reescreve', () => {
    const o = { quando: '2026-12-05', lugar: 'x', regiao: 'de-altstadt', quest: q.id, titulo: q.titulo, evento: 'weihnachtsmarkt', com: 'toni-wehrle' }
    const p = registrar({}, emptyInventory(), { items: { tasse: 1, euro: 3 }, ops: [] }, cat, o)
    expect(Object.keys(p)).toEqual(['tasse'])
    expect(registrar(p, emptyInventory(), { items: { tasse: 1 }, ops: [] }, cat, { ...o, quando: '2027-01-01' }).tasse.quando).toBe('2026-12-05')
  })
})
