import { describe, expect, it } from 'vitest'
import { ASTRO_ID, ASTRO_LINES, ASTRO_MEMORIA, astroQuest } from './astronomo'
import { HISTORIAS, MEMORIA_MUNDO, WORLD_CATALOG, storyOf } from '../stories'
import { options, start, step, type Ctx } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { hasChunk, unitById } from '../curriculum'

const q = astroQuest()
const play = (path: string[], ctx: Ctx = {}, inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, WORLD_CATALOG, run, inv, id, ctx)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('profissão: uma noite no observatório', () => {
  it('entra no jogo pelo registro de pacotes: botão no diário, história e memórias', () => {
    expect(HISTORIAS.map(h => h.id)).toContain(ASTRO_ID)
    expect(storyOf(ASTRO_ID, 'B1')?.def.id).toBe(ASTRO_ID)
    expect(MEMORIA_MUNDO['astro-albrecht']).toEqual(ASTRO_MEMORIA['astro-albrecht'])
  })

  it('caminho mínimo, sem ninguém, sem dinheiro e sem skill: aviso, manual, carta à mão, a Lua, bilhete', () => {
    const ctx = { ausentes: ['astro-albrecht', 'astro-vogt', 'herr-brandt'] }
    const r = play(['tuer-zettel', 'sucher-handbuch', 'karte-selbst', 'kuppel-auf', 'kinder-mond', 'fuehrung-ende-mond', 'zettel-gehen'], ctx)
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['astro-sternkarte']).toBe(1)
  })

  it('a cúpula só abre com o buscador ajustado e a carta, e diz o que falta', () => {
    const r = play(['albrecht-auftrag', 'sucher-anleitung'])
    expect(options(q, r.run, r.inv).find(o => o.edge.id === 'kuppel-auf')!.bloqueio).toMatch(/astro-karte/)
  })

  it('aceitar a chave paga o honorário e a Dr. Albrecht lembra; a carta sai uma vez só por qualquer rota', () => {
    const r = play(['albrecht-auftrag', 'sucher-anleitung', 'zur-bibliothek', 'bib-ausleihe', 'kuppel-auf', 'kinder-mond', 'mondfoto', 'kinder-jupiter', 'fuehrung-ende-mond', 'schluessel'])
    expect(r.inv.items['astro-schluessel']).toBe(1)
    expect(r.inv.items.euro).toBe(15)
    expect(r.inv.items['astro-mondfoto']).toBe(1)
    expect(r.inv.items['astro-sternkarte']).toBe(1)
    // depois de ter a carta, as outras rotas de carta fecham
    const k = play(['albrecht-auftrag', 'karte-selbst'])
    expect(options(q, k.run, k.inv).find(o => o.edge.id === 'zur-bibliothek')).toBeDefined()
    expect(options(q, k.run, k.inv).find(o => o.edge.id === 'karte-selbst')!.bloqueio).toMatch(/já feito/)
  })

  it('skills abrem atalhos, nunca o único caminho', () => {
    const ctx = { skills: { fabricacao: 1, investigacao: 1 } }
    const r = play(['tuer-zettel', 'sucher-schnell', 'karte-schrank', 'kuppel-auf'], ctx)
    expect(r.run.no).toBe('fuehrung')
    const sem = play(['tuer-zettel'])
    expect(options(q, sem.run, sem.inv).find(o => o.edge.id === 'sucher-schnell')!.bloqueio).toMatch(/fabricacao/)
  })

  it('cada fala usa os chunks da unidade que diz ensinar', () => {
    for (const l of ASTRO_LINES) for (const v of [l.nivel.A0, l.nivel.B1]) {
      const texto = [v.fala, ...(l.modalidade === 'falar' ? v.opcoes : [])].join(' ')
      expect(v.ensina.some(u => unitById(u)!.chunks.some(c => hasChunk(texto, c.t))), `${l.id}`).toBe(true)
    }
  })
})
