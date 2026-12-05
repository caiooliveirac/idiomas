import { MINKA_LINES } from './packs/cidade-minka'
import { describe, it, expect } from 'vitest'
import { pilotQuest } from './pilot'
import { LUNA_LINES } from './luna'
import { RELOGIO_LINES } from './relogio'
import { PACKS } from './stories'

// falas de todos os pacotes registrados (stories.ts), pelas passagens com desafio de cada história
const ALL_PACK_LINES = PACKS.flatMap(p => [...(p.diario || []).map(h => h.id), ...(p.bonds || []).flatMap(b => b.capitulos.map(c => c.quest))]
  .flatMap(id => { const s = p.story(id, 'A0'); return s ? s.def.nos.flatMap(n => n.saidas).filter(e => e.desafio).map(e => s.lineFor(e.id)).filter(l => !!l) : [] }))
import { PAO_LINES } from './packs/misterio-pao'
import { FAM_LINES } from './packs/familia-hoffmann'
import { CASA_LINES } from './packs/casa-wohnung'
import { PILOT_LINES, levelFor, levelForCefr, lineFor, shuffled } from './pilotLines'
import { UNITS, bandIx, glossForLine, hasChunk, nextUnits, unitById, unitStates } from './curriculum'
import type { LearningEvent } from '../events'
import { cleanInventory, cleanRun, questView } from './save'
import { start } from './quest'

describe('falas da missão-piloto', () => {
  const def = pilotQuest('B1')
  const desafios = def.nos.flatMap(n => n.saidas.filter(e => e.desafio).map(e => ({ n, e })))

  it('todo desafio tem fala na mesma língua e modalidade, nos dois níveis', () => {
    for (const { e } of desafios) {
      const l = lineFor(e.id)
      expect(l, e.id).toBeTruthy()
      expect(l!.lingua).toBe(e.desafio!.lingua)
      expect(l!.modalidade).toBe(e.desafio!.modalidade)
      if (e.npc) expect(l!.npc).toBe(e.npc)
    }
  })

  it('opções distintas, resposta válida, glosa das falas', () => {
    for (const l of PILOT_LINES) for (const v of Object.values(l.nivel)) {
      expect(v.opcoes.length).toBeGreaterThanOrEqual(3)
      expect(new Set(v.opcoes).size).toBe(v.opcoes.length)
      expect(v.certa).toBeGreaterThanOrEqual(0)
      expect(v.certa).toBeLessThan(v.opcoes.length)
      expect(v.fala.trim() && v.glosa.trim()).toBeTruthy()
      if (l.modalidade === 'falar') expect(v.opcoesGlosa?.length).toBe(v.opcoes.length)
      expect(v.porque.length, `${l.id}: um porquê por opção`).toBe(v.opcoes.length)
      expect(v.porque.every(p => p.trim().length > 10)).toBe(true)
    }
  })

  it('arquiteto das falas: cada fala ensina unidades da própria língua, presentes no texto, na faixa certa', () => {
    for (const l of PILOT_LINES) for (const [lvl, v] of Object.entries(l.nivel)) {
      expect(v.ensina.length, `${l.id}/${lvl}`).toBeGreaterThan(0)
      for (const id of v.ensina) {
        const u = unitById(id)
        expect(u, `${l.id}/${lvl}: unidade ${id}`).toBeTruthy()
        expect(u!.lingua).toBe(l.lingua)
        const texts = [v.fala, ...v.opcoes]
        expect(u!.chunks.some(c => texts.some(t => hasChunk(t, c.t))), `${l.id}/${lvl}: nenhum chunk de ${id} aparece`).toBe(true)
        // i+1: a versão A0 ensina até A1; a B1 até B1
        expect(bandIx(u!.faixa), `${l.id}/${lvl}: ${id} acima da faixa`).toBeLessThanOrEqual(lvl === 'A0' ? 1 : 3)
      }
    }
  })

  it('a versão B1 da mesma situação sobe de faixa ou de função em relação à A0', () => {
    for (const l of PILOT_LINES) {
      const top = (ids: string[]) => Math.max(...ids.map(id => bandIx(unitById(id)!.faixa)))
      expect(top(l.nivel.B1.ensina) >= top(l.nivel.A0.ensina), l.id).toBe(true)
      expect(l.nivel.B1.fala.length).toBeGreaterThan(l.nivel.A0.fala.length)
    }
  })

  it('currículo: pré-requisitos existem, na mesma língua, sem faixa acima da unidade e sem ciclo', () => {
    for (const u of UNITS) for (const r of u.requer) {
      const p = unitById(r)!
      expect(p, `${u.id} requer ${r}`).toBeTruthy()
      expect(p.lingua).toBe(u.lingua)
      expect(bandIx(p.faixa)).toBeLessThanOrEqual(bandIx(u.faixa))
      expect(p.requer.includes(u.id)).toBe(false)
    }
    expect(new Set(UNITS.map(u => u.id)).size).toBe(UNITS.length)
  })

  it('toda unidade do currículo aparece em alguma fala de algum pacote de história', () => {
    const used = new Set([...PILOT_LINES, ...LUNA_LINES, ...RELOGIO_LINES, ...PAO_LINES, ...FAM_LINES, ...MINKA_LINES, ...CASA_LINES, ...ALL_PACK_LINES].flatMap(l => [...l.nivel.A0.ensina, ...l.nivel.B1.ensina]))
    expect(UNITS.filter(u => !used.has(u.id)).map(u => u.id)).toEqual([])
  })

  it('embaralha de forma estável e sem perder opção; a certa não fica sempre em primeiro', () => {
    const firsts = new Set<number>()
    for (const l of PILOT_LINES) {
      const o = shuffled(l.id, 3)
      expect([...o].sort()).toEqual([0, 1, 2])
      expect(shuffled(l.id, 3)).toEqual(o)
      firsts.add(o[0])
    }
    expect(firsts.size).toBeGreaterThan(1)
  })

  it('nível do desafio pelo perfil da língua', () => {
    expect(levelForCefr(undefined)).toBe('A0')
    expect(levelForCefr('A1')).toBe('A0')
    expect(levelForCefr('A2')).toBe('B1')
    expect(levelForCefr('B2.1')).toBe('B1')
  })
})

describe('domínio e crescimento', () => {
  const ev = (t: string, unidades: string, tipo: string, src = 'rpg'): LearningEvent =>
    ({ id: t + unidades + tipo, t: Date.parse(t), lang: 'de', kind: 'roleplay_turn', modality: 'listen', result: 'done', src, v: 1, meta: { unidades, tipo } })

  it('vista com ajuda, usada sem ajuda e dominada em dois dias', () => {
    const s = unitStates([
      ev('2026-12-01T10:00:00Z', 'de.A0.saudar,de.A1.falta', 'independente'),
      ev('2026-12-01T11:00:00Z', 'de.A0.saudar', 'independente'),
      ev('2026-12-03T10:00:00Z', 'de.A0.saudar', 'independente'),
      ev('2026-12-03T10:00:00Z', 'de.A0.preco', 'assistida'),
      ev('2026-12-03T10:00:00Z', 'de.B1.relato', 'independente', 'w06'),
    ])
    expect(s.get('de.A0.saudar')).toBe('dominada')
    expect(s.get('de.A1.falta')).toBe('praticada')
    expect(s.get('de.A0.preco')).toBe('apresentada')
    expect(s.has('de.B1.relato')).toBe(false)
  })

  it('a fala sobe para B1 quando o A0 dela está dominado', () => {
    const line = lineFor('banca')!
    expect(levelFor(line, 'A0', new Map())).toBe('A0')
    expect(levelFor(line, 'A0', new Map([['de.A0.preco', 'dominada'], ['de.A0.saudar', 'dominada']]))).toBe('B1')
    expect(levelFor(line, 'B2.1', new Map())).toBe('B1')
  })

  it('i+1: só entra unidade com pré-requisito já usado', () => {
    const ids = (m: Map<string, any>) => nextUnits('de', m).map(u => u.id)
    expect(ids(new Map())).toEqual(['de.A0.saudar'])
    expect(ids(new Map([['de.A0.saudar', 'praticada']]))).toContain('de.A1.falta')
    expect(ids(new Map([['de.A0.saudar', 'dominada']]))).not.toContain('de.A0.saudar')
  })

  it('glosa pronta para a palavra tocada vem da expressão-alvo', () => {
    const g = glossForLine('de', 'Die Kisten kommen hinten in den Wagen, die Waage bitte vorsichtig in die rote Tasche.')
    expect(g('vorsichtig')?.pt).toBe('com cuidado')
    expect(g('Tasche')?.gloss).toMatch(/acusativo/)
    expect(g('Wagen')).toBeUndefined()
    expect(hasChunk('Sie ist kurz zum Großmarkt gefahren', 'ist … gefahren')).toBe(true)
  })
})

describe('salvar e marcar no mapa', () => {
  const def = pilotQuest('B1')
  it('dado estranho ou versão antiga recomeça sem quebrar', () => {
    expect(cleanInventory(null)).toEqual({ items: {}, ops: [] })
    expect(cleanInventory({ items: { euro: 3, x: -1, y: 'a' }, ops: ['a', 2] })).toEqual({ items: { euro: 3 }, ops: ['a'] })
    expect(cleanRun(def, { ...start(def), version: 0, no: 'casa' }).no).toBe('markt')
    expect(cleanRun(def, { ...start(def), no: 'antiquario', checkpoint: 'sumiu' }).checkpoint).toBe('markt')
  })
  it('a vista da quest diz o passo, o lugar e com quem falar', () => {
    const v = questView(def, null)
    expect(v.estado).toBe('nova')
    expect(v.npc).toBe('frau-yilmaz')
    expect(v.regiao).toBe('de-altstadt')
    expect(questView(def, { ...start(def), no: 'fr-praca' }).regiao).toBe('fr-saint-claire')
  })
})
