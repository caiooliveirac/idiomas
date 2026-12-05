// Testes do núcleo de vida dos moradores (RPG-03 / #385): elenco 20+, passagem de tempo em 4 horários,
// relações, memória limitada, entrega de item do rpg/inv sem compra de afeto e persistência.
import { beforeEach, describe, expect, it } from 'vitest'
import * as db from '../../store'
import { applyOp, count, emptyInventory } from '../items'
import { WORLD_CATALOG } from '../stories'
import {
  LUGARES_VIDA,
  MEMORIA_LIMITE,
  MORADORES_DE,
  agendaDoDia,
  agruparPorLugar,
  conhecidosDe,
  conversarAssunto,
  darItemAoMorador,
  defaultClock,
  dizerNome,
  elencoDoIdioma,
  emptyMemoryStore,
  fazerFavor,
  formatGameTime,
  gameNow,
  isRealTime,
  itensPresenteaveis,
  loadClock,
  loadMemory,
  memoriaDe,
  moradorPorId,
  periodoDe,
  presencaDe,
  quemNaPraca,
  resetToRealTime,
  saudacaoDoMorador,
  saveClock,
  saveMemory,
  waitHours,
  waitUntilPeriod,
} from './index'

function mockLocalStorage() {
  const map = new Map<string, string>()
  const storage: Storage = {
    get length() { return map.size },
    clear() { map.clear() },
    getItem(k: string) { return map.has(k) ? map.get(k)! : null },
    key(i: number) { return [...map.keys()][i] ?? null },
    removeItem(k: string) { map.delete(k) },
    setItem(k: string, v: string) { map.set(k, String(v)) },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true })
  return map
}

const D = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min)

describe('elenco de moradores de Freiburg (RPG-03)', () => {
  it('tem pelo menos 20 moradores completos com profissão, personalidade, objetivos, relações e assuntos A1–A2', () => {
    const elenco = elencoDoIdioma('de')
    expect(elenco.length).toBeGreaterThanOrEqual(20)
    const ids = new Set(elenco.map(m => m.id))
    expect(ids.size).toBe(elenco.length)

    for (const m of elenco) {
      expect(m.profissao.length, m.id).toBeGreaterThan(2)
      expect(m.personalidade.length, m.id).toBeGreaterThan(10)
      expect(m.objetivos.length, m.id).toBeGreaterThanOrEqual(2)
      expect(m.objetivos.length, m.id).toBeLessThanOrEqual(3)
      expect(m.relacoes.length, m.id).toBeGreaterThanOrEqual(1)
      for (const r of m.relacoes) {
        expect(ids.has(r.para), `${m.id} -> ${r.para}`).toBe(true)
        expect(r.para).not.toBe(m.id)
      }
      expect(m.assuntos.length, m.id).toBeGreaterThanOrEqual(2)
      expect(m.favor.objetivoIdx, m.id).toBeGreaterThanOrEqual(0)
      expect(m.favor.objetivoIdx, m.id).toBeLessThan(m.objetivos.length)
      expect(LUGARES_VIDA[m.folga.lugar], m.id).toBeTruthy()
      for (const b of m.blocos) {
        expect(LUGARES_VIDA[b.lugar], `${m.id}:${b.lugar}`).toBeTruthy()
      }
    }
  })

  it('idiomas sem elenco devolvem lista vazia sem erro', () => {
    for (const lang of ['ja', 'ar', 'fr', 'es', 'tr']) {
      expect(elencoDoIdioma(lang)).toEqual([])
      expect(moradorPorId(lang, 'frau-yilmaz')).toBeUndefined()
    }
  })
})

describe('relógio do jogo e presença em 4 horários', () => {
  beforeEach(() => { mockLocalStorage() })

  it('esperar 1h, esperar até manhã/tarde/noite e voltar à hora real funcionam deterministicamente', () => {
    const base = D(2026, 12, 5, 7, 30) // sábado 07h30
    let c = defaultClock()
    expect(isRealTime(c)).toBe(true)
    expect(formatGameTime(gameNow(c, base))).toBe('07h30')

    c = waitHours(c, 1)
    expect(formatGameTime(gameNow(c, base))).toBe('08h30')
    expect(isRealTime(c)).toBe(false)

    c = waitUntilPeriod(c, 'manha', base)
    expect(formatGameTime(gameNow(c, base))).toBe('09h00')
    expect(periodoDe(gameNow(c, base))).toBe('manha')

    c = waitUntilPeriod(c, 'tarde', base)
    expect(formatGameTime(gameNow(c, base))).toBe('14h30')
    expect(periodoDe(gameNow(c, base))).toBe('tarde')

    c = waitUntilPeriod(c, 'noite', base)
    expect(formatGameTime(gameNow(c, base))).toBe('20h00')
    expect(periodoDe(gameNow(c, base))).toBe('noite')

    // esperar até a manhã estando às 20h avança para 09h do dia seguinte
    c = waitUntilPeriod(c, 'manha', base)
    const amanha = gameNow(c, base)
    expect([amanha.getDate(), amanha.getHours(), amanha.getMinutes()]).toEqual([6, 9, 0])

    c = resetToRealTime()
    expect(isRealTime(c)).toBe(true)
    expect(gameNow(c, base).getTime()).toBe(base.getTime())
  })

  it('em 4 horários (manhã, tarde, noite, madrugada) todo morador tem lugar e quem está inacessível sabe quando volta (DC-20)', () => {
    const horarios = [D(2026, 12, 5, 9, 0), D(2026, 12, 5, 14, 30), D(2026, 12, 5, 20, 0), D(2026, 12, 5, 2, 0)]
    for (const h of horarios) {
      for (const m of MORADORES_DE) {
        const p = presencaDe(m, h)
        expect(p.lugar.id, `${m.id} @ ${h.getHours()}h`).toBeTruthy()
        if (!p.acessivel) {
          expect(p.proximaAcessivel, `${m.id} @ ${h.getHours()}h sem próxima volta`).not.toBeNull()
          expect(p.proximaAcessivel!.getTime()).toBeGreaterThan(h.getTime())
        }
      }
    }
    // agenda do dia tem sempre os 3 períodos (manhã, tarde, noite)
    const ag = agendaDoDia(moradorPorId('de', 'frau-yilmaz')!, horarios[0])
    expect(ag.map(a => a.periodo)).toEqual(['manha', 'tarde', 'noite'])
    expect(ag[0].lugar.id).toBe('muensterplatz')
    expect(ag[2].lugar.id).toBe('casa')
  })

  it('em qualquer dia da semana, esperar da manhã até a noite muda quem está na Münsterplatz', () => {
    // 2026-12-06 é domingo .. 2026-12-12 é sábado (todos os 7 dias)
    for (let dia = 6; dia <= 12; dia++) {
      const manha = quemNaPraca(MORADORES_DE, D(2026, 12, dia, 9, 0)).map(p => p.morador.id)
      const noite = quemNaPraca(MORADORES_DE, D(2026, 12, dia, 20, 0)).map(p => p.morador.id)
      expect(manha.length, `dia ${dia} manhã`).toBeGreaterThanOrEqual(2)
      expect(noite.length, `dia ${dia} noite`).toBeGreaterThanOrEqual(3)
      // zero sobreposição entre praça de manhã e praça à noite
      expect(manha.filter(id => noite.includes(id))).toEqual([])
      expect(noite).toContain('cidade-res-ruf')
    }

    // agrupamento coloca Münsterplatz primeiro e Em casa por último
    const grupos = agruparPorLugar(MORADORES_DE, D(2026, 12, 5, 9, 0))
    expect(grupos[0].lugar.id).toBe('muensterplatz')
    expect(grupos[grupos.length - 1].lugar.id).toBe('casa')
    expect(grupos.reduce((s, g) => s + g.pessoas.length, 0)).toBe(MORADORES_DE.length)
  })

  it('relógio sobrevive ao save/load no armazenamento persistido', async () => {
    const base = D(2026, 12, 5, 9, 0)
    const noite = waitUntilPeriod(defaultClock(), 'noite', base)
    await saveClock('de', noite)
    await db.idle()
    const lido = await loadClock('de')
    expect(lido.offsetMin).toBe(noite.offsetMin)
    expect(formatGameTime(gameNow(lido, base))).toBe('20h00')
  })
})

describe('memória, favor, presente do rpg/inv e fofoca entre conhecidos', () => {
  beforeEach(() => { mockLocalStorage() })

  it('primeira vez pergunta o nome; dizer nome + favor + item mudam a saudação, atualizam conhecidos e sobrevivem ao recarregar', async () => {
    const agora = D(2026, 12, 5, 9, 30)
    const yilmaz = moradorPorId('de', 'frau-yilmaz')!
    const meier = moradorPorId('de', 'herr-meier')!
    let store = emptyMemoryStore()

    // 1. Primeira saudação pergunta o nome
    const s0 = saudacaoDoMorador(store, yilmaz, agora)
    expect(s0.motivo).toBe('primeira')
    expect(s0.de).toMatch(/Wie heißen Sie\?/)

    // 2. Dizer o nome
    const rn = dizerNome(store, yilmaz, 'Ana', agora)
    expect(rn.ok).toBe(true)
    if (!rn.ok) return
    store = rn.store
    expect(saudacaoDoMorador(store, yilmaz, agora).de).toContain('Ana')

    // 3. Conversar sobre assunto
    const rc = conversarAssunto(store, yilmaz, yilmaz.assuntos[0].id, agora)
    expect(rc.ok).toBe(true)
    if (!rc.ok) return
    store = rc.store
    expect(memoriaDe(store, yilmaz.id).ultimaConversa?.assuntoId).toBe(yilmaz.assuntos[0].id)

    // 4. Fazer favor -> grava memória e avisa conhecido (Herr Meier)
    const rf = fazerFavor(store, yilmaz, MORADORES_DE, agora)
    store = rf.store
    expect(rf.avisados).toContain(meier.id)
    expect(saudacaoDoMorador(store, yilmaz, agora).motivo).toBe('favor')
    expect(saudacaoDoMorador(store, meier, agora).fofoca?.de).toContain('Frau Yilmaz')

    // 5. Dar item do rpg/inv: recusa euro e item protegido; aceita morangos e remove do inventário
    const inv0 = applyOp(emptyInventory(), { id: 'seed-1', kind: 'obter', add: { euro: 20, 'karte-nord': 1, erdbeeren: 2 } }, WORLD_CATALOG)
    expect(inv0.ok).toBe(true)
    if (!inv0.ok) return

    expect(itensPresenteaveis(inv0.inv, WORLD_CATALOG).map(x => x.def.id)).toEqual(['erdbeeren'])
    expect(darItemAoMorador(store, inv0.inv, WORLD_CATALOG, yilmaz, 'euro', MORADORES_DE, agora).ok).toBe(false)
    expect(darItemAoMorador(store, inv0.inv, WORLD_CATALOG, yilmaz, 'karte-nord', MORADORES_DE, agora).ok).toBe(false)

    const rg = darItemAoMorador(store, inv0.inv, WORLD_CATALOG, yilmaz, 'erdbeeren', MORADORES_DE, agora)
    expect(rg.ok).toBe(true)
    if (!rg.ok) return
    store = rg.store
    expect(count(rg.inv, 'erdbeeren')).toBe(1)

    // Conhecido (Herr Meier) passa a comentar o presente dado à Frau Yilmaz
    const fofocaMeier = saudacaoDoMorador(store, meier, agora).fofoca
    expect(fofocaMeier?.sobreNpcId).toBe(yilmaz.id)
    expect(fofocaMeier?.de).toContain('Erdbeeren')
    expect(conhecidosDe(yilmaz, MORADORES_DE).some(c => c.id === meier.id)).toBe(true)

    // 6. Persiste e recarrega do save
    await saveMemory('de', store)
    await db.idle()
    const reloaded = await loadMemory('de')

    const sFinal = saudacaoDoMorador(reloaded, yilmaz, agora)
    expect(sFinal.motivo).toBe('presente')
    expect(sFinal.de).toContain('Ana')
    expect(sFinal.de).toContain('Erdbeeren')
    expect(memoriaDe(reloaded, yilmaz.id).itensRecebidos[0].itemId).toBe('erdbeeren')
    expect(memoriaDe(reloaded, yilmaz.id).notas.length).toBeLessThanOrEqual(MEMORIA_LIMITE)
  })

  it('loadClock e loadMemory esperam gravações pendentes e propagam falha de leitura do banco remoto', async () => {
    const prevDb = db.S.db
    const prevUid = db.S.uid
    const prevMode = db.S.mode
    const docs = new Map<string, unknown>()
    let failGets = false

    db.S.db = {
      doc(path: string) {
        return {
          async get() {
            if (failGets) throw new Error('unavailable')
            return docs.has(path) ? { exists: true, data: () => structuredClone(docs.get(path)) } : { exists: false, data: () => null }
          },
          async set(val: unknown) {
            await new Promise(r => setTimeout(r, 25))
            docs.set(path, structuredClone(val))
          },
          async delete() { docs.delete(path) },
        }
      },
    }
    db.S.uid = 'u-test'
    db.S.mode = 'db'

    try {
      const yilmaz = moradorPorId('de', 'frau-yilmaz')!
      const rn = dizerNome(emptyMemoryStore(), yilmaz, 'Clara', D(2026, 12, 5, 9, 30))
      expect(rn.ok).toBe(true)
      if (!rn.ok) return

      // dispara gravações assíncronas lentas e lê imediatamente sem await db.idle() manual
      void saveClock('de', { offsetMin: 180 })
      void saveMemory('de', rn.store)

      const [c, m] = await Promise.all([loadClock('de'), loadMemory('de')])
      expect(c.offsetMin).toBe(180)
      expect(memoriaDe(m, yilmaz.id).nomeJogador).toBe('Clara')

      // se a leitura do banco remoto falhar, não devolve estado vazio silenciosamente
      failGets = true
      await expect(loadClock('de')).rejects.toThrow('unavailable')
      await expect(loadMemory('de')).rejects.toThrow('unavailable')
    } finally {
      await db.idle()
      db.S.db = prevDb
      db.S.uid = prevUid
      db.S.mode = prevMode
    }
  })
})
