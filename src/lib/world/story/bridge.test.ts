import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { actOnStage, christmasSecretOpen, conditionMatches, fairDoorOpen, fairDoorText, loadStage, recordStageMoment, stageActions, stageEpilogue, stageHint, stageMemories, stageMoments, stageTexts, stageView } from './bridge'
import { ARCHIVES, BIBLIOTHEQUE, BOULANGERIE, SAINT_CLAIRE, ANTIQUE, FAIR_DOOR, FAIR_EXIT, FREIBURG, INN, READING_ROOM, WORKSHOP, physicalRegion, physicalTarget, residentAt } from './sites'
import { RELOGIO_ESQUECIDO_PALCO as PLAN } from './relogio-esquecido'
import { ESQUECIDO_ID, ESQUECIDO_POSTAL_ID, RE_FATO as F, RE_ITEM as I } from '../../rpg/packs/relogio-esquecido'
import { loadAdventure, saveAdventure, loadProvenance, loadBonds, questPath } from '../../rpg/save'
import { abandonar, step } from '../../rpg/quest'
import { WORLD_CATALOG, WORLD_NPCS, storyOf } from '../../rpg/stories'
import { createNavigation } from '../navigation'
import { connectedCatalog, regionPlants } from '../regionCatalog'
import { confirmRailBoarding } from '../travel/boarding'
import { initialRail, reduceRail, type RailRouteId } from '../travel/rail'
import { outsideExits } from '../regionValidation'

const events = vi.hoisted(() => vi.fn())
vi.mock('../../events', () => ({ logEvent: events }))

const open = new Date(2026, 11, 5, 11, 0) // sábado: feira e Natal, Sommer na oficina
const closed = new Date(2026, 11, 5, 22, 0)
const main = storyOf(ESQUECIDO_ID, 'A0')!.def
let store: Map<string, string>
beforeEach(() => {
  store = new Map()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) || null, setItem: (k: string, v: string) => store.set(k, v) })
  events.mockClear()
})
afterEach(() => vi.unstubAllGlobals())

const action = (region: string, target: string, edge: string, at = open, quest = ESQUECIDO_ID) =>
  actOnStage({ region, target, quest, edge }, () => at)

async function arrival(at = open) {
  expect((await action(FREIBURG, I.canhoto, 're-canhoto-ajuda', at)).ok).toBe(true)
}
async function workshop(at = open) {
  await arrival(at)
  expect((await action(at === closed ? FREIBURG : WORKSHOP,
    at === closed ? 'campainha' : 'frau-sommer', at === closed ? 're-campainha' : 're-sommer-ajuda', at)).ok).toBe(true)
}

describe('palco 3D / Diário compartilhado (#359)', () => {
  it('aciona somente a aresta do alvo real; repetição/duplo toque não dá item nem evidência de novo', async () => {
    const s0 = await loadStage(open)
    expect(stageView(s0, open).visible(FREIBURG, I.canhoto, 'prop')).toBe(true)
    expect((await action(WORKSHOP, I.canhoto, 're-canhoto')).ok).toBe(false)
    const replies = await Promise.all([action(FREIBURG, I.canhoto, 're-canhoto-ajuda'), action(FREIBURG, I.canhoto, 're-canhoto-ajuda')])
    expect(replies.map(r => r.ok)).toEqual([true, false])
    const { run, inv } = await loadAdventure(main)
    expect(run.no).toBe('oficina')
    expect(inv.items[I.canhoto]).toBe(1)
    expect(inv.ops).toEqual(['quest:relogio-esquecido@1:re-canhoto'])
    expect(JSON.parse(store.get('id:local/' + questPath(main.id))!).no).toBe('oficina')
    expect(events).toHaveBeenCalledTimes(1)
    expect(events.mock.calls[0][0].meta.tipo).toBe('assistida')
    expect(events.mock.calls[0][1]).toBe('de')
    expect((await loadProvenance())[I.canhoto].quest).toBe(main.id)
    const s = await loadStage(open)
    expect(stageView(s, open).visible(FREIBURG, I.canhoto, 'prop')).toBe(false)
    expect(stageActions(s, WORKSHOP, 'frau-sommer', open).map(a => a.edge.id)).toEqual(['re-sommer'])
    expect((await action(FREIBURG, 'frau-sommer', 're-sommer')).ok).toBe(false)
    expect((await action(WORKSHOP, 'frau-sommer', 're-sommer-ajuda')).ok).toBe(true)
    expect((await action(WORKSHOP, 'frau-sommer', 're-sommer-ajuda')).ok).toBe(false)
    expect(stageView(await loadStage(open), open).visible(WORKSHOP, 'relogio-gaveta', 'prop')).toBe(false)
    expect((await loadAdventure(main)).inv.items[I.relogio]).toBe(1)
  })

  it('Diário → 3D no mesmo save, com retomada sem ressurgir o canhoto nem a peça', async () => {
    const { run, inv } = await loadAdventure(main)
    const done = step(main, WORLD_CATALOG, run, inv, 're-canhoto')
    if (!done.ok) throw Error('fixture inválida')
    const pending = saveAdventure(main, done.inv, done.run)
    expect((await loadStage(open)).runs[main.id].no).toBe('oficina')
    await pending
    expect((await action(WORKSHOP, 'frau-sommer', 're-sommer-ajuda')).ok).toBe(true)
    const second = await loadAdventure(main)
    await saveAdventure(main, second.inv, abandonar(main, second.run))
    const s = await loadStage(open)
    expect(stageView(s, open).visible(FREIBURG, I.canhoto, 'prop')).toBe(false)
    expect(stageView(s, open).visible(FREIBURG, 'banco-parada', 'prop')).toBe(true)
    expect((await action(FREIBURG, 'banco-parada', 're-canhoto-ajuda')).ok).toBe(true)
    expect((await action(WORKSHOP, 'frau-sommer', 're-sommer-ajuda')).ok).toBe(true)
    expect((await loadAdventure(main)).inv.items[I.relogio]).toBe(1)
  })

  it('fecha fora do horário mesmo em dia de evento e não tranca quem entrou', async () => {
    expect(fairDoorOpen(closed)).toBe(false)
    expect(fairDoorText(closed).texto).toContain('geschlossen')
    expect(fairDoorOpen(open)).toBe(true)
    expect(fairDoorOpen(new Date(2026, 11, 6, 12))).toBe(true) // só Weihnachtsmarkt
    expect(fairDoorOpen(new Date(2027, 0, 12, 10))).toBe(true) // só Münstermarkt
    expect(fairDoorOpen(new Date(2027, 0, 10, 12))).toBe(false) // domingo fora do Natal
    expect(fairDoorOpen(new Date(2027, 0, 12, 15))).toBe(false)
    await workshop()
    expect((await action(FREIBURG, FAIR_DOOR, 're-entrar-muenster', closed)).ok).toBe(false)
    expect((await action(FREIBURG, FAIR_DOOR, 're-entrar-muenster', open)).ok).toBe(true)
    expect((await action(READING_ROOM, FAIR_EXIT, 're-sair-sala', closed)).ok).toBe(true)
    expect((await action(FREIBURG, FAIR_DOOR, 're-entrar-natal', open)).ok).toBe(true)
    expect((await action(READING_ROOM, 'reparaturbuch-1987', 're-livro-ajuda', closed)).ok).toBe(true)
    const s = await loadStage(closed)
    expect(s.runs[main.id].no).toBe('trem')
    expect(s.runs[main.id].flags).toContain(F.pista)
    expect(s.inv.items[I.canhoto]).toBeUndefined()
    expect(s.inv.items[I.registro]).toBe(1)
    expect(stageView(s, closed).prop(FREIBURG, 'consulta-47')).toBe('consultado')
  })

  it('todos os horários mantêm a pista acessível via campainha/cópia/Brandt em sua rotina', async () => {
    const market = new Date(2026, 11, 5, 11, 45)
    const lunch = new Date(2026, 11, 7, 12, 45)
    const inn = new Date(2026, 11, 10, 20)
    expect(residentAt('frau-sommer', WORKSHOP, open)).toBe(true)
    expect(residentAt('frau-sommer', FREIBURG, lunch)).toBe(true)
    expect(residentAt('frau-sommer', WORKSHOP, lunch)).toBe(false)
    expect(residentAt('frau-sommer', WORKSHOP, closed)).toBe(false)
    expect(residentAt('herr-brandt', ANTIQUE, open)).toBe(true)
    expect(residentAt('herr-brandt', FREIBURG, market)).toBe(true)
    expect(residentAt('herr-brandt', INN, inn)).toBe(true)
    expect(residentAt('herr-brandt', ANTIQUE, market)).toBe(false)
    await workshop(closed)
    const s = await loadStage(closed)
    expect(stageActions(s, FREIBURG, 'brandt-campainha', closed).map(a => a.edge.id)).toEqual(['re-brandt'])
    expect(stageActions(s, FREIBURG, 'herr-brandt', market).map(a => a.edge.id)).toEqual(['re-brandt'])
    expect(stageActions(s, INN, 'herr-brandt', inn).map(a => a.edge.id)).toEqual(['re-brandt'])
    expect(stageActions(s, ANTIQUE, 'herr-brandt', market)).toEqual([])
    expect((await action(WORKSHOP, I.relogio, 're-gravura-ajuda', closed)).ok).toBe(true)
    expect(events.mock.calls.at(-1)[1]).toBe('fr')
    expect((await action(FREIBURG, 'consulta-47', 're-copia-ajuda', closed)).ok).toBe(true)
    expect((await loadAdventure(main)).run.no).toBe('trem')
    expect(stageTexts(await loadStage(closed), FREIBURG, 'consulta-47', closed)[0].texto).toContain('nachgesehen')
  })

  it('esperar pelo almoço de Sommer torna o diálogo da feira visível e executável pelo relógio do jogo', async () => {
    const lunch = new Date(2026, 11, 7, 12, 45)
    await arrival(closed)
    const s = await loadStage(closed)
    const view = stageView(s, closed, lunch)
    expect(stageActions(s, FREIBURG, 'frau-sommer', closed, lunch).map(a => a.edge.id)).toEqual(['re-sommer'])
    expect(view.visible(FREIBURG, 'frau-sommer', 'resident')).toBe(true)
    expect(view.visible(WORKSHOP, 'frau-sommer', 'resident')).toBe(false)
    expect(stageHint(s, 'door-werkstatt', closed, lunch)).toContain('Münsterplatz')
    // Mesmo que o relógio real diga que a oficina está aberta, Sommer saiu
    // dela no jogo. Uma opção antiga não pode avançar o Run nem dar um item.
    expect(stageActions(s, WORKSHOP, 'frau-sommer', open, lunch)).toEqual([])
    const request = { quest: ESQUECIDO_ID, edge: 're-sommer-ajuda', target: 'frau-sommer' }
    const before = await loadAdventure(main)
    const logged = events.mock.calls.length
    expect((await actOnStage({ ...request, region: WORKSHOP }, () => open, () => lunch)).ok).toBe(false)
    expect(await loadAdventure(main)).toEqual(before)
    expect(events.mock.calls).toHaveLength(logged)
    expect((await actOnStage({ ...request, region: FREIBURG }, () => closed, () => lunch)).ok).toBe(true)
    const saved = await loadAdventure(main)
    expect(saved.run.no).toBe('porta')
    expect(saved.inv.items[I.relogio]).toBe(1)
    expect((await loadProvenance())[I.relogio]).toMatchObject({ lugar: 'Münsterplatz', quando: '2026-12-05' })
    expect((await actOnStage({ ...request, region: FREIBURG }, () => closed, () => lunch)).ok).toBe(false)
    expect(await loadAdventure(main)).toEqual(saved)
  })

  it('presença, campainha e murmúrio da feira acompanham a rotina simulada, não a hora do aparelho', async () => {
    const market = new Date(2026, 11, 7, 10)
    await workshop()
    const s = await loadStage(closed)
    expect(stageActions(s, FREIBURG, 'herr-brandt', closed, market).map(a => a.edge.id)).toEqual(['re-brandt'])
    expect(stageActions(s, FREIBURG, 'brandt-campainha', closed, market)).toEqual([])
    expect(stageActions(s, FREIBURG, 'brandt-campainha', open, closed).map(a => a.edge.id)).toEqual(['re-brandt'])
    expect(stageView(s, closed, market).visible(FREIBURG, 'herr-meier', 'resident')).toBe(true)
    expect(stageView(s, open, closed).visible(FREIBURG, 'herr-meier', 'resident')).toBe(false)
    expect(stageTexts(s, FREIBURG, 'markt-yilmaz', closed, undefined, market).map(t => t.texto)).toContain('Nachher, danke. Erst mal die Kisten!')
    expect(stageTexts(s, FREIBURG, 'markt-yilmaz', open, undefined, closed)).not.toContainEqual(expect.objectContaining({ texto: 'Nachher, danke. Erst mal die Kisten!' }))
    // O portão e o segredo do Natal ainda seguem o calendário real de #317.
    expect(stageView(s, closed, market).open).toBe(false)
    expect(stageView(s, open, closed).open).toBe(true)
    expect(stageView(s, closed, market).visible(FREIBURG, 'advent-zettel', 'prop')).toBe(false)
    expect(stageActions(s, FREIBURG, FAIR_DOOR, closed, market)).toEqual([])
    expect((await actOnStage({ quest: ESQUECIDO_ID, edge: 're-entrar-muenster', region: FREIBURG, target: FAIR_DOOR }, () => closed, () => market)).ok).toBe(false)
  })

  it('usa a rotina simulada francesa para a conversa de Nadia na praça e recusa o alvo antigo no arquivo', async () => {
    const lunch = new Date(2026, 11, 5, 12, 15)
    await workshop()
    expect((await action(FREIBURG, 'consulta-47', 're-copia-ajuda')).ok).toBe(true)
    const trip = reduceRail(initialRail, { type: 'board', route: 'freiburg-saint-claire', regionId: FREIBURG,
      request: { quest: ESQUECIDO_ID, edge: 're-trem-ajuda' } }).trip!
    expect((await confirmRailBoarding(trip, () => open)).ok).toBe(true)
    const s = await loadStage(open)
    expect(stageActions(s, SAINT_CLAIRE, 'nadia', open, lunch).map(a => a.edge.id)).toEqual(['re-nadia'])
    expect(stageActions(s, ARCHIVES, 'nadia', open, lunch)).toEqual([])
    expect(stageView(s, open, lunch).visible(SAINT_CLAIRE, 'nadia', 'resident')).toBe(true)
    expect(stageView(s, open, lunch).visible(ARCHIVES, 'nadia', 'resident')).toBe(false)
    expect(stageHint(s, 'ficha-contact', open, lunch)).toContain('Café des Tilleuls')
    const request = { quest: ESQUECIDO_ID, edge: 're-nadia-ajuda', target: 'nadia' }
    expect((await actOnStage({ ...request, region: ARCHIVES }, () => open, () => lunch)).ok).toBe(false)
    expect((await actOnStage({ ...request, region: SAINT_CLAIRE }, () => open, () => lunch)).ok).toBe(true)
    expect((await loadAdventure(main)).run.no).toBe('boulangerie')
    expect(events.mock.calls.at(-1)[1]).toBe('fr')
  })

  it('se o Diário estiver na sala mas a posição estiver na rua, a saída lógica recupera a caixa externa', async () => {
    await workshop()
    expect((await action(FREIBURG, FAIR_DOOR, 're-entrar-muenster', open)).ok).toBe(true)
    expect((await action(FREIBURG, FAIR_DOOR, 're-sair-sala', closed)).ok).toBe(true)
    expect((await action(FREIBURG, 'consulta-47', 're-copia-ajuda', closed)).ok).toBe(true)
  })

  it.each([
    { edge: 're-lucie', tipo: 'independente', hints: 0 },
    { edge: 're-lucie-ajuda', tipo: 'assistida', hints: 1 },
  ])('registra $edge como reconhecimento em francês, não produção oral', async ({ edge, tipo, hints }) => {
    await workshop()
    expect((await action(FREIBURG, 'consulta-47', 're-copia-ajuda')).ok).toBe(true)
    const trip = reduceRail(initialRail, { type: 'board', route: 'freiburg-saint-claire', regionId: FREIBURG,
      request: { quest: ESQUECIDO_ID, edge: 're-trem-ajuda' } }).trip!
    expect((await confirmRailBoarding(trip, () => open)).ok).toBe(true)
    expect((await action(ARCHIVES, 'nadia', 're-nadia')).ok).toBe(true)
    expect(events).toHaveBeenLastCalledWith(expect.objectContaining({ modality: 'listen' }), 'fr')
    expect(stageActions(await loadStage(open), BOULANGERIE, 'lucie', open)[0].line?.modalidade).toBe('falar')

    events.mockClear()
    expect((await action(BOULANGERIE, 'lucie', edge)).ok).toBe(true)
    expect(events).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      kind: 'roleplay_turn', result: 'done', modality: 'read', src: 'rpg',
      item: `${ESQUECIDO_ID}/re-lucie`, hints,
      meta: expect.objectContaining({ rpg: ESQUECIDO_ID, tipo, tentativas: 1 }),
    }), 'fr')
    const saved = await loadAdventure(main)
    const { run, inv } = saved
    expect(run.no).toBe('carta')
    expect(run.evidencias.at(-1)).toMatchObject({ edge, lingua: 'fr', modalidade: 'falar', tipo })
    expect(inv.items[I.carta]).toBe(1)
    expect((await action(BOULANGERIE, 'lucie', edge)).ok).toBe(false)
    expect(events).toHaveBeenCalledTimes(1)
    expect(await loadAdventure(main)).toEqual(saved)
  })

  it.each(['familia','vitrine'])('projeta a memória depois do reencontro %s e o postal de dias jogados', async ending => {
    await workshop()
    expect((await action(FREIBURG, 'consulta-47', 're-copia-ajuda')).ok).toBe(true)
    const board = async (route: RailRouteId, edge: string, regionId: string, at = open) => {
      const pending = reduceRail(initialRail, { type: 'board', route, regionId, request: { quest: main.id as typeof ESQUECIDO_ID, edge } }).trip!
      expect((await confirmRailBoarding(pending, () => at)).ok).toBe(true)
      const settled = await loadAdventure(main)
      const logged = events.mock.calls.length
      // Reload depois de step, antes de iniciar a cena: não repetir a aresta.
      const restored = JSON.parse(JSON.stringify(pending))
      expect((await confirmRailBoarding(restored, () => at)).ok).toBe(true)
      expect(await loadAdventure(main)).toEqual(settled)
      expect(events.mock.calls.length).toBe(logged)
    }
    await board('freiburg-saint-claire', 're-trem-ajuda', FREIBURG)
    expect((await loadAdventure(main)).inv.items[I.bilhete]).toBe(1)
    expect(events.mock.calls.at(-1)[1]).toBe('de')
    // O álbum é opcional; a escolha de família será feita com o segredo.
    if (ending === 'familia') {
      expect(stageView(await loadStage(open), open).visible(BIBLIOTHEQUE, 'photo-quai-verso', 'prop')).toBe(false)
      expect((await action(BIBLIOTHEQUE, 'album-fotos', 're-bibliotheque')).ok).toBe(true)
      expect(stageView(await loadStage(open), open).visible(BIBLIOTHEQUE, 'photo-quai-verso', 'prop')).toBe(true)
      expect((await action(BIBLIOTHEQUE, 'photo-quai-verso', 're-album-ajuda')).ok).toBe(true)
      expect((await loadAdventure(main)).inv.items[I.foto]).toBe(1)
      expect((await action(BIBLIOTHEQUE, 'photo-quai-verso', 're-album-ajuda')).ok).toBe(false)
      expect((await action(ARCHIVES, 'nadia', 're-nadia-ajuda')).ok).toBe(true)
      expect(events.mock.calls.at(-1)[1]).toBe('fr')
      expect((await action(BOULANGERIE, 'lucie', 're-lucie-ajuda')).ok).toBe(true)
    } else {
      // Fora do expediente, a ficha do arquivo e o envelope do balcão
      // continuam acessíveis, sem fabricar um NPC na sala.
      expect((await action(ARCHIVES, 'nadia', 're-nadia-ajuda', closed)).ok).toBe(false)
      expect((await action(SAINT_CLAIRE, 'ficha-contact', 're-index', closed)).ok).toBe(true)
      expect((await action(BOULANGERIE, 'lucie', 're-lucie-ajuda', closed)).ok).toBe(false)
      expect((await action(BOULANGERIE, 'enveloppe-messager', 're-lettre-balcao', closed)).ok).toBe(true)
    }
    expect(stageView(await loadStage(open), open).visible(BOULANGERIE, 'enveloppe-messager', 'prop')).toBe(false)
    expect((await action(BOULANGERIE, 'mesa-choix', 're-escolha-' + ending)).ok).toBe(false)
    expect((await action(BOULANGERIE, I.carta, 're-carta-ajuda')).ok).toBe(true)
    expect(events.mock.calls.at(-1)[1]).toBe('fr')
    expect((await action(BOULANGERIE, 'mesa-choix', 're-escolha-' + ending)).ok).toBe(true)
    expect(stageView(await loadStage(open), open).visible(BOULANGERIE, 'relogio-perto-petrin', 'prop')).toBe(ending === 'familia')
    expect((await action(BOULANGERIE, 'mesa-choix', 're-escolha-' + (ending === 'familia' ? 'vitrine' : 'familia'))).ok).toBe(false)
    await board('saint-claire-freiburg', 're-retour-ajuda', SAINT_CLAIRE)
    expect((await loadAdventure(main)).inv.items[I.bilhete]).toBeUndefined()
    expect(events.mock.calls.at(-1)[1]).toBe('fr')
    expect((await action(WORKSHOP,'frau-sommer','re-sommer-'+ending+'-ajuda')).ok).toBe(true)
    let s = await loadStage(open)
    expect(stageView(s,open).prop(FREIBURG,'vitrine-sommer')).toBe(ending==='familia'?'foto-hanna':'taschenuhr-47-andando')
    expect(stageView(s,open).prop(WORKSHOP,'zweiter-stuhl')).toBe('convidado')
    expect(stageTexts(s,WORKSHOP,'frau-sommer',open)[0].texto).toContain(ending==='familia'?'Hannas Bild':'Élises Uhr')
    expect((await loadBonds()).bonds['frau-sommer'].capitulos['re-encontro']).toBe('feito')
    expect(stageView(s,open).visible(WORKSHOP,I.postal,'prop')).toBe(false)
    await loadStage(new Date(2026,11,8,10))
    const later = new Date(2026,11,9,10)
    s = await loadStage(later)
    expect(stageView(s,later).visible(WORKSHOP,I.postal,'prop')).toBe(true)
    expect(stageTexts(s,WORKSHOP,'frau-sommer',later).some(t=>t.texto.includes('Ein Gruß aus Saint-Claire'))).toBe(true)
    expect((await action(WORKSHOP,I.postal,'re-postal-ajuda',later,ESQUECIDO_POSTAL_ID)).ok).toBe(true)
    expect(stageView(await loadStage(later),later).visible(WORKSHOP,I.postal,'prop')).toBe(false)
    expect(conditionMatches({quest:ESQUECIDO_POSTAL_ID,terminada:true}, await loadStage(later))).toBe(true)
  })

  it('detalhes de vida não oferecem arestas nem prêmio e seguem condição/rotina', async () => {
    const s = await loadStage(open)
    expect(stageTexts(s,FREIBURG,'markt-yilmaz',open).map(t=>t.texto)).toEqual([
      'Möchten Sie noch einen Apfel, Herr Meier?', 'Nachher, danke. Erst mal die Kisten!',
    ])
    expect(stageTexts(s,FREIBURG,'markt-yilmaz',closed)).toEqual([])
    for (const target of ['mural-coro','barquinho-papel','kreidetafel']) {
      expect(stageTexts(s,FREIBURG,target,open).length).toBeGreaterThan(0)
      expect(stageActions(s,FREIBURG,target,open)).toEqual([])
    }
    expect(stageView(s,open).visible(FREIBURG,'minka-vitrine','prop')).toBe(false)
    expect(events).not.toHaveBeenCalled()
  })

  it('rotinas francesas mudam de lugar sem perder a rota de recuperação', async () => {
    const lunch = new Date(2026, 11, 5, 12, 15), monday = new Date(2026, 11, 7, 10, 30), sunday = new Date(2026, 11, 6, 11)
    expect(residentAt('nadia', ARCHIVES, open)).toBe(true)
    expect(residentAt('nadia', SAINT_CLAIRE, lunch)).toBe(true)
    expect(residentAt('nadia', ARCHIVES, lunch)).toBe(false)
    expect(residentAt('lucie', BOULANGERIE, open)).toBe(true)
    expect(residentAt('lucie', SAINT_CLAIRE, sunday)).toBe(true)
    expect(residentAt('ines', BIBLIOTHEQUE, open)).toBe(true)
    expect(residentAt('ines', SAINT_CLAIRE, monday)).toBe(true)
    expect(residentAt('ines', BIBLIOTHEQUE, closed)).toBe(false)
    await workshop()
    await action(FREIBURG, 'consulta-47', 're-copia-ajuda')
    // Simula interrupção entre a escrita do inventário (primeira) e Run:
    // repete a mesma operação via ponte, nunca a recompensa.
    const prior = await loadAdventure(main)
    const r = step(main, WORLD_CATALOG, prior.run, prior.inv, 're-trem-ajuda')
    if (!r.ok) throw Error('operação inválida')
    await saveAdventure(main, r.inv, prior.run)
    const trip = reduceRail(initialRail, { type: 'board', route: 'freiburg-saint-claire', regionId: FREIBURG,
      request: { quest: ESQUECIDO_ID, edge: 're-trem-ajuda' } }).trip!
    expect((await confirmRailBoarding(trip, () => open)).ok).toBe(true)
    expect((await loadAdventure(main)).inv.items[I.bilhete]).toBe(1)
    expect(stageActions(await loadStage(lunch), SAINT_CLAIRE, 'nadia', lunch).map(a => a.edge.id)).toEqual(['re-nadia'])
    expect(stageActions(await loadStage(lunch), ARCHIVES, 'nadia', lunch)).toEqual([])
  })

  it('todas as âncoras francesas do roteiro e as portas têm alvos navegáveis', () => {
    const { regions } = connectedCatalog()
    for (const e of [...PLAN.textos, ...PLAN.vida, ...PLAN.mudancas, ...PLAN.cenas.flatMap(c => c.momentos.flatMap(m => m.interacoes))]) {
      if (PLAN.locais[e.local].regiao !== SAINT_CLAIRE) continue
      const r = regions.get(physicalRegion(e.local)!)!
      expect(r, e.id).toBeDefined()
      const id = physicalTarget(e.local, e.alvo)
      expect([...r.props, ...r.exits, ...r.residents].some(x => x.id === id), e.id).toBe(true)
    }
    for (const r of regionPlants.filter(r => r.lang === 'fr')) {
      const nav = createNavigation(r)
      for (const p of [...r.props.flatMap(p => p.access ? [p.access] : []), ...r.residents.map(n => n.at), ...Object.values(r.spawns), ...r.exits.map(e => e.at)]) {
        expect(nav.walkable(p), r.id + JSON.stringify(p)).toBe(true)
        expect(nav.path(r.spawns.home, p, 0), r.id + JSON.stringify(p)).not.toBeNull()
      }
      for (const p of Object.values(r.spawns)) expect(outsideExits(r, p)).toBe(true)
    }
  }, 30_000)

  it('todos os hotspots alemães implementados ficam em região navegável e fora dos colisores', () => {
    const { regions } = connectedCatalog()
    for (const e of [...PLAN.textos, ...PLAN.vida, ...PLAN.mudancas]) {
      if (PLAN.locais[e.local].regiao !== FREIBURG) continue
      const region = regions.get(physicalRegion(e.local)!)
      expect(region,e.id).toBeDefined()
      const id=physicalTarget(e.local,e.alvo)
      // A inscrição é um item transportado: fica na Bolsa e é examinável
      // na caixa externa, não é uma segunda peça física na oficina.
      if (e.id==='re-inscricao') continue
      expect([...region!.props,...region!.exits,...region!.residents].some(x=>x.id===id),e.id).toBe(true)
    }
    for (const r of regionPlants.filter(r => r.lang==='de')) {
      const nav=createNavigation(r)
      for (const p of [...r.props.flatMap(p=>p.access?[p.access]:[]), ...r.residents.map(r=>r.at), ...Object.values(r.spawns), ...r.exits.map(e=>e.at)]) {
        expect(nav.walkable(p),r.id+JSON.stringify(p)).toBe(true)
        expect(nav.path(r.spawns.home,p,0),r.id+JSON.stringify(p)).not.toBeNull()
      }
      for (const p of Object.values(r.spawns)) expect(outsideExits(r,p)).toBe(true)
    }
  }, 30_000)

  it('acréscimos vivos (#401): caderno de Hanna, segredo do Weihnachtsmarkt, vizinhos na vitrine, café e postal na Bolsa ficam gravados no save', async () => {
    const june = new Date(2026, 5, 6, 11, 0)
    // 1. Segredo do Weihnachtsmarkt só aparece na janela aberta do evento.
    expect(christmasSecretOpen(open)).toBe(true)
    expect(christmasSecretOpen(closed)).toBe(false)
    expect(christmasSecretOpen(june)).toBe(false)
    let s = await loadStage(open)
    expect(stageView(s, open).visible(FREIBURG, 'advent-zettel', 'prop')).toBe(true)
    expect(stageView(s, closed).visible(FREIBURG, 'advent-zettel', 'prop')).toBe(false)
    expect(stageView(s, june).visible(FREIBURG, 'advent-zettel', 'prop')).toBe(false)
    expect(stageMoments(s, FREIBURG, 'advent-zettel', open)).toHaveLength(1)
    expect(stageMoments(s, FREIBURG, 'advent-zettel', june)).toEqual([])
    expect((await recordStageMoment('herr-brandt', 're-segredo-natal', () => open)).saved).toBe(true)

    // 2. Objeto com história num interior: caderneta de bancada de Hanna na oficina.
    expect(stageTexts(s, WORKSHOP, 'hannas-lupe', open)[0].texto).toContain('14. Mai 1987')
    expect((await recordStageMoment('frau-sommer', 're-caderno-hanna', () => open)).saved).toBe(true)
    s = await loadStage(open)
    expect(stageView(s, open).prop(WORKSHOP, 'hannas-lupe')).toBe('lido')
    expect(stageView(s, open).prop(FREIBURG, 'advent-zettel')).toBe('descoberto')
    expect(stageTexts(s, WORKSHOP, 'frau-sommer', open).some(t => t.texto.includes('Hannas Notiz'))).toBe(true)

    // 3. Após o reencontro, vizinhos reagem à vitrine, Kaufhaus anuncia a sala fechada e a segunda cadeira abre o café.
    await workshop()
    await action(FREIBURG, 'consulta-47', 're-copia-ajuda')
    const r1 = await confirmRailBoarding(reduceRail(initialRail, { type: 'board', route: 'freiburg-saint-claire', regionId: FREIBURG, request: { quest: ESQUECIDO_ID, edge: 're-trem-ajuda' } }).trip!, () => open)
    expect(r1.ok).toBe(true)
    await action(SAINT_CLAIRE, 'ficha-contact', 're-index', closed)
    await action(BOULANGERIE, 'enveloppe-messager', 're-lettre-balcao', closed)
    await action(BOULANGERIE, I.carta, 're-carta-ajuda')
    await action(BOULANGERIE, 'mesa-choix', 're-escolha-vitrine')
    const r2 = await confirmRailBoarding(reduceRail(initialRail, { type: 'board', route: 'saint-claire-freiburg', regionId: SAINT_CLAIRE, request: { quest: ESQUECIDO_ID, edge: 're-retour-ajuda' } }).trip!, () => open)
    expect(r2.ok).toBe(true)
    await action(WORKSHOP, 'frau-sommer', 're-sommer-vitrine-ajuda')

    s = await loadStage(open)
    expect(stageTexts(s, FREIBURG, 'baeckerei-verkauf', open)[0].texto).toContain('Une minute encore')
    expect(stageTexts(s, FREIBURG, 'kaufhaus-empfang', open)[0].texto).toContain('Tür bleibt noch zu')
    expect(stageMoments(s, FREIBURG, 'baeckerei-verkauf', open)[0].fato).toBe('re-vitrine-comentada-vitrine')
    await recordStageMoment('baeckerei-verkauf', 're-vitrine-comentada-vitrine', () => open)
    expect(stageMoments(s, WORKSHOP, 'zweiter-stuhl', open)[0].fato).toBe('re-cafe-tomado')
    await recordStageMoment('frau-sommer', 're-cafe-tomado', () => open)

    // 4. Postal de Saint-Claire depois de dois dias jogados fica relível na Bolsa após guardado.
    await loadStage(new Date(2026, 11, 8, 10))
    const later = new Date(2026, 11, 9, 10)
    s = await loadStage(later)
    expect(stageEpilogue(s)?.postalWaiting).toBe(true)
    expect((await action(WORKSHOP, I.postal, 're-postal-ajuda', later, ESQUECIDO_POSTAL_ID)).ok).toBe(true)
    s = await loadStage(later)
    expect(stageEpilogue(s)?.postalDone).toBe(true)
    expect(stageTexts(s, WORKSHOP, I.postal, later)[0].texto).toContain('Le pain est encore chaud')
    expect(stageMemories(s).map(m => m.id)).toEqual(expect.arrayContaining(['caderno-hanna', 'segredo-natal', 'rua-vitrine', 'cafe-sommer']))

    // Alinhamento #318: itens franceses apontam para NPCs franceses (resolve lingua 'fr' em fichaDe).
    for (const id of [I.foto, I.carta, I.postal]) {
      const def = WORLD_CATALOG.get(id)!
      expect(WORLD_NPCS[def.origem]?.lingua, id).toBe('fr')
    }
  })
})
