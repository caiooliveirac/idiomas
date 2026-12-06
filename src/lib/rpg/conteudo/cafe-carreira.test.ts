// Amostra do pipeline (fatia 5): capítulo 1 da carreira no café, escrito só como dado.
import { describe, expect, it } from 'vitest'
import { HISTORIAS, MEMORIA_MUNDO, WORLD_CATALOG, storyOf } from '../stories'
import { options, start, step, type Ctx } from '../quest'
import { emptyInventory, type Inventory } from '../items'

const q = storyOf('cafe-aushilfe', 'A0')!.def
const play = (path: string[], ctx: Ctx = {}, inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, WORLD_CATALOG, run, inv, id, ctx)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('carreira no café, capítulo 1 (só dado)', () => {
  it('entra no Diário sem linha de código e reaproveita Selin, Lena e Herr Kuhn', () => {
    expect(HISTORIAS.map(h => h.id)).toContain('cafe-aushilfe')
    expect(Object.keys(MEMORIA_MUNDO['cidade-res-selin'])).toContain('cafe-maschine')
  })

  it('sem ninguém no café, sem dinheiro e sem skill dá para terminar: jarras, foto, mesas, nota, só o pagamento', () => {
    const ctx = { ausentes: ['cidade-res-selin', 'cidade-res-vogt', 'cidade-res-kuhn', 'cafe-fehrenbach'] }
    const r = play(['milch-schild', 'tafel-foto', 'zum-ansturm', 'tische-wischen', 'zur-kasse', 'bon-zeigen', 'schicht-ende', 'nur-lohn'], ctx)
    expect(r.run.terminada).toBe(true)
    expect(r.inv.items.euro).toBe(10)
  })

  it('o caminho falado: desafios independentes viram evidência na língua do desafio, a ajuda vira assistida', () => {
    const r = play(['selin-milch', 'tafel-lesen-ajuda', 'zum-ansturm', 'lena-bestellung', 'zur-kasse', 'kuhn-zahlen', 'schicht-ende', 'samstag'])
    expect(r.run.evidencias.map(e => [e.edge, e.tipo, e.lingua])).toEqual([
      ['selin-milch', 'independente', 'de'], ['tafel-lesen-ajuda', 'assistida', 'de'],
      ['lena-bestellung', 'independente', 'de'], ['kuhn-zahlen', 'independente', 'de'],
    ])
    expect(r.inv.items['cafe-dienstplan']).toBe(1)
  })

  it('a porta só abre com leite e lousa resolvidos; o pagamento do dia sai uma vez só', () => {
    const r = play(['selin-milch'])
    expect(options(q, r.run, r.inv).find(o => o.edge.id === 'zum-ansturm')!.bloqueio).toMatch(/cafe-karte/)
    const fim = play(['selin-zeigen', 'tafel-foto', 'zum-ansturm', 'selin-bedient', 'zur-kasse', 'selin-kasse', 'schicht-ende', 'maschine'])
    expect(fim.inv.items).toMatchObject({ euro: 10, 'cafe-tamper': 1 })
    expect(fim.inv.items['cafe-dienstplan']).toBeUndefined()
  })
})

describe('achar o café no jogo', () => {
  it('história de pacote em dado aparece como novidade no Diário', async () => {
    const { HISTORIAS_NOVAS } = await import('../stories')
    expect(HISTORIAS_NOVAS.has('cafe-aushilfe')).toBe(true)
    expect(HISTORIAS_NOVAS.has('pad-madrugada')).toBe(false) // padaria continua no lugar de sempre
  })

  it('o link ?historia= só aceita uma história que existe', async () => {
    const { historiaDaUrl } = await import('../../../views/rpg/Adventure')
    expect(historiaDaUrl('?historia=cafe-aushilfe')).toBe('cafe-aushilfe')
    expect(historiaDaUrl('?historia=nao-existe')).toBeNull()
    expect(historiaDaUrl('?historia=<script>')).toBeNull()
    expect(historiaDaUrl('')).toBeNull()
  })
})
