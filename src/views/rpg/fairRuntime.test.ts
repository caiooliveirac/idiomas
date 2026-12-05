import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as db from '../../lib/store'
import * as events from '../../lib/events'
import { xpFor } from '../../lib/game/economy'
import { fromEvents } from '../../lib/mastery/evidence'
import { FAIR_QUEST as fair, FAIR_FOLLOWUP as photo } from '../../lib/rpg/fair'
import { abandonar, nodeOf, opIdOf, start, step, type QuestDef } from '../../lib/rpg/quest'
import { loadAdventure, saveAdventure, type AdventureSnapshot, ADVENTURE_PATH, INV_PATH, AdventureConflict } from '../../lib/rpg/save'
import { WORLD_CATALOG } from '../../lib/rpg/stories'
import { confirmFairAction, confirmFairConversation, fairConversation, type FairObservation, type CommitFair } from './fairRuntime'
import { confirmedConversationTurn } from './FairConversation'

function storage() {
  const entries = new Map<string, string>()
  return {
    get length() { return entries.size },
    key: (i: number) => [...entries.keys()][i] ?? null,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value) },
    removeItem: (key: string) => { entries.delete(key) },
  }
}

beforeEach(() => { vi.stubGlobal('localStorage', storage()); vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

const glassPath = ['retirar-estojo', 'ver-ficha', 'voltar-ficha', 'ver-caderno', 'voltar-caderno', 'abrir-gavetas']
const edge = (def: QuestDef, state: AdventureSnapshot, id: string) => nodeOf(def, state.run.no).saidas.find(e => e.id === id)!
const commit = (def: QuestDef, state: AdventureSnapshot): CommitFair => async (inv, run, id) => {
  await saveAdventure(def, inv, run, state.revision, id)
  return true
}
async function play(def: QuestDef, ids: string[]) {
  for (const id of ids) {
    const s = await loadAdventure(def)
    expect(await confirmFairAction(def, s, edge(def, s, id), commit(def, s))).toBe(true)
  }
  return loadAdventure(def)
}

describe('evidência da Feira confirmada no save', () => {
  it('separa seleção independente de ajuda, no idioma da ação, sem produção, XP, FSRS ou domínio', async () => {
    const s = await play(fair, glassPath)
    await confirmFairAction(fair, s, edge(fair, s, 'separar-vidro'), commit(fair, s))
    let p = await play(photo, ['abrir-envelope', 'prova-invertida', 'devolver-invertida'])
    await confirmFairAction(photo, p, edge(photo, p, 'arquivar-prova'), commit(photo, p))
    await events.flushEvents()
    const logged = await events.readEvents('de')
    expect(logged).toHaveLength(2)
    expect(logged.map(e => [e.id, e.meta?.categoria, e.modality, e.meta?.tipo])).toEqual([
      ['rpg:quest:feira-bussola@1:visor', 'reconhecimento', 'read', 'independente'],
      ['rpg:quest:feira-fotografia@1:arquivar-prova', 'ajuda', 'read', 'assistida'],
    ])
    expect(await events.readEvents('fr')).toEqual([])
    expect(logged.every(e => xpFor(e) === 0 && e.kind !== 'review' && !e.rv && events.validateEvent(e, 'de').length === 0)).toBe(true)
    expect(fromEvents(logged, { lemmaOfCard: () => 'glas', isItem: () => true })).toEqual([])
    const chunks = await db.list('l-de/events')
    expect(chunks.flatMap(c => c.events)).toEqual(logged)
  })

  it('não cria nova evidência se o visor já tinha sido adquirido e a passagem é repetida após reabrir', async () => {
    const s = await play(fair, glassPath)
    const e = edge(fair, s, 'separar-vidro')
    await confirmFairAction(fair, s, e, commit(fair, s))
    await events.flushEvents()
    const before = await events.readEvents('de')
    const saved = await loadAdventure(fair)
    expect(saved.inv.ops).toContain(opIdOf(fair, e))
    await saveAdventure(fair, saved.inv, abandonar(fair, saved.run), saved.revision)
    const retry = await play(fair, glassPath)
    await confirmFairAction(fair, retry, e, commit(fair, retry))
    await events.flushEvents()
    expect(await events.readEvents('de')).toEqual(before)
    expect((await loadAdventure(fair)).run.evidencias).toHaveLength(1)
  })

  it('não emite antes da confirmação nem após falha; dois cliques/abas pagam e emitem só uma vez', async () => {
    const s = await play(fair, glassPath)
    const e = edge(fair, s, 'separar-vidro')
    await events.flushEvents()
    const before = await events.readEvents('de')
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota') })
    await expect(confirmFairAction(fair, s, e, commit(fair, s))).rejects.toThrow('quota')
    expect(await loadAdventure(fair)).toEqual(s)
    expect(await events.readEvents('de')).toEqual(before)
    const results = await Promise.allSettled([
      confirmFairAction(fair, s, e, commit(fair, s)),
      confirmFairAction(fair, s, e, commit(fair, s)),
    ])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect((results.find(r => r.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(AdventureConflict)
    await events.flushEvents()
    expect(await events.readEvents('de')).toHaveLength(before.length + 1)
    const reload = await loadAdventure(fair)
    expect(reload.run.no).toBe('oficina')
    expect(reload.inv.items['vidro-b17']).toBe(1)
    expect(reload.inv.ops.filter(o => o === opIdOf(fair, e))).toHaveLength(1)
  })

  it('falha na compra do visor não debita os euros sem item e avanço; retomada paga uma vez', async () => {
    await db.setNow(INV_PATH, { items: { euro: 4 }, ops: [] })
    const s = await play(fair, ['retirar-estojo'])
    const e = edge(fair, s, 'comprar-vidro')
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota') })
    await expect(confirmFairAction(fair, s, e, commit(fair, s))).rejects.toThrow('quota')
    const failed = await loadAdventure(fair)
    expect(failed).toEqual(s)
    expect(failed.inv.items.euro).toBe(4)
    expect(failed.inv.items['vidro-b17']).toBeUndefined()
    expect(failed.run.no).toBe('pecas')
    await confirmFairAction(fair, failed, e, commit(fair, failed))
    const reload = await loadAdventure(fair)
    expect(reload.run.no).toBe('oficina')
    expect(reload.inv.items.euro).toBeUndefined()
    expect(reload.inv.items['vidro-b17']).toBe(1)
    expect(reload.inv.ops.filter(op => op === opIdOf(fair, e))).toHaveLength(1)
    await expect(confirmFairAction(fair, s, e, commit(fair, s))).rejects.toBeInstanceOf(AdventureConflict)
    expect(await loadAdventure(fair)).toEqual(reload)
    expect(await events.readEvents('de')).toEqual([])
  })

  it('pista de Brandt muda exclusivamente a assistência, nunca fatos de progresso, estado ou bolsa', async () => {
    const s = await play(fair, ['retirar-estojo'])
    await confirmFairConversation(fair, s, { topic: 'vidro' }, commit(fair, s))
    const saved = await loadAdventure(fair)
    expect(saved.run.flags).toEqual(s.run.flags)
    expect(saved.run.no).toBe(s.run.no)
    expect(saved.inv).toEqual(s.inv)
    expect(step(fair, WORLD_CATALOG, saved.run, saved.inv, 'abrir-gavetas').ok).toBe(false)
    const answer = await play(fair, glassPath.slice(1))
    await confirmFairAction(fair, answer, edge(fair, answer, 'separar-vidro'), commit(fair, answer))
    expect((await loadAdventure(fair)).run.evidencias[0].tipo).toBe('assistida')
  })
})

describe('conversa da Feira sem evidência inventada', () => {
  it('texto e voz indisponível são fallback persistente; STT simulado não é produção', async () => {
    const s = await play(fair, ['retirar-estojo'])
    // O documento legado não é fonte de progresso ou contexto: só o diário confirmado.
    await db.setNow('rpg/conversa-herr-brandt', { topic: 'foto' })
    const observe = async (notice: FairObservation) => {
      const current = await loadAdventure(fair)
      return confirmFairConversation(fair, current, notice, commit(fair, current))
    }
    expect(await observe({ fallback: 'sem-microfone' })).toBe(true)
    expect((await loadAdventure(fair)).run.flags).toEqual(s.run.flags)
    expect(await confirmedConversationTurn('Welches Glas passt?', '', 'A0', 'abertura', 'texto', observe)).toMatchObject({ topic: 'vidro' })
    const after = await loadAdventure(fair)
    expect(fairConversation(after.run)?.topic).toBe('vidro')
    expect(after.run.ajuda['brandt-vidro']).toBe(4)
    expect(after.run.no).toBe(s.run.no)
    expect(after.run.flags).toEqual(s.run.flags)
    expect(after.inv).toEqual(s.inv)
    expect(await db.get('rpg/conversa-herr-brandt')).toEqual({ topic: 'foto' })
    await events.flushEvents()
    const before = await events.readEvents('de')
    expect(before.map(e => [e.id, e.meta?.categoria, e.meta?.motivo])).toEqual([
      ['rpg:quest:feira-bussola@1:conversa:texto', 'fallback', 'texto'],
      ['rpg:quest:feira-bussola@1:conversa:voz-indisponivel', 'fallback', 'sem-microfone'],
    ])
    // Reload/mesma fala, outra falha de voz e uma resposta STT simulada.
    expect(await observe({ fallback: '429' })).toBe(true)
    await confirmedConversationTurn('Welches Glas passt?', '', 'A0', fairConversation(after.run)!.topic!, 'texto', observe)
    const stt = await confirmedConversationTurn('Was zeigt das Foto?', '', 'A0', 'vidro', 'stt', observe)
    expect(stt?.topic).toBe('foto')
    await events.flushEvents()
    expect(await events.readEvents('de')).toEqual(before)
    expect(before.every(e => e.modality !== 'speak' && e.meta?.categoria !== 'producao' && xpFor(e) === 0)).toBe(true)
    const saved = await loadAdventure(fair)
    expect(saved.run.ajuda['brandt-foto']).toBe(4)
    expect(saved.run.flags).toEqual(s.run.flags)
    expect(saved.inv).toEqual(s.inv)
  })

  it('falha de gravação retém pista e não registra fallback; reenvio após confirmação registra uma vez', async () => {
    const s = await play(fair, ['retirar-estojo'])
    const observe = async (notice: FairObservation) => {
      const current = await loadAdventure(fair)
      return confirmFairConversation(fair, current, notice, commit(fair, current))
    }
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota') })
    const answer = () => confirmedConversationTurn('Welches Glas passt?', '', 'B1', 'abertura', 'texto', observe)
    expect(await answer()).toBeNull()
    expect(await loadAdventure(fair)).toEqual(s)
    expect(await events.readEvents('de')).toEqual([])
    expect(await answer()).toMatchObject({ topic: 'vidro' })
    await answer()
    await events.flushEvents()
    expect(await events.readEvents('de')).toHaveLength(1)
  })
})

it('a pista da foto consultada noutra aba continua assistida no arquivo após o conflito', async () => {
  await play(fair, ['retirar-estojo', 'trocar-broche', 'retirar-calco', 'girar-estojo', 'restaurar-bussola', 'guardar-bussola'])
  const archive = await play(photo, ['abrir-envelope'])
  const primary = await loadAdventure(fair)
  await confirmFairConversation(fair, primary, { topic: 'foto' }, commit(fair, primary))
  // A aba que abriu o arquivo antes da pista carrega a revisão atual após o conflito,
  // e deve ler as pistas do capítulo anterior dessa mesma revisão, não da montagem.
  const e = edge(photo, archive, 'arquivar-prova')
  await expect(confirmFairAction(photo, archive, e, commit(photo, archive))).rejects.toBeInstanceOf(AdventureConflict)
  const fresh = await loadAdventure(photo)
  await confirmFairAction(photo, fresh, e, commit(photo, fresh))
  expect((await loadAdventure(photo)).run.evidencias[0].tipo).toBe('assistida')
})

it('resposta de gravação perdida após pagar não gera novo evento no reload', async () => {
  const s = await play(fair, glassPath)
  const e = edge(fair, s, 'separar-vidro')
  const set = localStorage.setItem.bind(localStorage)
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce((key, value) => { set(key, value); throw new Error('resposta perdida') })
  await expect(confirmFairAction(fair, s, e, commit(fair, s))).rejects.toThrow('resposta perdida')
  expect(await events.readEvents('de')).toEqual([])
  const reload = await loadAdventure(fair)
  expect(reload.run.no).toBe('oficina')
  expect(reload.inv.items['vidro-b17']).toBe(1)
  expect(reload.inv.ops).toContain(opIdOf(fair, e))
  await expect(confirmFairAction(fair, s, e, commit(fair, s))).rejects.toBeInstanceOf(AdventureConflict)
  expect(await events.readEvents('de')).toEqual([])
})
