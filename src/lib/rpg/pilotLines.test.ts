import { describe, it, expect } from 'vitest'
import { pilotQuest } from './pilot'
import { PILOT_LINES, levelForCefr, lineFor, shuffled } from './pilotLines'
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
    }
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
