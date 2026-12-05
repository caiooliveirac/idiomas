import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as events from '../../lib/events'
import { xpFor } from '../../lib/game/economy'
import { fromEvents } from '../../lib/mastery/evidence'
import { unitStates } from '../../lib/rpg/curriculum'
import { comprarFerramenta } from '../../lib/rpg/bancada'
import { emptyClasse, escolherOrigem, trocarModelo } from '../../lib/rpg/classes'
import { abandonar, options, start, step, type QuestDef } from '../../lib/rpg/quest'
import { pilotQuest } from '../../lib/rpg/pilot'
import { relogioQuest } from '../../lib/rpg/relogio'
import { loadAdventure, saveAdventure, AdventureConflict, type AdventureSnapshot } from '../../lib/rpg/save'
import { praticar } from '../../lib/rpg/skills'
import { WORLD_CATALOG } from '../../lib/rpg/stories'
import { adventureContext, confirmAdventureAction } from './Adventure'

const quest = relogioQuest()

function naBanca() {
  const recebido = step(quest, WORLD_CATALOG, start(quest), { items: { euro: 20 }, ops: [] }, 'brandt-uhr')
  if (recebido.ok === false) throw new Error(recebido.motivo)
  const marca = step(quest, WORLD_CATALOG, recebido.run, recebido.inv, 'marke')
  if (marca.ok === false) throw new Error(marca.motivo)
  const skills = praticar({}, quest.id, quest.nos[1].saidas.find(e => e.id === 'marke')!)
  return { run: marca.run, inv: marca.inv, skills, classe: emptyClasse() }
}

type Jogador = ReturnType<typeof naBanca>
const bloqueio = (st: Jogador, id: string, eventos: string[] = []) =>
  options(quest, st.run, st.inv, adventureContext(st, eventos)).find(o => o.edge.id === id)!.bloqueio
const agir = (st: Jogador, id: string, eventos: string[] = []) =>
  step(quest, WORLD_CATALOG, st.run, st.inv, id, adventureContext(st, eventos))

describe('contexto das quests na Aventura', () => {
  it.each([
    ['sk-leserausweis', 'deduzir-rapido', 'investigacao', 'oficina-wehrle'],
    ['sk-lupe', 'hinterzimmer', 'avaliacao', 'achou-original'],
  ])('a compra de %s abre a rota %s sem treinar a skill', (item, edge, skill, flag) => {
    const inicial = naBanca()
    expect(bloqueio(inicial, edge)).toBe(`precisa de ${skill} 1`)
    expect(agir(inicial, edge).ok).toBe(false)
    const compra = comprarFerramenta(inicial.inv, WORLD_CATALOG, item)
    if (compra.ok === false) throw new Error(compra.motivo)
    const depois = { ...inicial, inv: compra.inv }
    expect(depois.skills).toBe(inicial.skills)
    expect(bloqueio(depois, edge)).toBeNull()
    expect(agir(depois, edge)).toMatchObject({ ok: true, run: { flags: expect.arrayContaining([flag]) } })

    // O bônus depende da bolsa atual, não de uma compra passada (ledger).
    const items = { ...depois.inv.items }
    delete items[item]
    expect(bloqueio({ ...depois, inv: { ...depois.inv, items } }, edge)).toBe(`precisa de ${skill} 1`)
  })

  it('o investigador ganha a dedução rápida só enquanto o ofício dá o bônus', () => {
    const inicial = naBanca()
    expect(bloqueio(inicial, 'deduzir-rapido')).toBe('precisa de investigacao 1')
    const origem = escolherOrigem(inicial.classe, 'investigador')
    if (origem.ok === false) throw new Error(origem.motivo)
    const depois = { ...inicial, classe: origem.c }
    expect(depois.inv).toBe(inicial.inv)
    expect(depois.skills).toBe(inicial.skills)
    expect(bloqueio(depois, 'deduzir-rapido')).toBeNull()
    expect(agir(depois, 'deduzir-rapido')).toMatchObject({ ok: true, run: { flags: expect.arrayContaining(['oficina-wehrle']) } })
    expect(bloqueio({ ...depois, run: { ...depois.run, flags: ['auftrag'] } }, 'deduzir-rapido')).toBe('falta descobrir: spur-marke')
    const semOficio = { ...depois, classe: trocarModelo(depois.classe, 'mestre') }
    expect(bloqueio(semOficio, 'deduzir-rapido')).toBe('precisa de investigacao 1')
    expect(agir(semOficio, 'deduzir-rapido').ok).toBe(false)
  })

  it('soma prática, equipamento e ofício, sem alterar o histórico de prática', () => {
    const st = naBanca()
    const skills = { ...st.skills, investigacao: ['a', 'b'] }
    const ctx = adventureContext({
      ...st, skills, classe: { modelo: 'origem', origem: 'investigador' },
      inv: { ...st.inv, items: { ...st.inv.items, 'sk-leserausweis': 1 } },
    }, [])
    expect(ctx.skills.investigacao).toBe(3)
    expect(skills.investigacao).toEqual(['a', 'b'])
  })

  it('o bônus de Barganha não dispensa visitante, calendário ou saldo', () => {
    const inicial = naBanca()
    const caminho = agir(inicial, 'zum-markt')
    if (caminho.ok === false) throw new Error(caminho.motivo)
    const stand = { ...inicial, run: caminho.run, inv: caminho.inv }
    const eventos = ['weihnachtsmarkt']
    const edge = 'toni-feilschen'
    expect(bloqueio(stand, edge, eventos)).toBe('precisa de barganha 1')
    const comerciante: Jogador = { ...stand, classe: { modelo: 'origem', origem: 'comerciante' } }
    expect(bloqueio(comerciante, edge)).toBe('toni-wehrle não está aqui agora')
    expect(bloqueio({ ...comerciante, inv: { ...stand.inv, items: { ...stand.inv.items, euro: 7 } } }, edge, eventos)).toBe('falta euro')
    expect(bloqueio(comerciante, edge, eventos)).toBeNull()
    expect(agir(comerciante, edge, eventos)).toMatchObject({ ok: true, inv: { items: { euro: 12, 'kuckuck-neu': 1 } } })
  })
})

describe('evidência confirmada na Aventura (relógio cuco / StoryPack)', () => {
  beforeEach(() => {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      get length() { return data.size },
      key: (i: number) => [...data.keys()][i] ?? null,
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => { data.set(k, v) },
      removeItem: (k: string) => { data.delete(k) },
    })
    vi.useFakeTimers()
  })
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

  const commit = (def: QuestDef, s: AdventureSnapshot): Parameters<typeof confirmAdventureAction>[4] => async (inv, run, edgeId) => {
    await saveAdventure(def, inv, run, s.revision, edgeId)
    return true
  }
  const selection = { tentativas: 1, unidades: ['de.A2.recado'], leu: true, assistida: false }
  const answer = async (id: string, extra = selection) => {
    const s = await loadAdventure(quest)
    return confirmAdventureAction(quest, s, id, {}, commit(quest, s), extra)
  }
  const restart = async () => {
    const s = await loadAdventure(quest)
    return saveAdventure(quest, s.inv, abandonar(quest, s.run), s.revision)
  }

  it.each([false, true])('mantém o primeiro bilhete, mesmo repetindo em outro dia e com ajuda diferente (ajuda inicial: %s)', async assisted => {
    const id = 'brandt-zettel'
    await answer(assisted ? id + '-ajuda' : id, { ...selection, assistida: assisted })
    await events.flushEvents()
    const first = await events.readEvents('de')
    expect(first).toHaveLength(1)
    expect(first[0]).toMatchObject({
      id: 'rpg:quest:feira-relogio@1:brandt-zettel', lang: 'de', item: 'feira-relogio/brandt-zettel',
      kind: 'roleplay_turn', modality: 'read', result: 'done', hints: assisted ? 1 : 0,
      meta: { categoria: assisted ? 'ajuda' : 'reconhecimento', tipo: assisted ? 'assistida' : 'independente' },
    })
    const initial = await loadAdventure(quest)
    vi.setSystemTime(Date.now() + 86_400_000)
    await restart()
    await answer(assisted ? id : id + '-ajuda', { ...selection, assistida: !assisted })
    await events.flushEvents()
    const saved = await loadAdventure(quest)
    expect(saved.run.no).toBe('spuren')
    expect(saved.inv.items['uhr-defekt']).toBe(1)
    expect(saved.inv.ops.filter(o => o === 'quest:feira-relogio@1:uhr')).toHaveLength(1)
    expect(saved.run.evidencias).toEqual(initial.run.evidencias)
    expect(await events.readEvents('de')).toEqual(first)
    expect(unitStates(first).get('de.A2.recado')).toBe(assisted ? 'apresentada' : 'praticada')
    expect(first.every(e => xpFor(e) === 0 && !e.rv && events.validateEvent(e, 'de').length === 0)).toBe(true)
    expect(fromEvents(first, { lemmaOfCard: () => 'uhr', isItem: () => true })).toEqual([])
  })

  it('não confunde o bilhete com a escuta, apesar de compartilharem a recompensa do relógio', async () => {
    await answer('brandt-zettel')
    await restart()
    await answer('brandt-uhr', { ...selection, leu: false })
    await events.flushEvents()
    expect((await events.readEvents('de')).map(e => [e.id, e.modality]).sort()).toEqual([
      ['rpg:quest:feira-relogio@1:brandt-uhr', 'listen'],
      ['rpg:quest:feira-relogio@1:brandt-zettel', 'read'],
    ])
    const saved = await loadAdventure(quest)
    expect(saved.inv.items['uhr-defekt']).toBe(1)
    expect(saved.run.evidencias).toHaveLength(2)
  })

  it('respeita a evidência de um save legado cujo log ainda tinha id aleatório', async () => {
    const s = await loadAdventure(quest)
    const old = step(quest, WORLD_CATALOG, s.run, s.inv, 'brandt-zettel-ajuda')
    if (old.ok === false) throw new Error(old.motivo)
    await saveAdventure(quest, old.inv, old.run, s.revision, 'brandt-zettel-ajuda')
    events.logEvent({ kind: 'roleplay_turn', result: 'done', modality: 'read', src: 'rpg',
      item: 'feira-relogio/brandt-zettel', meta: { rpg: quest.id, tipo: 'assistida' } }, 'de')
    await events.flushEvents()
    const before = await events.readEvents('de')
    await restart()
    await answer('brandt-zettel')
    await events.flushEvents()
    expect(before).toHaveLength(1)
    expect(await events.readEvents('de')).toEqual(before)
    expect((await loadAdventure(quest)).run.evidencias).toEqual(old.run.evidencias)
  })

  it('só registra após persistência; falha e concorrência não criam evento nem item duplicado', async () => {
    const s = await loadAdventure(quest)
    const attempt = () => confirmAdventureAction(quest, s, 'brandt-zettel', {}, commit(quest, s), selection)
    expect(await confirmAdventureAction(quest, s, 'brandt-zettel', {}, async () => false, selection)).toBeNull()
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota') })
    await expect(attempt()).rejects.toThrow('quota')
    expect(await loadAdventure(quest)).toEqual(s)
    expect(await events.readEvents('de')).toHaveLength(0)
    const results = await Promise.allSettled([attempt(), attempt()])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect((results.find(r => r.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(AdventureConflict)
    await events.flushEvents()
    expect(await events.readEvents('de')).toHaveLength(1)
    expect((await loadAdventure(quest)).inv.items['uhr-defekt']).toBe(1)
  })

  it('registra a seleção em francês como leitura assistida, não fala/escrita nem produção', async () => {
    const pilot = pilotQuest('B1')
    const s = await loadAdventure(pilot)
    const atPadaria = await saveAdventure(pilot, s.inv, { ...s.run, no: 'fr-praca', checkpoint: 'fr-praca' }, s.revision)
    await confirmAdventureAction(pilot, atPadaria, 'laurent-ajuda', {}, commit(pilot, atPadaria), { ...selection, unidades: [], assistida: true })
    await events.flushEvents()
    expect(await events.readEvents('de')).toEqual([])
    expect(await events.readEvents('fr')).toMatchObject([{
      id: 'rpg:quest:piloto-mapa@1:laurent', lang: 'fr', modality: 'read', hints: 1,
      meta: { categoria: 'ajuda', tipo: 'assistida' },
    }])
    expect((await loadAdventure(pilot)).run.evidencias[0]).toMatchObject({ lingua: 'fr', modalidade: 'ler', tipo: 'assistida' })
  })
})
