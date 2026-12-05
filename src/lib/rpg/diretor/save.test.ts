import { afterEach, describe, expect, it, vi } from 'vitest'
import * as db from '../../store'
import { flushEvents, readEvents } from '../../events'
import { xpFor } from '../../game/economy'
import { emptyInventory } from '../items'
import { emptyWorld } from '../bonds'
import { INV_PATH } from '../save'
import { FAMILIAS, contextoEm, sessao, transicao, jogar, opDiretor } from './index'
import { DIRETOR_PATH, carregarDiretor, carregarRecursos, instanciaPath, persistirDiretor } from './save'
import type { Recursos } from './types'
import { descobertasDe } from './historia/descobertas'

const base = (): Recursos => ({ inv: emptyInventory(), bonds: { ...emptyWorld(), dia: 1 }, skills: {}, prov: {} })
function storageEmMemoria() {
  const m = new Map<string, string>()
  return {
    get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) },
    removeItem: (k: string) => m.delete(k), clear: () => m.clear(),
  }
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('Diário persistido (store e log W01 reais, localStorage em memória)', () => {
  it('salva a descoberta histórica, a legenda em alemão e um único pagamento mesmo com recibo reenviado', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('localStorage', storageEmMemoria())
    const r = base(), dia = '2026-12-05', t = Date.parse(dia + 'T10:00:00Z')
    const antes = await carregarDiretor(() => 'save-exposicao')
    let w = sessao(antes, contextoEm(new Date(t), r, 'de', 'B1'), 1, FAMILIAS.filter(f => f.id === 'dir-historia-exposicao'))
    const i = w.instancias[0]
    expect(descobertasDe(w, 'de')).toEqual([])
    w = transicao(w, i.id, 'aceitar', dia, 1).estado
    for (const edge of ['expo-referencia','expo-ficha','expo-legenda-ajuda']) {
      const no = w.instancias[0].run.no
      const p = jogar(w, i.id, no, edge, dia, t, r, {})
      expect(p.ok).toBe(true)
      w = p.estado
    }
    const salvo = await persistirDiretor(antes, w, r)
    await flushEvents()
    const eventos = await readEvents('de', 'roleplay_turn')
    expect(eventos).toHaveLength(3)
    expect(eventos.some(e => e.modality === 'write' && e.meta?.tipo === 'assistida')).toBe(true)
    expect(eventos.every(e => xpFor(e) === 0)).toBe(true)
    expect(await readEvents('fr', 'roleplay_turn')).toEqual([])
    expect(salvo.recursos.inv.items.euro).toBe(3)
    const descoberta = descobertasDe(await carregarDiretor(), 'de')
    expect(descoberta.map(d => d.fato.id)).toEqual(i.origem.fatos)
    expect(descoberta[0].aventura.id).toBe(i.id)
    // A réplica antiga contém o recibo não integrado e as mesmas evidências.
    await db.put(instanciaPath(i), w.instancias[0])
    const replica = await carregarDiretor()
    const replay = await persistirDiretor(replica, replica, await carregarRecursos(r))
    await flushEvents()
    expect(replay.recursos.inv).toEqual(salvo.recursos.inv)
    expect(await readEvents('de', 'roleplay_turn')).toEqual(eventos)
    expect(descobertasDe(await carregarDiretor(), 'de').map(d => d.fato.id)).toEqual(i.origem.fatos)
  })
  it('recupera recibo interrompido, respeita o ledger e o id da evidência, inclusive ao mudar de mês', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('localStorage', storageEmMemoria())
    const r = base(), dia = '2026-12-31', t = Date.parse(dia + 'T10:00:00Z')
    const antes = await carregarDiretor(() => 'save-teste')
    let w = sessao(antes, contextoEm(new Date(t), r, 'de', 'A0'), 1, FAMILIAS.filter(f => f.id === 'dir-achados'))
    const i = w.instancias.find(i => i.familia === 'dir-achados')!
    w = transicao(w, i.id, 'aceitar', dia, 1).estado
    const p = jogar(w, i.id, i.def.inicio, 'aviso-ajuda', dia, t, r, {})
    expect(p.ok).toBe(true)
    w = p.estado
    // Queda entre a escrita do recibo e a da bolsa.
    await db.put(DIRETOR_PATH, { v: 1, semente: w.semente, visita: w.visita, meses: ['2026-12'] })
    for (const x of w.instancias) await db.put(instanciaPath(x), x)
    expect(await db.get(INV_PATH)).toBeNull()
    const pendente = await carregarDiretor(() => 'nao-usar')
    expect(pendente.semente).toBe('save-teste')
    const salvo = await persistirDiretor(pendente, pendente, r)
    expect(salvo.recursos.inv.items).toEqual({ euro: 1, 'dir-cartao-achados': 1 })
    expect(salvo.recursos.inv.ops).toEqual([opDiretor(i, 'recompensa')])
    expect(salvo.estado.instancias.find(x => x.id === i.id)?.recibos[0].integrado).toBe(true)
    await flushEvents()
    const ev = await readEvents('de', 'roleplay_turn')
    expect(ev).toHaveLength(1)
    expect(ev[0].id).toBe(opDiretor(i, 'evidencia:aviso'))
    expect(ev[0].meta?.tipo).toBe('assistida')
    expect(xpFor(ev[0])).toBe(0)
    expect(await readEvents('fr', 'roleplay_turn')).toEqual([])
    // Réplica com o recibo antigo (pendente). O ledger e o log não pagam de novo.
    await db.put(instanciaPath(i), w.instancias.find(x => x.id === i.id)!)
    const replica = await carregarDiretor(() => 'nao-usar')
    // O componente ainda tem a bolsa de quando abriu, mas o adaptador relê o ledger.
    const recursosAtuais = await carregarRecursos(r)
    expect(recursosAtuais.inv).toEqual(salvo.recursos.inv)
    const replay = await persistirDiretor(replica, replica, recursosAtuais)
    await flushEvents()
    expect(replay.recursos.inv).toEqual(salvo.recursos.inv)
    expect(await readEvents('de', 'roleplay_turn')).toEqual(ev)
    const amanha = sessao(replay.estado, contextoEm(new Date('2027-01-01T10:00:00Z'), replay.recursos, 'de', 'A0'), 2)
    const final = await persistirDiretor(replay.estado, amanha, replay.recursos)
    expect(final.recursos.inv).toEqual(salvo.recursos.inv)
    expect((await db.get<{ meses: string[] }>(DIRETOR_PATH))?.meses).toEqual(['2026-12','2027-01'])
    const recarregado = await carregarDiretor(() => 'nao-usar')
    expect(recarregado.instancias.length).toBe(final.estado.instancias.length)
    expect(recarregado.instancias.find(x => x.id === i.id)?.estado).toBe('concluida')
  })
})
