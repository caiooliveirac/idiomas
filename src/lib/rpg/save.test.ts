import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as db from '../store'
import { SyncEngine } from '../sync'
import { memStore, runSync } from '../../../server/sync.mjs'
import { pilotQuest, PILOT_CATALOG } from './pilot'
import { FAIR_FOLLOWUP, FAIR_QUEST } from './fair'
import { WORLD_CATALOG } from './stories'
import { paoQuest1 } from './packs/misterio-pao'
import { comprarFerramenta, decidir, faixaDe } from './bancada'
import { CASOS } from './bancadaCasos'
import { BANCADA_PATH, CLASSE_PATH } from './bancadaSave'
import { LUNA_BOND, lunaQuest } from './luna'
import { start, step, type QuestDef } from './quest'
import { relogioQuest } from './relogio'
import {
  activeQuest, ADVENTURE_PATH, AdventureConflict, type AdventureSnapshot,
  INV_PATH, loadAdventure, loadBonds, touchBonds, questPath, saveAdventure, saveBancadaChange,
} from './save'

const pilot = pilotQuest('B1')
const other = { ...pilot, id: 'outra-encomenda' }

function takeOrder(quest: QuestDef, state: AdventureSnapshot) {
  const out = step(quest, PILOT_CATALOG, state.run, state.inv, 'ouvir-pedido')
  if (!out.ok) throw new Error('Pedido indisponível')
  return saveAdventure(quest, out.inv, out.run, state.revision, 'ouvir-pedido')
}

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

beforeEach(() => vi.stubGlobal('localStorage', storage()))
afterEach(() => {
  db.setWriteHook(null)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('persistência da aventura', () => {
  it('migra os diários e a bolsa juntos quando a primeira ação é de outra quest', async () => {
    const oldRun = { ...start(pilot), no: 'fr-padaria', checkpoint: 'fr-praca' }
    await db.setNow(INV_PATH, { items: { euro: 7 }, ops: ['legado'] })
    await db.setNow(questPath(pilot.id), oldRun)
    const fresh = await loadAdventure(other)
    expect(fresh.nova).toBe(true)
    expect(await activeQuest('fr')).toMatchObject({ estado: 'ativa', regiao: 'fr-saint-claire' })
    const saved = await takeOrder(other, fresh)
    expect(saved.inv.items).toMatchObject({ euro: 7, erdbeeren: 2 })
    // Reload em uma segunda cópia que recebeu apenas o novo documento pelo transporte.
    await db.rawDel(INV_PATH)
    await db.rawDel(questPath(pilot.id))
    expect(await loadAdventure(pilot)).toMatchObject({ nova: false, run: oldRun, inv: saved.inv })
    expect(await loadAdventure(other)).toEqual(saved)
    expect(await activeQuest('de')).toBeNull()
  })

  it('o parecer confirmado grava ofício, taxa e prática juntos, mesmo com falha, clique duplo e recarga', async () => {
    await db.setNow(INV_PATH, { items: { euro: 15 }, ops: [] })
    await db.setNow(CLASSE_PATH, { modelo: 'origem', origem: 'antiquario' })
    await db.setNow(BANCADA_PATH, { abertos: {}, feitos: {}, rodada: 3, certos: 2 })
    const first = await loadAdventure(pilot)
    expect(first.classe.origem).toBe('antiquario')
    expect(first.bancada.certos).toBe(2)
    const c = CASOS.find(x => x.tipo === 'parecer')!
    const result = decidir(first.bancada, first.skills, first.inv, WORLD_CATALOG, c,
      { autentico: c.verdade.autentico, faixa: faixaDe(c.verdade.valor) }, '2026-12-05')
    if (result.ok === false) throw new Error(result.motivo)
    const change = { bancada: result.b, classe: first.classe, skills: result.skills, inv: result.inv, provenance: first.provenance }
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota') })
    await expect(saveBancadaChange(pilot, first.revision, change)).rejects.toThrow('quota')
    expect(await loadAdventure(pilot)).toEqual(first)
    await saveBancadaChange(pilot, first.revision, change)
    await expect(saveBancadaChange(pilot, first.revision, change)).rejects.toBeInstanceOf(AdventureConflict)
    await db.rawDel(CLASSE_PATH)
    await db.rawDel(BANCADA_PATH)
    expect(await loadAdventure(other)).toMatchObject({ ...change, classe: { modelo: 'origem', origem: 'antiquario' } })
    expect((await loadAdventure(pilot)).nova).toBe(true)
    const played = await takeOrder(pilot, await loadAdventure(pilot))
    expect(played.bancada).toEqual(change.bancada)
    expect(played.inv.items.euro).toBe(result.inv.items.euro)
    const purchase = comprarFerramenta(played.inv, WORLD_CATALOG, 'sk-lupe')
    if (purchase.ok === false) throw new Error(purchase.motivo)
    await saveBancadaChange(pilot, played.revision, { ...change, inv: purchase.inv, provenance: played.provenance })
    const after = await loadAdventure(pilot)
    expect(after.inv.items).toMatchObject({ 'sk-lupe': 1, euro: played.inv.items.euro - 15 })
    expect(after.run).toEqual(played.run)
  })

  it('retoma o mistério do pão e sua espera em dias jogados pelo mesmo save da missão', async () => {
    const def = paoQuest1()
    await touchBonds('2026-12-05')
    let state = await loadAdventure(def)
    expect(state.fios).toContainEqual(expect.objectContaining({ quest: 'pao-1', tipo: 'novo' }))
    for (const id of ['pao-aviso', 'pao-zu-albiez', 'pao-deixar']) {
      const out = step(def, WORLD_CATALOG, state.run, state.inv, id)
      if (out.ok === false) throw new Error(out.motivo)
      await saveAdventure(def, out.inv, out.run, state.revision, id)
      state = await loadAdventure(def)
      if (!out.run.terminada) expect(state.fios).toContainEqual(expect.objectContaining({ quest: 'pao-1', tipo: 'continuar' }))
    }
    expect((await loadAdventure(pilot)).fios).toContainEqual(expect.objectContaining({ tipo: 'amanha' }))
    expect(await db.get('rpg/historias/arcos')).toBeNull()
    expect(await db.get(ADVENTURE_PATH)).toMatchObject({ arcLog: { 'pao-1': 1 }, runs: { 'pao-1': { terminada: true } } })
    await touchBonds('2027-01-20')
    expect((await loadAdventure(pilot)).fios).toContainEqual(expect.objectContaining({ quest: 'pao-2', tipo: 'novo' }))
  })

  it('importa o dia de conclusão do diário legado da padaria sem reabrir a acusação', async () => {
    const def = paoQuest1()
    await touchBonds('2026-12-05')
    await db.setNow(questPath(def.id), { ...start(def), no: 'fim', terminada: true })
    await db.setNow('rpg/historias/arcos', { 'pao-1': 1 })
    await takeOrder(pilot, await loadAdventure(pilot))
    await db.rawDel(questPath(def.id))
    await db.rawDel('rpg/historias/arcos')
    const state = await loadAdventure(def)
    expect(state.run.terminada).toBe(true)
    expect(state.fios).toContainEqual(expect.objectContaining({ tipo: 'amanha' }))
  })

  it('só um de dois cliques sobre o mesmo passo avança e paga', async () => {
    const began = await loadAdventure(pilot)
    const writes = await Promise.allSettled([takeOrder(pilot, began), takeOrder(pilot, began)])
    expect(writes.filter(w => w.status === 'fulfilled')).toHaveLength(1)
    const conflict = writes.find(w => w.status === 'rejected') as PromiseRejectedResult
    expect(conflict.reason).toBeInstanceOf(AdventureConflict)
    expect(conflict.reason.current).toEqual(await loadAdventure(pilot))
    expect(conflict.reason.current.inv.items.erdbeeren).toBe(2)
    expect(conflict.reason.current.inv.ops).toHaveLength(1)
  })

  it('uma sync do save antigo entre abrir e migrar não perde a atualização', async () => {
    await db.setNow(INV_PATH, { items: { euro: 1 }, ops: ['primeiro'] })
    const began = await loadAdventure(pilot)
    await db.setNow(INV_PATH, { items: { euro: 6 }, ops: ['primeiro', 'segundo'] })
    await expect(takeOrder(pilot, began)).rejects.toBeInstanceOf(AdventureConflict)
    const next = await takeOrder(pilot, await loadAdventure(pilot))
    expect(next.inv.items.euro).toBe(6)
  })

  it('uma resposta que chegou depois de trocar de missão não grava com o identificador da outra', async () => {
    const began = await loadAdventure(pilot)
    await expect(saveAdventure(other, began.inv, began.run, began.revision)).rejects.toThrow('missão aberta')
    expect((await loadAdventure(other)).nova).toBe(true)
  })

  it('recusar a escrita de uma quest desatualizada preserva a outra e permite recalcular a ação', async () => {
    const a = await loadAdventure(other)
    await takeOrder(pilot, await loadAdventure(pilot))
    await expect(takeOrder(other, a)).rejects.toBeInstanceOf(AdventureConflict)
    const updated = await takeOrder(other, await loadAdventure(other))
    expect(updated.inv.items.erdbeeren).toBe(4)
    expect((await loadAdventure(pilot)).run.no).toBe('pedido')
  })

  it('falha na escrita não avança o diário ou o saldo; repetir depois é seguro', async () => {
    const began = await loadAdventure(pilot)
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota') })
    await expect(takeOrder(pilot, began)).rejects.toThrow('quota')
    expect(await loadAdventure(pilot)).toEqual(began)
    const after = await takeOrder(pilot, began)
    expect(await loadAdventure(pilot)).toEqual(after)
    expect(after.inv.ops).toHaveLength(1)
  })

  it('não trata falha de leitura, dado corrompido ou versão desconhecida como novo jogo', async () => {
    const after = await takeOrder(pilot, await loadAdventure(pilot))
    vi.spyOn(localStorage, 'getItem').mockImplementationOnce(() => { throw new Error('armazenamento indisponível') })
    await expect(loadAdventure(pilot)).rejects.toThrow('armazenamento indisponível')
    expect(await loadAdventure(pilot)).toEqual(after)
    localStorage.setItem('id:local/' + ADVENTURE_PATH, '{')
    await expect(loadAdventure(pilot)).rejects.toThrow()
    await db.setNow(ADVENTURE_PATH, { v: 2 })
    await expect(saveAdventure(pilot, after.inv, after.run, after.revision)).rejects.toThrow('diário salvo')
    expect(await db.get(ADVENTURE_PATH)).toEqual({ v: 2 })
  })

  it.each(['comprar-vidro', 'trocar-broche'])('preserva o local, a data e o interlocutor de %s após outra missão', async choice => {
    await db.setNow(INV_PATH, { items: { euro: 4 }, ops: ['legado'] })
    const now = vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-12-04T16:00:00Z').valueOf())
    let state = await loadAdventure(FAIR_QUEST)
    async function play(def: QuestDef, action: string) {
      const next = step(def, WORLD_CATALOG, state.run, state.inv, action)
      if (!next.ok) throw new Error(action)
      state = await saveAdventure(def, next.inv, next.run, state.revision, action)
    }
    await play(FAIR_QUEST, 'retirar-estojo')
    expect(state.provenance['broche-feira'].com).toBeUndefined()
    now.mockReturnValue(new Date('2026-12-05T16:00:00Z').valueOf())
    await play(FAIR_QUEST, choice)
    await play(FAIR_QUEST, 'retirar-calco')
    await play(FAIR_QUEST, 'girar-estojo')
    await play(FAIR_QUEST, 'restaurar-bussola')
    await play(FAIR_QUEST, 'guardar-bussola')
    now.mockReturnValue(new Date('2026-12-06T16:00:00Z').valueOf())
    state = await loadAdventure(FAIR_FOLLOWUP)
    await play(FAIR_FOLLOWUP, 'abrir-envelope')
    await play(FAIR_FOLLOWUP, 'arquivar-prova')
    const { provenance } = await loadAdventure(FAIR_QUEST)
    expect(provenance['vidro-b17']).toMatchObject({ quando: '2026-12-05', lugar: 'Banca de peças · Münsterplatz', regiao: 'de-altstadt', com: 'herr-meier', evento: 'Feira das descobertas' })
    expect(provenance['foto-b17']).toMatchObject({ quando: '2026-12-06', quest: FAIR_FOLLOWUP.id })
    expect(provenance['broche-feira'].quando).toBe('2026-12-04')
    expect(provenance.euro).toBeUndefined()
  })

  it('abre os saves #205, #250 e #239 juntos e mantém seus dados após a primeira ação da Feira', async () => {
    // Formatos persistidos por 320cdef (#205), 2e90fc2 (#250) e 0b77440 (#239):
    // literais independentes do start() atual, com ações e chaves do ledger antigas.
    const clock = relogioQuest()
    const oldRun = {
      quest: 'piloto-mapa', version: 1, no: 'pedido', checkpoint: 'pedido', flags: ['pedido-mapa'],
      ajuda: {}, terminada: false,
      evidencias: [{ edge: 'ouvir-pedido', lingua: 'de', modalidade: 'ouvir', alvo: 'entender o pedido e por que a peça faltante importa para ela', tipo: 'independente' }],
    }
    const clockRun = {
      quest: 'feira-relogio', version: 1, no: 'fim', checkpoint: 'entscheidung',
      flags: ['auftrag', 'tem-cuco', 'anleitung', 'q-alt'], ajuda: {}, terminada: true,
      evidencias: [{ edge: 'brandt-uhr', lingua: 'de', modalidade: 'ouvir', alvo: 'entender o pedido e o trato', tipo: 'independente' }],
    }
    const prov = { quando: '2026-12-01', lugar: 'oficina', regiao: 'de-altstadt', quest: clock.id, titulo: clock.titulo }
    const bonds = { dia: 12, ultimaData: '2026-12-04', bonds: { [LUNA_BOND.id]: {
      capitulos: { gassi: 'feito', pfote: 'feito', schlossberg: 'feito' },
      feitoEm: { gassi: 4, pfote: 5, schlossberg: 8 },
      memoria: [{ dia: 4, fato: 'feito:gassi' }, { dia: 5, fato: 'feito:pfote' }, { dia: 8, fato: 'feito:schlossberg' }],
      companheiro: true, visto: '2026-12-04',
    } } }
    const oldInventory = {
      items: { euro: 8, kuckucksuhr: 1, erdbeeren: 2, 'karte-nord': 1, 'notiz-fr': 1 },
      ops: ['quest:piloto-mapa@1:pedido-yilmaz', 'quest:piloto-mapa@1:trabalho-banca',
        'quest:feira-relogio@1:uhr', 'quest:feira-relogio@1:kuckuck-alt', 'quest:feira-relogio@1:restauro'],
    }
    await db.setNow(INV_PATH, oldInventory)
    await db.setNow(questPath(pilot.id), oldRun)
    await db.setNow(questPath(clock.id), clockRun)
    await db.setNow('rpg/prov', { kuckucksuhr: prov })
    await db.setNow('rpg/skills', { fabricacao: ['feira-relogio:einbauen-alt'] })
    await db.setNow('rpg/bonds', bonds)
    const first = await loadAdventure(FAIR_QUEST)
    const out = step(FAIR_QUEST, WORLD_CATALOG, first.run, first.inv, 'aceitar-estojo')
    if (!out.ok) throw new Error('estojo')
    await saveAdventure(FAIR_QUEST, out.inv, out.run, first.revision, 'aceitar-estojo')
    for (const path of [INV_PATH, questPath(pilot.id), questPath(clock.id), 'rpg/prov', 'rpg/skills', 'rpg/bonds']) await db.rawDel(path)
    expect(await loadAdventure(clock)).toMatchObject({
      inv: { items: { ...oldInventory.items, 'corpo-b17': 1, 'broche-feira': 1 }, ops: [...oldInventory.ops, 'quest:feira-bussola@1:estojo'] },
      run: clockRun, provenance: { kuckucksuhr: prov }, skills: { fabricacao: ['feira-relogio:einbauen-alt'] }, bonds,
    })
    expect((await loadAdventure(pilot)).run).toEqual(oldRun)
  })

  it('um save transacional parcial não perde skills e vínculos já migrados', async () => {
    await db.setNow(ADVENTURE_PATH, {
      v: 1, revision: 'primeiro', t: 100, inv: { items: { euro: 8 }, ops: [] }, runs: {},
      skills: { avaliacao: ['feira-relogio:marke'] },
      bonds: { dia: 7, ultimaData: '2026-12-04', bonds: {} },
    })
    const before = await loadAdventure(FAIR_QUEST)
    expect(before.skills).toEqual({ avaliacao: ['feira-relogio:marke'] })
    expect(before.bonds.dia).toBe(7)
  })

  it.each([
    { no: 'passo-inexistente' }, { checkpoint: 'inexistente' }, { flags: null }, { evidencias: [null] },
  ])('não reinicia uma missão da Feira corrompida da mesma versão (%j)', async patch => {
    const initial = await loadAdventure(FAIR_QUEST)
    const out = step(FAIR_QUEST, WORLD_CATALOG, initial.run, initial.inv, 'aceitar-estojo')
    if (!out.ok) throw new Error('estojo')
    await saveAdventure(FAIR_QUEST, out.inv, out.run, initial.revision, 'aceitar-estojo')
    const saved = (await db.get(ADVENTURE_PATH))!
    saved.runs[FAIR_QUEST.id] = { ...saved.runs[FAIR_QUEST.id], ...patch }
    await db.setNow(ADVENTURE_PATH, saved)
    await expect(loadAdventure(FAIR_QUEST)).rejects.toThrow(/diário salvo/)
    expect(await db.get(ADVENTURE_PATH)).toEqual(saved)
  })

  it('um documento transacional JSON null não é uma aventura nova', async () => {
    await db.setNow(ADVENTURE_PATH, null)
    await expect(loadAdventure(FAIR_QUEST)).rejects.toThrow(/diário salvo/)
    expect(localStorage.getItem('id:local/' + ADVENTURE_PATH)).toBe('null')
  })

  it('um inventário legado corrompido não é migrado por cima dos dados', async () => {
    await db.setNow(INV_PATH, { items: { euro: '4' }, ops: ['legado'] })
    await expect(loadAdventure(FAIR_QUEST)).rejects.toThrow(/diário salvo/)
    expect(await db.get(ADVENTURE_PATH)).toBeNull()
    expect(await db.get(INV_PATH)).toEqual({ items: { euro: '4' }, ops: ['legado'] })
  })

  it('não aceita saldo inválido nem chave op danificada no documento transacional', async () => {
    const initial = await loadAdventure(FAIR_QUEST)
    const out = step(FAIR_QUEST, WORLD_CATALOG, initial.run, initial.inv, 'aceitar-estojo')
    if (!out.ok) throw new Error('estojo')
    await saveAdventure(FAIR_QUEST, out.inv, out.run, initial.revision, 'aceitar-estojo')
    const saved = (await db.get(ADVENTURE_PATH))!
    saved.inv.ops = [3]
    saved.inv.items.euro = '8'
    await db.setNow(ADVENTURE_PATH, saved)
    await expect(loadAdventure(FAIR_QUEST)).rejects.toThrow(/diário salvo/)
    expect(await db.get(ADVENTURE_PATH)).toEqual(saved)
  })

  it('converte proveniência antiga (at/place/region/quest) mesmo quando skills e bonds já existem no save v1', async () => {
    await db.setNow(ADVENTURE_PATH, {
      v: 1, revision: 'old-prov-full', t: 1764864000000,
      inv: { items: { euro: 4, plakette: 1 }, ops: ['quest:feira-relogio@1:plakette'] },
      runs: {},
      skills: { avaliacao: ['feira-relogio:marke'] },
      bonds: { dia: 3, ultimaData: '2026-12-04', bonds: {} },
      provenance: {
        plakette: { at: new Date('2026-12-01T12:00:00Z').valueOf(), place: 'Antiquariat Brandt', region: 'de-altstadt', quest: 'feira-relogio', npc: 'herr-brandt' },
      },
    })
    const loaded = await loadAdventure(FAIR_QUEST)
    expect(loaded.provenance.plakette).toEqual({
      quando: '2026-12-01', lugar: 'Antiquariat Brandt', regiao: 'de-altstadt',
      quest: 'feira-relogio', titulo: 'feira-relogio', com: 'herr-brandt',
    })
    expect(loaded.skills).toEqual({ avaliacao: ['feira-relogio:marke'] })
    expect(loaded.bonds.dia).toBe(3)
  })

  it.each([
    { bonds: {} },
    { bonds: { dia: -1, ultimaData: null, bonds: {} } },
    { skills: 'corrompido' },
    { skills: { avaliacao: [123] } },
    { provenance: [] },
    { provenance: { plakette: null } },
    { provenance: { plakette: { lugar: 'sem-data' } } },
  ])('recusa save transacional com skills, bonds ou proveniência corrompidos (%j) sem sobrescrever', async patch => {
    const base = {
      v: 1, revision: 'corrupt-full', t: 1764864000000,
      inv: { items: { euro: 4 }, ops: [] }, runs: {},
      skills: {}, bonds: { dia: 1, ultimaData: '2026-12-04', bonds: {} }, provenance: {},
      ...patch,
    }
    await db.setNow(ADVENTURE_PATH, base)
    await expect(loadAdventure(FAIR_QUEST)).rejects.toThrow(/diário salvo/)
    expect(await db.get(ADVENTURE_PATH)).toEqual(base)
  })

  it('preserva a estante e os treinos do relógio ao migrar e grava os próximos com a bolsa', async () => {
    const oldOrigin = { quando: '2026-12-01', lugar: 'oficina', regiao: 'de-altstadt', quest: 'relogio', titulo: 'O relógio cuco' }
    await db.setNow('rpg/prov', { tasse: oldOrigin })
    await db.setNow('rpg/skills', { barganha: ['relogio:preco'] })
    let state = await loadAdventure(FAIR_QUEST)
    for (const action of ['aceitar-estojo', 'trocar-broche']) {
      const result = step(FAIR_QUEST, WORLD_CATALOG, state.run, state.inv, action)
      if (!result.ok) throw new Error(action)
      state = await saveAdventure(FAIR_QUEST, result.inv, result.run, state.revision, action)
    }
    expect(state.provenance.tasse).toEqual(oldOrigin)
    expect(state.skills.barganha).toEqual(['relogio:preco', FAIR_QUEST.id + ':trocar-broche'])
    expect((await loadAdventure(pilot)).skills).toEqual(state.skills)
  })

  it('uma resposta perdida após o banco gravar permite recarregar sem pagar novamente', async () => {
    const began = await loadAdventure(pilot)
    const set = localStorage.setItem.bind(localStorage)
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce((key, value) => {
      set(key, value)
      throw new Error('conexão interrompida')
    })
    await expect(takeOrder(pilot, began)).rejects.toThrow('conexão interrompida')
    await expect(takeOrder(pilot, began)).rejects.toBeInstanceOf(AdventureConflict)
    const current = await loadAdventure(pilot)
    expect(current.run.no).toBe('pedido')
    expect(current.inv.ops).toHaveLength(1)
  })

  it('recupera o marco de Luna se a janela fechou depois de salvar o fim do capítulo', async () => {
    const chapter = LUNA_BOND.capitulos[0]
    const def = lunaQuest(chapter.quest)!
    const began = await loadAdventure(def)
    await saveAdventure(def, began.inv, { ...began.run, no: def.fins[0], terminada: true }, began.revision)
    const world = await loadBonds()
    expect(world.bonds[LUNA_BOND.id].capitulos[chapter.id]).toBe('feito')
    expect(world.bonds[LUNA_BOND.id].memoria).toHaveLength(1)
    expect((await loadBonds()).bonds).toEqual(world.bonds)
  })

  it('o dia contado em um aparelho novo ou atrasado não sobrescreve a última decisão do jogador', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(100)
    const srv = memStore()
    const sync = new SyncEngine({
      get: n => db.get(n), list: n => db.list(n), rawSet: db.rawSet, rawDel: db.rawDel, idle: db.idle,
      send: body => runSync(srv, body), device: 'web-2', maxBytes: 65536, langs: [],
    })
    await touchBonds('2026-12-03')
    expect(await db.get(ADVENTURE_PATH)).toBeNull()
    const first = await takeOrder(pilot, await loadAdventure(pilot))
    const older = await db.get(ADVENTURE_PATH)
    now.mockReturnValue(200)
    const paid = step(pilot, WORLD_CATALOG, first.run, first.inv, 'banca')
    if (!paid.ok) throw new Error('banca')
    await saveAdventure(pilot, paid.inv, paid.run, first.revision, 'banca')
    const latest = await db.get(ADVENTURE_PATH)
    await runSync(srv, { device: 'web-1', since: 0, push: [{ path: ADVENTURE_PATH, data: latest, t: 200 }], maxBytes: 65536 })
    await db.rawSet(ADVENTURE_PATH, older)
    now.mockReturnValue(300)
    db.setWriteHook(n => sync.mark(n, Date.now()))
    vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('offline') })
    await expect(touchBonds('2026-12-04')).rejects.toThrow('offline')
    expect((await loadAdventure(pilot)).inv).toEqual(first.inv)
    await touchBonds('2026-12-04')
    await sync.round()
    expect((await loadAdventure(pilot)).inv).toEqual(paid.inv)
    expect(srv.docs.get(ADVENTURE_PATH)?.data).toEqual(latest)
  })

  it('envia o save completo na primeira sincronização mesmo se jogou antes de ligar o W19', async () => {
    const after = await takeOrder(pilot, await loadAdventure(pilot))
    const server = memStore()
    const sync = new SyncEngine({
      get: n => db.get(n), list: n => db.list(n), rawSet: db.rawSet, rawDel: db.rawDel, idle: db.idle,
      send: body => runSync(server, body), device: 'web-1', maxBytes: 65536, langs: [],
    })
    await sync.round()
    expect(server.docs.get(ADVENTURE_PATH)?.data).toMatchObject({ revision: after.revision, inv: after.inv, runs: { [pilot.id]: after.run } })
  })
})
