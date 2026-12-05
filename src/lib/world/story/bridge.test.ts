import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { actOnStage, conditionMatches, fairDoorOpen, fairDoorText, loadStage, stageActions, stageTexts, stageView } from './bridge'
import { ANTIQUE, FAIR_DOOR, FAIR_EXIT, FREIBURG, INN, READING_ROOM, WORKSHOP, physicalRegion, physicalTarget, residentAt } from './sites'
import { RELOGIO_ESQUECIDO_PALCO as PLAN } from './relogio-esquecido'
import { ESQUECIDO_ID, ESQUECIDO_POSTAL_ID, RE_FATO as F, RE_ITEM as I } from '../../rpg/packs/relogio-esquecido'
import { loadAdventure, saveAdventure, loadProvenance, loadBonds, questPath } from '../../rpg/save'
import { abandonar, step } from '../../rpg/quest'
import { WORLD_CATALOG, storyOf } from '../../rpg/stories'
import { createNavigation } from '../navigation'
import { connectedCatalog, regionPlants } from '../regionCatalog'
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

  it('se o Diário estiver na sala mas a posição estiver na rua, a saída lógica recupera a caixa externa', async () => {
    await workshop()
    expect((await action(FREIBURG, FAIR_DOOR, 're-entrar-muenster', open)).ok).toBe(true)
    expect((await action(FREIBURG, FAIR_DOOR, 're-sair-sala', closed)).ok).toBe(true)
    expect((await action(FREIBURG, 'consulta-47', 're-copia-ajuda', closed)).ok).toBe(true)
  })

  it.each(['familia','vitrine'])('projeta a memória depois do reencontro %s e o postal de dias jogados', async ending => {
    // O ato francês pertence a t5; a prova de projeção usa a mesma quest do
    // Diário, sem fixtures de flags/resultados ou segundo save.
    await workshop()
    expect((await action(FREIBURG, 'consulta-47', 're-copia-ajuda')).ok).toBe(true)
    let { run, inv } = await loadAdventure(main)
    for (const id of ['re-trem','re-index','re-lettre-balcao','re-carta','re-escolha-'+ending,'re-retour']) {
      const r = step(main,WORLD_CATALOG,run,inv,id)
      if (!r.ok) throw Error(id)
      ;({run,inv}=r)
    }
    await saveAdventure(main,inv,run)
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
  })
})
