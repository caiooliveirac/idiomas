import { describe, expect, it } from 'vitest'
import { GUIA_ID, GUIA_LINES, guiaQuest } from './guia'
import { HISTORIAS, WORLD_CATALOG } from '../stories'
import { options, start, step, type Ctx } from '../quest'
import { emptyInventory, type Inventory } from '../items'
import { hasChunk, unitById } from '../curriculum'

const q = guiaQuest()
const play = (path: string[], ctx: Ctx = {}, inv: Inventory = emptyInventory()) => {
  let run = start(q)
  for (const id of path) {
    const r = step(q, WORLD_CATALOG, run, inv, id, ctx)
    if (r.ok === false) throw new Error(`${id}: ${r.motivo}`)
    run = r.run; inv = r.inv
  }
  return { run, inv }
}

describe('profissão: guia por uma tarde', () => {
  it('entra no diário pelo registro de pacotes', () => {
    expect(HISTORIAS.map(h => h.id)).toContain(GUIA_ID)
  })

  it('caminho sem ninguém e sem falar: bilhete, ficha em voz alta, lenço, seguir, bilhete de melhoras', () => {
    const ctx = { ausentes: ['gui-burkart', 'gui-herr-kowalski'] }
    const r = play(['karten-lesen', 'karte-vorlesen', 'zum-baechle', 'taschentuch', 'zum-tor', 'tor-weiter', 'tour-ende', 'zettel-gui'], ctx)
    expect(r.run.terminada).toBe(true)
  })

  it('cada parada só segue depois de resolvida; a ficha só serve com o pedido aceito', () => {
    const r = play(['burkart-stimme'])
    expect(r.inv.items['gui-karten']).toBe(1)
    expect(options(q, r.run, r.inv).find(o => o.edge.id === 'zum-baechle')!.bloqueio).toMatch(/gui-turm/)
  })

  it('crachá com gorjetas ou postal pela gorjeta dada: destinos diferentes', () => {
    const base = ['burkart-stimme', 'turm-frage', 'zum-baechle', 'legende', 'zum-tor', 'tor-schild', 'tour-ende']
    expect(play([...base, 'vertretung']).inv.items.euro).toBe(18)
    const b = play([...base, 'trinkgeld-geben'])
    expect(b.inv.items['gui-postkarte']).toBe(1)
    expect(b.inv.items.euro).toBeUndefined()
  })

  it('cada fala usa os chunks da unidade que diz ensinar', () => {
    for (const l of GUIA_LINES) for (const v of [l.nivel.A0, l.nivel.B1]) {
      const texto = [v.fala, ...(l.modalidade === 'falar' ? v.opcoes : [])].join(' ')
      expect(v.ensina.some(u => unitById(u)!.chunks.some(c => hasChunk(texto, c.t))), `${l.id}`).toBe(true)
    }
  })
})
