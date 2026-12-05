import { describe, expect, it } from 'vitest'
import { SOLAR_ID, SOLAR_LINES, solarQuest } from './solar'
import { HISTORIAS, WORLD_CATALOG } from '../stories'
import { options, start, step, type Ctx } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { hasChunk, unitById } from '../curriculum'

const q = solarQuest()
const play = (path: string[], ctx: Ctx = {}, inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, WORLD_CATALOG, run, inv, id, ctx)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('profissão: um dia no laboratório solar', () => {
  it('entra no diário pelo registro de pacotes', () => {
    expect(HISTORIAS.map(h => h.id)).toContain(SOLAR_ID)
  })

  it('caminho sem ninguém, sem dinheiro e sem skill: bilhete, display, olhar, manual, limpar, medir, folheto, bilhete', () => {
    const ctx = { ausentes: ['sol-hartmann'] }
    const r = play(['labor-zettel', 'display', 'modul-ansehen', 'ursache-blick', 'wartungsheft', 'reinigen', 'nachmessen', 'zur-fuehrung', 'besucher-flyer', 'zettel-sol'], ctx)
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['sol-messprotokoll']).toBe(1)
  })

  it('a causa precisa de duas pistas que se cruzam; uma só não basta (sem skill)', () => {
    const r = play(['hartmann-auftrag', 'display'])
    expect(options(q, r.run, r.inv).find(o => o.edge.id === 'ursache-blick')!.bloqueio).toMatch(/sol-blick/)
    expect(options(q, r.run, r.inv).find(o => o.edge.id === 'ursache-schnell')!.bloqueio).toMatch(/investigacao/)
    expect(options(q, r.run, r.inv).find(o => o.edge.id === 'putz-anleitung')!.bloqueio).toMatch(/sol-ursache/)
  })

  it('o módulo de varanda é um destino com uso na casa; o crachá paga o dia', () => {
    const base = ['hartmann-auftrag', 'display', 'hartmann-woche', 'ursache-sturm', 'putz-anleitung', 'reinigen', 'nachmessen', 'zur-fuehrung', 'besucher']
    const a = play([...base, 'balkon'])
    expect(a.inv.items['sol-balkonmodul']).toBe(1)
    expect(WORLD_CATALOG.get('sol-balkonmodul')!.usos).toContain('casa')
    const b = play([...base, 'hiwi'])
    expect(b.inv.items.euro).toBe(15)
  })

  it('skills encurtam, não substituem', () => {
    const r = play(['labor-zettel', 'display', 'ursache-schnell', 'reinigen-schnell'], { skills: { investigacao: 1, fabricacao: 1 } })
    expect(r.run.flags).toContain('sol-sauber')
  })

  it('cada fala usa os chunks da unidade que diz ensinar', () => {
    for (const l of SOLAR_LINES) for (const v of [l.nivel.A0, l.nivel.B1]) {
      const texto = [v.fala, ...(l.modalidade === 'falar' ? v.opcoes : [])].join(' ')
      expect(v.ensina.some(u => unitById(u)!.chunks.some(c => hasChunk(texto, c.t))), `${l.id}`).toBe(true)
    }
  })
})
