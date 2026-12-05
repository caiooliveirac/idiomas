import { describe, it, expect } from 'vitest'
import { MISTERIO_PAO, PAO_ARC, PAO_LINES, PAO_MEMORIA, PAO_NPCS, paoLineFor, paoQuest1, paoQuest2, paoQuest3 } from './misterio-pao'
import { WORLD_CATALOG, WORLD_NPCS, storyOf } from '../stories'
import { validate } from '../validate'
import { options, start, step, type Ctx, type QuestDef } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { UNITS, bandIx, hasChunk, unitById } from '../curriculum'
import { chapters, cleanArcLog, concluirCapitulo, fiosSoltos } from '../arcos'
import { PILOT_LINES } from '../pilotLines'
import { LUNA_LINES } from '../luna'
import { RELOGIO_LINES } from '../relogio'
import { FAM_LINES } from './familia-hoffmann'
import { MINKA_LINES } from './cidade-minka'
import { CASA_LINES } from './casa-wohnung'
import { UNTERMIETE_LINES } from './casa-untermiete'

const cat = WORLD_CATALOG
const quests = [paoQuest1(), paoQuest2(), paoQuest3()]
const play = (q: QuestDef, path: string[], ctx: Ctx = {}, inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, cat, run, inv, id, ctx)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}
const livres = (q: QuestDef, r: ReturnType<typeof play>, ctx: Ctx = {}) => options(q, r.run, r.inv, ctx).filter(o => !o.bloqueio).map(o => o.edge.id)

describe('mistério: o pão que encolheu', () => {
  it('os três capítulos passam no validador (sem skill, sem NPC, sem item do capítulo anterior)', () => {
    for (const q of quests) expect(validate(q, cat).erros, q.id).toEqual([])
  })

  it('capítulo 1: investigar abre a defesa; sem investigar, dá para deixar o Marktmeister decidir', () => {
    const r = play(quests[0], ['pao-gruber', 'pao-tuete', 'pao-hug', 'pao-deduzir', 'pao-zu-albiez'])
    expect(r.inv.items['pao-tuete']).toBe(1)
    expect(livres(quests[0], r)).toEqual(['pao-defender', 'pao-defender-ajuda', 'pao-deixar', 'pao-albiez-zurueck'])
    const fim = play(quests[0], ['pao-gruber', 'pao-tuete', 'pao-hug', 'pao-deduzir', 'pao-zu-albiez', 'pao-defender'])
    expect(fim.run.terminada).toBe(true)
    expect(fim.inv.items['pao-brezel']).toBe(1)
    const curto = play(quests[0], ['pao-aviso', 'pao-zu-albiez', 'pao-deixar'])
    expect(curto.run.terminada).toBe(true)
    expect(curto.inv.items['pao-brezel']).toBeUndefined()
  })

  it('capítulo 1: as medidas do Münster abrem a pesagem pública; Investigação 1 deduz mais rápido', () => {
    const r = play(quests[0], ['pao-gruber', 'pao-zum-muenster', 'pao-lenz', 'pao-zu-albiez', 'pao-publico'])
    expect(r.inv.items['pao-brezel']).toBe(1)
    const sk = { skills: { investigacao: 1 } }
    const r2 = play(quests[0], ['pao-gruber', 'pao-wiegen', 'pao-tuete', 'pao-deduzir-rapido'], sk)
    expect(r2.run.flags).toContain('pao-nicht-hug')
  })

  it('capítulo 2: a ficha da Brezel (defender a Frau Hug) abre a rota de juntar o Jonas com ela', () => {
    const base = ['pao-zur-gerberau', 'pao-schild', 'pao-gerberau-kern', 'pao-rezept', 'pao-zettel']
    const sem = play(quests[1], base)
    expect(livres(quests[1], sem)).toEqual(['pao-marktmeister', 'pao-segredo'])
    const com = play(quests[1], base, {}, { items: { 'pao-brezel': 1 }, ops: [] })
    expect(livres(quests[1], com)).toContain('pao-juntar')
    const fim = play(quests[1], [...base, 'pao-juntar'], {}, { items: { 'pao-brezel': 1 }, ops: [] })
    expect(fim.inv.items['pao-form']).toBe(1)
  })

  it('capítulo 3: a forma do capítulo 2 vale; cada destino pede o que você descobriu', () => {
    const inv = { items: { 'pao-form': 1 }, ops: [] }
    const r = play(quests[2], ['pao-mit-form', 'pao-entscheiden'], {}, inv)
    expect(livres(quests[2], r)).toEqual(['pao-behalten', 'pao-entscheidung-zurueck'])
    const tudo = play(quests[2], ['pao-mit-form', 'pao-form-lesen', 'pao-zum-muenster3', 'pao-vergleichen', 'pao-lenz3', 'pao-muenster3-zurueck', 'pao-entscheiden'], {}, inv)
    expect(livres(quests[2], tudo)).toEqual(['pao-museum', 'pao-museum-ajuda', 'pao-zur-familie', 'pao-an-den-stand', 'pao-behalten', 'pao-entscheidung-zurueck'])
    const museu = step(quests[2], cat, tudo.run, tudo.inv, 'pao-museum')
    expect(museu.ok && museu.inv.items['pao-museum']).toBe(1)
    expect(museu.ok && museu.inv.items['pao-form']).toBeUndefined()
    // sem a forma do capítulo anterior, o Jonas ou a Frau Hug entregam (e nunca duplica)
    const novo = play(quests[2], ['pao-form-jonas'], {}, inv)
    expect(novo.inv.items['pao-form']).toBe(1)
  })

  it('falas: todo desafio tem fala; regras do arquiteto (unidades da língua, chunk no texto, faixa, B1 maior)', () => {
    for (const q of quests) for (const n of q.nos) for (const e of n.saidas) if (e.desafio) {
      const l = paoLineFor(e.id)
      expect(l, e.id).toBeTruthy()
      expect(l!.modalidade).toBe(e.desafio.modalidade)
      if (e.npc) expect(l!.npc, e.id).toBe(e.npc)
    }
    for (const l of PAO_LINES) {
      for (const [lvl, v] of Object.entries(l.nivel)) {
        expect(v.opcoes.length).toBeGreaterThanOrEqual(3)
        expect(new Set(v.opcoes).size).toBe(v.opcoes.length)
        expect(v.porque.length, l.id).toBe(v.opcoes.length)
        if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length, l.id).toBe(v.opcoes.length)
        for (const id of v.ensina) {
          const u = unitById(id)
          expect(u, `${l.id}/${lvl}: ${id}`).toBeTruthy()
          expect(u!.lingua).toBe(l.lingua)
          expect(u!.chunks.some(c => [v.fala, ...v.opcoes].some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: ${id}`).toBe(true)
          expect(bandIx(u!.faixa), `${l.id}/${lvl}: ${id}`).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
        }
      }
      const top = (ids: string[]) => Math.max(...ids.map(id => bandIx(unitById(id)!.faixa)))
      expect(top(l.nivel.B1.ensina) >= top(l.nivel.A0.ensina), l.id).toBe(true)
      expect(l.nivel.B1.fala.length, l.id).toBeGreaterThan(l.nivel.A0.fala.length)
    }
  })

  it('toda unidade do currículo aparece em alguma fala do jogo', () => {
    const used = new Set([...PILOT_LINES, ...LUNA_LINES, ...RELOGIO_LINES, ...PAO_LINES, ...FAM_LINES, ...MINKA_LINES, ...CASA_LINES, ...UNTERMIETE_LINES].flatMap(l => [...l.nivel.A0.ensina, ...l.nivel.B1.ensina]))
    expect(UNITS.filter(u => !used.has(u.id)).map(u => u.id)).toEqual([])
  })

  it('todo fato lembrado tem fala de memória; elenco, catálogo e capítulos estão no mundo', () => {
    for (const q of quests) for (const n of q.nos) for (const e of n.saidas) if (e.lembra) expect(PAO_MEMORIA[e.lembra.npc]?.[e.lembra.fato], `${e.lembra.npc}:${e.lembra.fato}`).toBeTruthy()
    for (const id of Object.keys(PAO_NPCS)) expect(WORLD_NPCS[id]).toBeTruthy()
    for (const it of MISTERIO_PAO.items) expect(cat.get(it.id)).toBeTruthy()
    for (const c of PAO_ARC.capitulos) expect(storyOf(c.quest, 'A0')?.arco?.arc.id).toBe('pao')
  })
})

describe('arcos em capítulos com gancho', () => {
  const none = new Set<string>()
  it('o capítulo seguinte espera um dia jogado e mostra o gancho no diário', () => {
    expect(chapters(PAO_ARC, {}, 0, none).map(c => c.estado)).toEqual(['livre', 'trancado', 'trancado'])
    const feito = new Set(['pao-1'])
    const log = concluirCapitulo({}, 'pao-1', 4)
    expect(concluirCapitulo(log, 'pao-1', 9)).toBe(log)
    expect(chapters(PAO_ARC, log, 4, feito)[1]).toMatchObject({ estado: 'espera', faltam: 1 })
    const fios = fiosSoltos([PAO_ARC], log, 4, feito, none)
    expect(fios).toHaveLength(1)
    expect(fios[0].tipo).toBe('amanha')
    expect(fios[0].texto).toMatch(/sacos da padaria Hug/)
    expect(fios[0].quest).toBeUndefined()
    const dia5 = fiosSoltos([PAO_ARC], log, 5, feito, none)
    expect(dia5[0]).toMatchObject({ tipo: 'novo', quest: 'pao-2' })
    expect(fiosSoltos([PAO_ARC], log, 5, feito, new Set(['pao-2']))[0].tipo).toBe('continuar')
  })

  it('capítulo terminado sem dia anotado não prende; arco completo não deixa fio', () => {
    expect(chapters(PAO_ARC, {}, 0, new Set(['pao-1']))[1].estado).toBe('livre')
    expect(fiosSoltos([PAO_ARC], {}, 0, new Set(['pao-1', 'pao-2', 'pao-3']), none)).toEqual([])
    expect(cleanArcLog({ a: 2.7, b: 'x', c: NaN })).toEqual({ a: 2 })
    expect(cleanArcLog(null)).toEqual({})
  })
})
