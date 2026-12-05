import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as db from '../../store'
import { cleanInventory, INV_PATH } from '../save'
import { count } from '../items'
import { activeEvents, iso, worldNow } from '../calendar'
import { semana, mural } from '../acontecimentos'
import { paradeiro } from '../routines'
import { WORLD_CATALOG } from '../stories'
import { agendaDoDia, encontroDe, aplicarPresente, prepararPresente, presencaDe } from './interacoes'
import {
  MAX_AVANCO_MIN, avancar, agoraDoJogo, cleanMemoriaMundo, elenco, esperarAte, loadEstadoNpc, loadMemoria, loadRelogio,
  memoriaDe, memoriaPath, memoriaVazia, moradorPorId, ondeEstaMorador, proximaAparicao, registrarConversa,
  relogioPath, relogioInicial, saveMemoria, saveRelogio, salvarPresente, saudacao,
} from './index'
const D = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min)
const npc = moradorPorId('frau-yilmaz', 'de')!
const inv = { items: { erdbeeren: 2, euro: 8, 'karte-nord': 1 }, ops: ['seed'] }

describe('regressões da integração #413', () => {
  beforeEach(() => {
    const map = new Map<string, string>()
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
    } })
    db.S.db = null; db.S.uid = null
  })
  afterEach(async () => {
    db.flushDelayed()
    await db.idle()
    vi.restoreAllMocks()
    db.S.db = null; db.S.uid = null
  })

  it('vira domingo→segunda e ano ISO; avanço de dias respeita feriado, fim de festival e mural', () => {
    const real = D(2026, 12, 20, 23, 30) // domingo
    const segunda = agoraDoJogo(avancar(relogioInicial(), 60), real)
    expect(iso(segunda)).toBe('2026-12-21')
    expect(semana(segunda)).not.toBe(semana(real))
    expect(mural(segunda)).toEqual(mural(segunda))
    const natal = agoraDoJogo(avancar(relogioInicial(), 5 * 1440 + 12 * 60), real)
    expect(iso(natal)).toBe('2026-12-26')
    expect(activeEvents(natal)).not.toContain('weihnachtsmarkt')
    expect(worldNow(natal)).not.toContain('aberto:muenstermarkt')
    expect(ondeEstaMorador(npc, natal).lugar.id).toBe('casa')
    const virada = agoraDoJogo(esperarAte(relogioInicial(), D(2026, 12, 31, 23, 50), 'manha'), D(2026, 12, 31, 23, 50))
    expect(iso(virada)).toBe('2027-01-01')
    expect(semana(virada)).toBe('2026-W53')
    expect(worldNow(virada)).not.toContain('aberto:muenstermarkt')
    expect(presencaDe(moradorPorId('toni-wehrle')!, virada).naCidade).toBe(false)
    expect(avancar(relogioInicial(), Number.MAX_VALUE).avancoMin).toBe(MAX_AVANCO_MIN)
    expect(avancar({ avancoMin: MAX_AVANCO_MIN }, 1440).avancoMin).toBe(MAX_AVANCO_MIN)
  })

  it('bloco que cruza meia-noite pertence ao dia de início, mesmo com evento e virada de semana', () => {
    const morador = { ...npc, rotina: { npc: npc.id, folga: { lugar: 'casa', faz: 'descanso' }, blocos: [
      { dias: [6], lugar: 'muensterplatz', de: '22:00', ate: '01:00', faz: 'desmontando banca', evento: 'muenstermarkt' },
    ] } }
    const lugares = [D(2026, 12, 5, 21, 59), D(2026, 12, 5, 22), D(2026, 12, 6, 0, 59), D(2026, 12, 6, 1)]
      .map(d => paradeiro(morador.rotina, d).lugar.id)
    expect(lugares).toEqual(['casa', 'muensterplatz', 'muensterplatz', 'casa'])
    expect(agendaDoDia(morador, D(2026, 12, 6))[0]).toMatchObject({ de: '00h00', ate: '01h00', p: { trabalhando: true } })
    expect(proximaAparicao(morador, 'muensterplatz', D(2026, 12, 6, 1))).toEqual(D(2026, 12, 12, 22))
    const domingo = { ...morador.rotina, blocos: [{ dias: [0], lugar: 'cafe', de: '22:00', ate: '01:00', faz: 'conversando' }] }
    expect(paradeiro(domingo, D(2026, 12, 7, 0, 59)).lugar.id).toBe('cafe')
    expect(paradeiro(domingo, D(2026, 12, 7, 1)).lugar.id).toBe('casa')
  })

  it('próxima aparição considera o fim de um bloco prioritário sobreposto', () => {
    const sommer = moradorPorId('frau-sommer')!
    const almoço = D(2026, 12, 10, 13)
    expect(ondeEstaMorador(sommer, almoço).lugar.id).toBe('muensterplatz')
    expect(proximaAparicao(sommer, 'werkstatt', almoço)).toEqual(D(2026, 12, 10, 13, 15))
  })

  it('agenda/diálogos/favores têm contrato completo no elenco único; cada favor tem lugar real', () => {
    expect(elenco('de').length).toBeGreaterThanOrEqual(20)
    for (const m of elenco('de')) {
      const e = encontroDe(m)!
      expect(e.assuntos.length, m.id).toBeGreaterThanOrEqual(2)
      expect(m.objetivos[e.favor.objetivoIdx], m.id).toBeTruthy()
      expect(m.rotina.blocos.some(b => b.lugar === e.favor.lugar), m.id).toBe(true)
      for (const a of e.assuntos) expect([a.falaJogadorDe, a.falaJogadorPt, a.respostaDe, a.respostaPt].every(Boolean)).toBe(true)
    }
  })

  it('relógio/memória antigos migram por idioma, canônico ganha e o relógio global não contamina', async () => {
    await db.setNow('l-de/rpg/npc-clock', { offsetMin: 180 })
    await db.setNow('rpg/world-clock', { offsetMs: 99999 })
    await db.setNow('l-de/rpg/npc-memory', { porNpc: { 'frau-yilmaz': { nomeJogador: 'Ana', notas: [null, { tipo: 'favor', detalhe: 'caixas', rotuloPt: 'ajuda', quando: '2026-12-05 09:00' }] } } })
    const bonds = { bonds: { 'cidade-res-ruf': { visto: '2026-12-05', memoria: [{ dia: 1, fato: 'conversa-praca:muensterplatz:noite' }] } } }
    await db.setNow('rpg/bonds', bonds)
    const loaded = await loadEstadoNpc('de')
    expect(memoriaDe(loaded.memoria, 'cidade-res-ruf').ultimaConversa).toEqual({ dia: '2026-12-05', assunto: 'Encontro na praça' })
    expect(await db.get('rpg/bonds')).toEqual(bonds)
    expect(loaded.relogio.avancoMin).toBe(180)
    expect(memoriaDe(loaded.memoria, npc.id)).toMatchObject({ nomeJogador: 'Ana', favores: [{ id: 'caixas' }] })
    expect(await loadEstadoNpc('ja')).toEqual({ relogio: relogioInicial(), memoria: memoriaVazia() })
    await saveRelogio('de', relogioInicial())
    expect(await loadRelogio('de')).toEqual(relogioInicial())
  })

  it('não mistura du/Sie no festival nem escolhe fala de outro período sem fallback válido', () => {
    const selin = moradorPorId('cidade-res-selin')!
    expect(saudacao(selin, memoriaVazia(), D(2026, 12, 5, 9)).de).toContain('Probier mal!')
    expect(saudacao(selin, memoriaVazia(), D(2026, 12, 5, 9)).de).not.toContain('Probieren Sie')
    const m = { ...npc, falas: [{ de: 'Nur nachts', pt: 'Só à noite', momento: 'noite' as const }, { de: 'Auch tagsüber', pt: 'Também de dia' }] }
    expect(saudacao(m, memoriaVazia(), D(2026, 1, 6, 9)).de).toContain('Auch tagsüber')
  })

  it('limpa datas impossíveis, coerções de boolean, IDs de protótipo e NPCs de fora da língua', () => {
    const raw = JSON.parse('{"npcs":{"__proto__":{"nomeJogador":"bad"},"constructor":{"nomeJogador":"bad"},"frau-yilmaz":{"nomeJogador":"Ana","encontros":1e100,"presentes":[{"item":"a","dia":"2026-02-30"},{"item":"b","dia":"2026-02-28","gostou":"false"}]},"desconhecido":{"nomeJogador":"x"}}}')
    const clean = cleanMemoriaMundo(raw, 'de')
    expect(Object.keys(clean.npcs)).toEqual([npc.id])
    expect(memoriaDe(clean, 'constructor').encontros).toBe(0)
    expect(clean.npcs[npc.id].presentes).toEqual([{ item: 'b', dia: '2026-02-28', gostou: false }])
    expect(clean.npcs[npc.id].encontros).toBe(Number.MAX_SAFE_INTEGER)
    expect(elenco('constructor')).toEqual([])
    expect(cleanInventory({ items: null, ops: [] })).toEqual({ items: {}, ops: [] })
    expect(cleanInventory({ items: { a: Infinity, b: 0.1 }, ops: [] })).toEqual({ items: {}, ops: [] })
  })

  it('grava sem debounce; leitura imediata espera escrita serial e erro de DB não vira memória vazia', async () => {
    const m = registrarConversa(memoriaVazia(), npc.id, 'frutas', D(2026, 12, 5))
    const save = saveMemoria('de', m)
    expect(await loadMemoria('de')).toEqual(m)
    await save
    const spy = vi.spyOn(db, 'get').mockRejectedValueOnce(new Error('sem rede'))
    await expect(loadMemoria('de')).rejects.toThrow('sem rede')
    spy.mockRestore()
    expect(await loadMemoria('de')).toEqual(m)
  })

  it('presente remove uma unidade, flush do débito anterior, duplo toque com snapshot velho rejeitado', async () => {
    const m = memoriaVazia()
    void db.put(INV_PATH, inv, 9999)
    const gift = await salvarPresente('de', m, inv, npc, 'erdbeeren', D(2026, 12, 5, 9))
    expect(count(gift.inv, 'erdbeeren')).toBe(1)
    await expect(salvarPresente('de', m, inv, npc, 'erdbeeren', D(2026, 12, 5, 9))).rejects.toThrow()
    expect(count(cleanInventory(await db.get(INV_PATH)), 'erdbeeren')).toBe(1)
    expect(memoriaDe(await loadMemoria('de'), npc.id).presentes).toHaveLength(1)
    for (const item of ['euro', 'karte-nord', 'não-existe']) {
      expect(aplicarPresente(m, inv, WORLD_CATALOG, npc, prepararPresente(inv, npc, item, D(2026, 12, 5))).ok).toBe(false)
    }
  })

  for (const corte of [2, 3]) it(`recarga após a gravação ${corte - 1} de 3 completa presente sem cobrar duas vezes`, async () => {
    await db.setNow(INV_PATH, inv)
    const realSet = db.setNow
    let writes = 0
    const spy = vi.spyOn(db, 'setNow').mockImplementation(async (path, val) => {
      if (++writes === corte) throw new Error('interrompido')
      await realSet(path, val)
    })
    await expect(salvarPresente('de', memoriaVazia(), inv, npc, 'erdbeeren', D(2026, 12, 5, 9))).rejects.toThrow('interrompido')
    spy.mockRestore()
    const recovery = await loadEstadoNpc('de')
    expect(count(recovery.inv!, 'erdbeeren')).toBe(1)
    expect(memoriaDe(recovery.memoria, npc.id).presentes).toHaveLength(1)
    expect((await db.get(memoriaPath('de')))?.entregaPendente).toBeUndefined()
    expect((await loadEstadoNpc('de')).memoria).toEqual(recovery.memoria)
    expect(count(cleanInventory(await db.get(INV_PATH)), 'erdbeeren')).toBe(1)
  })

  it('um retry tardio do inventário antigo não ressuscita o item entregue', async () => {
    vi.useFakeTimers()
    const docs = new Map<string, unknown>([[INV_PATH, inv]])
    let unavailable = true
    db.S.db = { doc(path: string) {
      const key = path.replace(/^local\//, '')
      return {
        get: async () => ({ exists: docs.has(key), data: () => structuredClone(docs.get(key)) }),
        set: async (data: unknown) => {
          if (key === INV_PATH && unavailable) { unavailable = false; throw { code: 'unavailable' } }
          docs.set(key, structuredClone(data))
        },
      }
    } }
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const old = db.put(INV_PATH, inv, 0)
      await db.idle() // falhou e iria repetir em 1,5 s, com a bolsa anterior
      const gift = await salvarPresente('de', memoriaVazia(), inv, npc, 'erdbeeren', D(2026, 12, 5, 9))
      expect(await old).toBe(true)
      expect(count(gift.inv, 'erdbeeren')).toBe(1)
      await vi.advanceTimersByTimeAsync(1600)
      await db.idle()
      expect(count(cleanInventory(await db.get(INV_PATH)), 'erdbeeren')).toBe(1)
      expect(memoriaDe(await loadMemoria('de'), npc.id).presentes).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('não debita uma intenção corrompida com sequência incompatível', async () => {
    await db.setNow(INV_PATH, inv)
    await db.setNow(memoriaPath('de'), { npcs: { [npc.id]: { nomeJogador: 'Ana' } }, entregaPendente: {
      npcId: npc.id, itemId: 'erdbeeren', opId: 'npc-gift:frau-yilmaz:erdbeeren:999999', dia: '2026-12-05',
    } })
    const recovered = await loadEstadoNpc('de')
    expect(memoriaDe(recovered.memoria, npc.id)).toMatchObject({ nomeJogador: 'Ana', presentes: [] })
    expect(count(cleanInventory(await db.get(INV_PATH)), 'erdbeeren')).toBe(2)
  })

  it('ignora journal impossível de save antigo ou corrompido sem perder o nome', async () => {
    await db.setNow(relogioPath('de'), { avancoMin: 'invalido' })
    await db.setNow(memoriaPath('de'), { npcs: { [npc.id]: { nomeJogador: 'Ana' } }, entregaPendente: { npcId: npc.id, itemId: 'euro', opId: 'npc-gift:frau-yilmaz:euro:1', dia: '2026-12-05' } })
    expect((await loadEstadoNpc('de')).relogio).toEqual(relogioInicial())
    expect(memoriaDe(await loadMemoria('de'), npc.id).nomeJogador).toBe('Ana')
  })
})
