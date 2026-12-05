import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { actOnStage, loadStage, stageActions, stageItems, stageObjective, stageTexts, stageView } from './bridge'
import { TRAVESSIA_DEF as def, TRAVESSIA_TARGETS as T, travessiaAtlasReason, travessiaHint } from './travessia-saint-claire'
import { helpTravessia, markTravessiaSupport } from './travessia-save'
import { TRAVESSIA_ID as ID, TRAVESSIA_ITEMS as I, TRAVESSIA_FLAGS as F, travessiaLineFor } from '../../rpg/packs/travessia-saint-claire'
import { validate } from '../../rpg/validate'
import { WORLD_CATALOG, WORLD_NPCS, storyOf } from '../../rpg/stories'
import { loadAdventure, saveAdventure, questPath, INV_PATH } from '../../rpg/save'
import { start, step } from '../../rpg/quest'
import { count, emptyInventory } from '../../rpg/items'
import { levelFor } from '../../rpg/pilotLines'
import * as npcs from '../../rpg/npc'
import { memoriaDe, loadMemoria, memoriaPath } from '../../rpg/npc'
import { arrive, destinationForExit, homeLocation, loadLocation, saveLocation, locationKey, type LocationContext } from '../location'
import { connectedCatalog, worldPlaces } from '../regionCatalog'
import { atlasNodes, reachableOnAtlas } from '../atlas'
import { createNavigation } from '../navigation'
import { confirmRailBoarding } from '../travel/boarding'
import { initialRail, railRoutes, reduceRail, type RailRouteId } from '../travel/rail'
import { ESQUECIDO_ID, RE_FATO, RE_ITEM } from '../../rpg/packs/relogio-esquecido'

const events = vi.hoisted(() => vi.fn())
vi.mock('../../events', () => ({ logEvent: events }))
const de = 'de-altstadt', fr = 'fr-saint-claire'
const defaultMoment = new Date(2026, 11, 5, 10, 0)
// Ao integrar #425, rode a entrega em mãos no expediente verdadeiro do
// elenco, sem atrelar a quest (nem o teste) a um dia fixo da semana.
const realOdile = npcs.moradorPorId('sc-odile', 'fr')
const nextWork = realOdile?.rotina.trabalho && npcs.proximaAparicao(realOdile, realOdile.rotina.trabalho, new Date(2026, 11, 5))
const moment = nextWork ? new Date(nextWork.getTime() + 1000) : defaultMoment
const path = questPath(ID)
let storage: Map<string, string>
let failWrite: ((k: string, value: string) => boolean) | undefined
const doc = (p: string) => JSON.parse(storage.get('id:local/' + p) || 'null')
const inv = () => doc(INV_PATH)
const run = () => doc(path)
beforeEach(() => {
  storage = new Map()
  failWrite = undefined
  events.mockClear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, value: string) => {
      if (failWrite?.(k, value)) { failWrite = undefined; throw Error('interrupção simulada') }
      storage.set(k, value)
    },
  })
})
afterEach(() => vi.unstubAllGlobals())
const act = (region: string, target: string, edge: string, time = moment) =>
  actOnStage({ region, target, quest: ID, edge, tentativas: 1, unidades: travessiaLineFor(edge)?.nivel.A0.ensina }, () => time)
const pickup = () => act(de, T.yilmaz, 'tsc-retirar-ajuda')
const deliver = (viaCafe = false) => act(fr, viaCafe ? T.marcel : T.odile, viaCafe ? 'tsc-marcel-ajuda' : 'tsc-odile')
const end = () => act(de, T.yilmaz, 'tsc-fechar-ajuda')
async function checkpoint(no: string, box: number, pot: number) {
  const s = await loadStage(moment)
  expect(s.runs[ID].no).toBe(no)
  expect(count(s.inv, I.caixa)).toBe(box)
  expect(count(s.inv, I.pote)).toBe(pot)
  expect(await loadAdventure(def)).toMatchObject({ run: s.runs[ID], inv: s.inv })
  return s
}

describe('A encomenda das mirabelas: contrato da ponte (#427)', () => {
  it('grafo sem becos sem saída, inclusive Odile ausente, recomeço e itens protegidos', () => {
    expect(validate(def, WORLD_CATALOG)).toMatchObject({ ok: true, erros: [] })
    expect(storyOf(ID, 'A0')!.def).toEqual(storyOf(ID, 'B1')!.def)
    expect(WORLD_NPCS['sc-odile'].lingua).toBe('fr')
    for (const node of def.nos.filter(n => n.saidas.length)) {
      expect(node.ajuda).toHaveLength(5)
      for (const edge of node.saidas) {
        expect(edge.desafio.lingua).toBe(node.regiao.slice(0, 2))
        const line = travessiaLineFor(edge.id)!
        expect(levelFor(line, 'A1', new Map())).toBe('A0')
        expect(levelFor(line, 'B1', new Map())).toBe('B1')
        expect(line.nivel.A0.glosa).not.toEqual(line.nivel.B1.glosa)
        expect(line.nivel.A0.fala).not.toEqual(line.nivel.B1.fala)
      }
    }
  })

  it('gancho em Freiburg; automarcação do próximo lugar e não da posição; não aceita entrega remota', async () => {
    const s = await checkpoint('pedido', 0, 0)
    expect(stageView(s, moment).visible(de, T.yilmaz, 'prop')).toBe(true)
    expect(stageView(s, moment).visible(fr, T.odile, 'prop')).toBe(false)
    expect(travessiaAtlasReason(s.runs[ID])).toBeNull()
    expect((await act(fr, T.yilmaz, 'tsc-retirar')).ok).toBe(false)
    expect((await pickup()).ok).toBe(true)
    const at = await checkpoint('entrega', 1, 0)
    expect(stageObjective(at)?.node.regiao).toBe(fr)
    expect(travessiaAtlasReason(at.runs[ID])).toEqual({ region: fr, text: 'Odile espera a encomenda' })
    expect(stageItems(at).find(x => x.id === I.caixa)).toMatchObject({ lingua: 'de', n: 1 })
    expect(stageActions(at, de, T.odile, moment)).toEqual([])
    expect((await act(fr, 'fontaine', 'tsc-odile')).ok).toBe(false)
    expect((await act(de, T.yilmaz, 'tsc-fechar')).ok).toBe(false)
    expect(storage.has('id:local/' + memoriaPath('fr'))).toBe(false)
  })

  it.each([false, true])('contratempo reparável e entrega idempotente (via café=%s)', async cafe => {
    await pickup()
    expect((await act(fr, T.engano, 'tsc-endereco-ajuda')).ok).toBe(true)
    await checkpoint('pista', 1, 0)
    expect((await deliver(cafe)).ok).toBe(false)
    expect((await act(fr, T.pista, 'tsc-corrigir-ajuda')).ok).toBe(true)
    const c = await checkpoint('entrega', 1, 0)
    expect(c.runs[ID].flags).toEqual([F.engano, F.corrigido])
    expect(stageActions(c, fr, T.engano, moment)).toEqual([])
    const both = await Promise.all([deliver(cafe), deliver(cafe)])
    expect(both.map(x => x.ok)).toEqual([true, false])
    const r = await checkpoint('volta', 0, 1)
    expect(travessiaAtlasReason(r.runs[ID])?.region).toBe(de)
    expect(stageItems(r).find(x => x.id === I.pote)).toMatchObject({ lingua: 'fr', n: 1 })
    const mFr = await loadMemoria('fr')
    expect(memoriaDe(mFr, 'lucie').favores).toHaveLength(1)
    expect(memoriaDe(mFr, 'sc-odile').favores).toHaveLength(1)
    expect(memoriaDe(mFr, 'sc-marcel').favores).toHaveLength(cafe ? 1 : 0)
    expect(storage.has('id:local/' + memoriaPath('de'))).toBe(false)
    expect((await end()).ok).toBe(true)
    expect((await end()).ok).toBe(false)
    const closed = await checkpoint('fim', 0, 0)
    expect(closed.runs[ID].terminada).toBe(true)
    expect(stageTexts(closed, fr, T.odile, moment)[0].texto).toContain('Merci encore')
    expect(stageTexts(closed, de, T.yilmaz, moment)[0].texto).toContain('Danke noch einmal')
    expect(travessiaAtlasReason(closed.runs[ID])).toBeNull()
    expect(memoriaDe(await loadMemoria('de'), 'frau-yilmaz').favores).toHaveLength(1)
    expect((await loadMemoria('de')).npcs['sc-odile']).toBeUndefined()
    expect((await loadMemoria('fr')).npcs['frau-yilmaz']).toBeUndefined()
    expect(events.mock.calls.filter(([e]) => e.meta.rpg === ID).map(([e, lang]) => [e.item.split('/')[1], lang, e.hints])).toEqual([
      ['tsc-retirar', 'de', 1], ['tsc-endereco', 'fr', 1], ['tsc-corrigir', 'fr', 1],
      [cafe ? 'tsc-marcel' : 'tsc-odile', 'fr', cafe ? 1 : 0], ['tsc-fechar', 'de', 1],
    ])
    expect(inv().ops.filter(x => x.startsWith('quest:' + ID))).toHaveLength(3)
  })

  it('os cinco degraus sobrevivem a reload e uma resposta após glosa não vale evidência independente', async () => {
    await pickup()
    for (let i = 1; i <= 5; i++) {
      const h = await helpTravessia()
      expect(h.nivel).toBe(i)
      expect(h.texto).toBeTruthy()
      expect((await loadStage(moment)).runs[ID].ajuda.entrega).toBe(i)
    }
    await deliver(false)
    expect(events.mock.calls.at(-1)[0].hints).toBe(1)
    expect(events.mock.calls.at(-1)[1]).toBe('fr')
  })

  it('o expediente canônico fecha só a entrega em mãos; a alternativa e o horário continuam acessíveis', async () => {
    // Fixture do contrato de #425, sem semear/elaborar um segundo elenco no produto.
    const canonical = npcs.moradorPorId('frau-yilmaz', 'de')!
    const odile: npcs.Morador = {
      ...canonical, id: 'sc-odile', nome: 'Odile', lingua: 'fr', regiao: fr,
      rotina: { npc: 'sc-odile', trabalho: 'fr-place', folga: { lugar: 'casa', faz: 'em casa' },
        blocos: [{ dias: [0, 1, 2, 3, 4, 5, 6], de: '08:00', ate: '12:00', lugar: 'fr-place', faz: 'na feira' }] },
    }
    const lookup = npcs.moradorPorId
    const spy = vi.spyOn(npcs, 'moradorPorId').mockImplementation((id, lang) => id === 'sc-odile' && lang === 'fr' ? odile : lookup(id, lang))
    try {
      await pickup()
      const s = await checkpoint('entrega', 1, 0)
      expect(stageActions(s, fr, T.odile, defaultMoment).map(a => a.edge.id)).toContain('tsc-odile')
      expect(stageActions(s, fr, 'sc-odile', defaultMoment).map(a => a.edge.id)).toContain('tsc-odile')
      const late = new Date(2026, 11, 5, 21)
      expect(stageActions(s, fr, T.odile, late)).toEqual([])
      expect(stageActions(s, fr, 'sc-odile', late)).toEqual([])
      expect(stageTexts(s, fr, T.odile, late)[0].texto).toContain('absente')
      expect(travessiaHint(T.odile, late)).toContain('amanhã às 8h')
      expect(travessiaHint(T.odile, late)).toContain('Marcel')
      expect((await act(fr, T.odile, 'tsc-odile', late)).ok).toBe(false)
      expect((await act(fr, T.marcel, 'tsc-marcel-ajuda', late)).ok).toBe(true)
      await checkpoint('volta', 0, 1)
      await end()
      await checkpoint('fim', 0, 0)
    } finally { spy.mockRestore() }
  })

  it('a glosa e tentativas de uma aresta sobrevivem à recarga, inclusive com saída do painel', async () => {
    await pickup()
    await markTravessiaSupport('tsc-odile', 'assistida')
    await markTravessiaSupport('tsc-odile', 'erro')
    await checkpoint('entrega', 1, 0)
    await deliver()
    const s = await checkpoint('volta', 0, 1)
    expect(s.runs[ID].evidencias.at(-1)).toMatchObject({ edge: 'tsc-odile-ajuda', tipo: 'assistida' })
    expect(events.mock.calls.at(-1)[0].meta.tentativas).toBe(2)
  })

  it('a retirada inicial e o fecho também são recuperáveis entre as gravações', async () => {
    failWrite = k => k === 'id:local/' + INV_PATH
    await expect(pickup()).rejects.toThrow('interrupção simulada')
    await checkpoint('entrega', 1, 0)
    await deliver()
    failWrite = k => k === 'id:local/' + memoriaPath('de')
    await expect(end()).rejects.toThrow('interrupção simulada')
    await checkpoint('fim', 0, 0)
    expect(memoriaDe(await loadMemoria('de'), 'frau-yilmaz').favores).toHaveLength(1)
    expect((await end()).ok).toBe(false)
  })

  it.each(['inventory', 'memory', 'run'] as const)('recupera interrupção entre as gravações (%s), sem duplicar custódia/favor', async cut => {
    await pickup()
    failWrite = (k, value) => cut === 'inventory' ? k === 'id:local/' + INV_PATH
      : cut === 'memory' ? k === 'id:local/' + memoriaPath('fr')
        : k === 'id:local/' + path && !JSON.parse(value).entregaPendente
    await expect(deliver(true)).rejects.toThrow('interrupção simulada')
    expect(run().entregaPendente.edge).toBe('tsc-marcel-ajuda')
    const s = await checkpoint('volta', 0, 1)
    expect(run().entregaPendente).toBeUndefined()
    expect((await loadStage(new Date(2026, 11, 6, 10))).inv).toEqual(s.inv)
    expect(memoriaDe(await loadMemoria('fr'), 'sc-odile').favores).toHaveLength(1)
    expect(memoriaDe(await loadMemoria('fr'), 'sc-marcel').encontros).toBe(1)
    expect(new Set(events.mock.calls.filter(([e]) => e.item.endsWith('tsc-marcel')).map(([e]) => e.id)).size).toBe(1)
    await end()
    await checkpoint('fim', 0, 0)
  })

  const { regions, routes } = connectedCatalog()
  const navs = new Map([de, fr].map(id => [id, createNavigation(regions.get(id)!)]))
  const ctx: LocationContext = { code: 'de', homeId: de, places: worldPlaces, regions }
  async function travel(from: string, to: string, mode: 'pé' | 'atlas' | 'trem') {
    let loc = loadLocation(ctx)
    expect(loc.regionId).toBe(from)
    const before = run(), inventory = inv()
    const origin = regions.get(from)!, dest = regions.get(to)!
    let spawn = 'home'
    if (mode === 'pé') {
      const exit = origin.exits.find(e => e.kind === 'road' && e.toRegion === to)!
      spawn = destinationForExit(exit).spawn
      expect(navs.get(from)!.path(loc.point, exit.at, 0)).not.toBeNull()
      // checkpoint seguro ainda na estrada de origem, sem viagem de quest
      const cross = origin.spawns[from === fr ? 'allemagne' : 'estrada']
      saveLocation('de', { ...loc, point: cross })
      expect(loadLocation(ctx).point).toEqual(cross)
      loc = loadLocation(ctx)
    } else if (mode === 'atlas') {
      expect(reachableOnAtlas(from, atlasNodes, routes).has(to)).toBe(true)
    } else {
      const route = Object.keys(railRoutes).find(r => railRoutes[r as RailRouteId].from.regionId === from)! as RailRouteId
      const plan = railRoutes[route]
      loc = { ...loc, point: origin.spawns[plan.from.spawn], rail: reduceRail(loc.rail || initialRail, { type: 'board', route, regionId: from }) }
      saveLocation('de', loc); loc = loadLocation(ctx)
      expect(loc.rail.trip.request).toBeUndefined()
      expect((await confirmRailBoarding(loc.rail.trip, () => moment)).ok).toBe(true)
      loc = { ...loc, rail: reduceRail(loc.rail, { type: 'boarded' }) }
      saveLocation('de', loc); loc = loadLocation(ctx)
      // Não há efeito narrativo em vagão/recarga.
      loc = { ...loc, rail: reduceRail(reduceRail(loc.rail, { type: 'announce' }), { type: 'disembark' }) }
      spawn = plan.to.spawn
    }
    const next = arrive(loc, dest, dest.spawns[spawn], 0, ctx)
    saveLocation('de', next)
    expect(loadLocation(ctx).regionId).toBe(to)
    expect(loadLocation(ctx).rail?.trip).toBeUndefined()
    expect(storage.has(locationKey('fr'))).toBe(false)
    expect(run()).toEqual(before)
    expect(inv()).toEqual(inventory)
  }
  const modes = ['pé', 'atlas', 'trem'] as const
  it.each(modes.flatMap(ida => modes.map(volta => [ida, volta] as const)))('ida %s, volta %s: ambos só mudam localização, quest/bolsa iguais', async (ida, volta) => {
    saveLocation('de', homeLocation(ctx))
    await pickup()
    await checkpoint('entrega', 1, 0)
    await travel(de, fr, ida)
    await checkpoint('entrega', 1, 0)
    await deliver(true)
    await checkpoint('volta', 0, 1)
    await travel(fr, de, volta)
    await checkpoint('volta', 0, 1)
    await end()
    await checkpoint('fim', 0, 0)
  }, 30_000)

  it('a encomenda global coexiste com a missão local francesa da #426 sem gravar no caderno errado', async () => {
    const local = storyOf('ms-fr-entrega', 'A0')!.def
    const initial = start(local)
    const e = local.nos.find(n => n.id === initial.no)!.saidas[0]
    const result = step(local, WORLD_CATALOG, initial, emptyInventory(), e.id)
    expect(result.ok).toBe(true)
    if (result.ok === false) throw Error(result.motivo)
    expect(questPath(local.id)).toBe('l-fr/rpg/quests/ms-fr-entrega')
    expect(questPath(ID)).toBe('rpg/quest-travessia-saint-claire')
    await saveAdventure(local, result.inv, result.run)
    const before = doc(questPath(local.id))
    await pickup(); await deliver(true); await end()
    const final = await checkpoint('fim', 0, 0)
    expect(doc(questPath(local.id))).toEqual(before)
    expect(doc('l-de/rpg/quests/ms-fr-entrega')).toBeNull()
    expect(doc('rpg/quest-ms-fr-entrega')).toBeNull()
    for (const [item, n] of Object.entries(result.inv.items)) expect(count(final.inv, item)).toBe(n)
  })

  it('embarque livre com dois fios ativos não executa a aresta de trem do relógio', async () => {
    const clockDef = storyOf(ESQUECIDO_ID, 'A0')!.def
    const base = await loadAdventure(clockDef)
    const clockRun = { ...start(clockDef), no: 'trem', checkpoint: 'trem', flags: [RE_FATO.pista] }
    await saveAdventure(clockDef, base.inv, clockRun)
    await pickup()
    const s = await loadStage(moment)
    const route = railRoutes['freiburg-saint-claire']
    expect(stageActions(s, de, route.from.target, moment).map(a => a.edge.id)).toContain('re-trem')
    const state = reduceRail(initialRail, { type: 'board', route: 'freiburg-saint-claire', regionId: de })
    expect((await confirmRailBoarding(state.trip, () => moment)).ok).toBe(true)
    const after = await checkpoint('entrega', 1, 0)
    expect(after.runs[ESQUECIDO_ID]).toEqual(clockRun)
    expect(count(after.inv, RE_ITEM.bilhete)).toBe(0)
  })

  it('alvos alcançáveis na planta e relógio registrado no mesmo catálogo, sem tomar os itens do relógio', async () => {
    for (const [region, targets] of [[de, [T.yilmaz]], [fr, [T.odile, T.marcel, T.engano, T.pista]]] as const) {
      const r = regions.get(region)!
      const nav = navs.get(region)!
      for (const id of targets) {
        const prop = r.props.find(x => x.id === id)!
        expect(prop.station).toBeUndefined() // não confundir o ID da prop com o alvo da estação
        expect(prop.access).toBeDefined()
        expect(nav.path(r.spawns.home, prop.access!, 0)).not.toBeNull()
      }
    }
    expect(storyOf(ESQUECIDO_ID, 'A0')).not.toBeNull()
    expect((await actOnStage({ region: de, target: RE_ITEM.canhoto, quest: ESQUECIDO_ID, edge: 're-canhoto-ajuda' }, () => moment)).ok).toBe(true)
    const clock = doc(questPath(ESQUECIDO_ID))
    await pickup(); await deliver(); await end()
    expect(doc(questPath(ESQUECIDO_ID))).toEqual(clock)
    expect(inv().items[RE_ITEM.canhoto]).toBe(1)
    expect(inv().items[I.caixa]).toBeUndefined()
    expect(inv().items[I.pote]).toBeUndefined()
  })
})
