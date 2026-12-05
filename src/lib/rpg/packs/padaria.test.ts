import { describe, expect, it } from 'vitest'
import { PADARIA_ID, PADARIA_LINES, padariaQuest } from './padaria'
import { HISTORIAS, MEMORIA_MUNDO, WORLD_CATALOG, WORLD_NPCS } from '../stories'
import { options, start, step, type Ctx } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { hasChunk, unitById } from '../curriculum'

const q = padariaQuest()
const play = (path: string[], ctx: Ctx = {}, inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, WORLD_CATALOG, run, inv, id, ctx)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('profissão: uma madrugada na padaria', () => {
  it('entra pelo registro; reaproveita a Frau Hug e o Herr Gruber do mistério do pão', () => {
    expect(HISTORIAS.map(h => h.id)).toContain(PADARIA_ID)
    expect(WORLD_NPCS['frau-hug']?.papel).toMatch(/padeira/)
    expect(Object.keys(MEMORIA_MUNDO['frau-hug'])).toContain('pad-aushilfe')
  })

  it('caminho sem ninguém, sem dinheiro e sem skill: receita, trança devagar, desenho do aviso, embalar, bilhete', () => {
    const ctx = { ausentes: ['frau-hug', 'herr-gruber', 'pad-ziegler'] }
    const r = play(['rezept-wand', 'brezel-langsam', 'lauge-allein', 'zum-laden', 'einpacken-allein', 'laden-ende', 'zettel-hug'], ctx)
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items['pad-brezel']).toBe(1)
  })

  it('a loja só abre com massa, Brezeln e soda resolvidas; a trança vem depois da massa', () => {
    const r = play(['hug-teig'])
    expect(options(q, r.run, r.inv).find(o => o.edge.id === 'zum-laden')!.bloqueio).toBeTruthy()
    const s = play([])
    expect(options(q, s.run, s.inv).find(o => o.edge.id === 'brezel-langsam')!.bloqueio).toMatch(/pad-teig/)
  })

  it('aceitar o sábado dá avental e salário; a receita é outro destino', () => {
    const base = ['hug-teig', 'brezel-langsam', 'lauge-warnung', 'zum-laden', 'gruber-kauf', 'telefon-kita', 'laden-ende']
    const a = play([...base, 'aushilfe'])
    expect(a.inv.items['pad-schuerze']).toBe(1)
    expect(a.inv.items.euro).toBe(12)
    const b = play([...base, 'rezept-nehmen'])
    expect(b.inv.items['pad-rezept']).toBe(1)
    expect(b.inv.items.euro).toBeUndefined()
  })

  it('Fabricação 1 é atalho, nunca o único caminho', () => {
    const r = play(['rezept-wand', 'brezel-schnell'], { skills: { fabricacao: 1 } })
    expect(r.run.flags).toContain('pad-brezel')
    const sem = play(['rezept-wand'])
    expect(options(q, sem.run, sem.inv).find(o => o.edge.id === 'brezel-schnell')!.bloqueio).toMatch(/fabricacao/)
  })

  it('cada fala usa os chunks da unidade que diz ensinar', () => {
    for (const l of PADARIA_LINES) for (const v of [l.nivel.A0, l.nivel.B1]) {
      const texto = [v.fala, ...(l.modalidade === 'falar' ? v.opcoes : [])].join(' ')
      expect(v.ensina.some(u => unitById(u)!.chunks.some(c => hasChunk(texto, c.t))), `${l.id}`).toBe(true)
    }
  })
})
