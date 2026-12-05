import { afterEach, describe, expect, it, vi } from 'vitest'
import * as db from '../store'
import { logEvent, readEvents } from '../events'
import { emptyWorld, lembrar } from './bonds'
import { abrirEncomenda, assar, comparar, conferir, emptyForno, escolher, entregar, fatoForno, lerPedido, LEMBRANCA_FORNO, operacaoForno, type Forno } from './forno'
import { ENCOMENDAS } from './fornoCasos'
import { FORNO_PATH, gravarEfeitosForno, loadForno, registrarEvidenciaForno } from './fornoSave'
import { emptyInventory, type Inventory } from './items'
import { pilotQuest } from './pilot'
import { start } from './quest'
import { BONDS_PATH, cleanInventory, INV_PATH, PROV_PATH, saveAdventure, saveBonds, saveProvenance } from './save'
import { WORLD_CATALOG } from './stories'

const caso = ENCOMENDAS[0]
const def = pilotQuest('A0')
const preparada = comparar(conferir(assar(escolher(lerPedido(abrirEncomenda(emptyForno(), caso, 'A0'), caso), caso, 0, caso.decisoes[0].certa), caso), caso), caso, true)
const entrega = (f = preparada, inv: Inventory = emptyInventory()) => {
  const r = entregar(f, inv, WORLD_CATALOG, caso, 1)
  if (r.ok === false) throw new Error(r.motivo)
  return r
}
const fato = fatoForno(caso, 'certa')
const memoria = lembrar({ ...emptyWorld(), dia: 1 }, caso.cliente, fato)
const prov = { [LEMBRANCA_FORNO]: { quando: '2026-12-05', lugar: 'Bäckerei Hug', regiao: 'de-altstadt', quest: caso.id, titulo: caso.titulo.pt } }
const efeitos = async (r: ReturnType<typeof entrega>) => {
  const ok = await Promise.all([saveAdventure(def, r.inv, start(def)), saveBonds(memoria), saveProvenance(prov)])
  return ok.every(Boolean)
}
const confirmada = (f: Forno) => f.andamento[caso.id]?.resultado?.confirmada

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  db.S.db = null
  db.S.uid = null
})

describe('confirmação durável da entrega do forno', () => {
  it.each([INV_PATH, BONDS_PATH, PROV_PATH, FORNO_PATH])('falha local em %s deixa a entrega recuperável sem duplicar salário', async path => {
    const docs = new Map<string, string>()
    let falha = true
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => docs.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (falha && key === 'id:local/' + path) throw new Error('armazenamento indisponível')
        docs.set(key, value)
      },
    })
    const r = entrega()
    const aplicar = vi.fn(() => efeitos(r))
    const evidenciar = vi.fn(() => true)
    expect(await gravarEfeitosForno(r.f, caso, aplicar, evidenciar)).toBeNull()
    expect(evidenciar).not.toHaveBeenCalled()
    if (path === FORNO_PATH) {
      // Não houve intenção gravada: nem começa a pagar.
      expect(aplicar).not.toHaveBeenCalled()
      expect(await db.get(INV_PATH)).toBeNull()
    } else expect(confirmada(await loadForno())).toBe(false)

    // Retoma após reload: alguns documentos podem ter sido gravados, outros não.
    falha = false
    const recuperada = entrega(path === FORNO_PATH ? preparada : await loadForno(), cleanInventory(await db.get(INV_PATH)))
    const final = await gravarEfeitosForno(recuperada.f, caso, () => efeitos(recuperada), evidenciar)
    expect(confirmada(final!)).toBe(true)
    expect(await loadForno()).toEqual(final)
    expect(await db.get(INV_PATH)).toEqual(r.inv)
    expect(await db.get(BONDS_PATH)).toEqual(memoria)
    expect(await db.get(PROV_PATH)).toEqual(prov)
    expect(evidenciar).toHaveBeenCalledTimes(1)
  })

  it('fila ociosa entre uma falha unavailable e o retry não confirma a entrega', async () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const docs = new Map<string, unknown>()
    let tentativas = 0
    db.S.db = {
      doc: (key: string) => ({
        set: async (value: unknown) => {
          if (key === 'local/' + INV_PATH && ++tentativas === 1) throw { code: 'unavailable' }
          docs.set(key, value)
        },
        get: async () => ({ exists: docs.has(key), data: () => docs.get(key) }),
      }),
    }
    const r = entrega()
    const evidenciar = vi.fn(() => true)
    const p = gravarEfeitosForno(r.f, caso, () => efeitos(r), evidenciar)
    await vi.advanceTimersByTimeAsync(0)
    await db.idle()
    expect(tentativas).toBe(1)
    expect(confirmada(await loadForno())).toBe(false)
    expect(evidenciar).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1500)
    expect(confirmada((await p)!)).toBe(true)
    expect(tentativas).toBe(2)
    expect(await db.get(INV_PATH)).toEqual(r.inv)
    expect(evidenciar).toHaveBeenCalledTimes(1)
  })

  it.each([null, 'teste-forno'])('falha de quota só na fila W01 (%s) mantém a entrega pendente até gravar a evidência', async uid => {
    vi.useFakeTimers()
    db.S.uid = uid
    const docs = new Map<string, string>()
    const chaveFila = 'id:evq:' + (uid || 'local')
    let falha = false
    vi.stubGlobal('localStorage', {
      get length() { return docs.size },
      key: (i: number) => [...docs.keys()][i] ?? null,
      getItem: (key: string) => docs.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (falha && key === chaveFila) throw new Error('quota da fila excedida')
        docs.set(key, value)
      },
    })
    // A fila já pode conter outras atividades. Usa o log real, com fallback silencioso.
    const anterior = logEvent({ id: 'leitura-anterior', kind: 'read_done', result: 'done', modality: 'read', src: 'ler' }, 'de')
    expect(anterior).not.toBeNull()
    const filaAnterior = docs.get(chaveFila)
    const r = entrega()
    const publicar = vi.fn()
    const evidenciar = () => {
      const e = registrarEvidenciaForno(r.f, caso)
      if (!e) return false
      publicar(e)
      return true
    }

    falha = true
    expect(await gravarEfeitosForno(r.f, caso, () => efeitos(r), evidenciar)).toBeNull()
    expect(confirmada(await loadForno())).toBe(false)
    expect(await db.get(INV_PATH)).toEqual(r.inv)
    expect(await db.get(BONDS_PATH)).toEqual(memoria)
    expect(await db.get(PROV_PATH)).toEqual(prov)
    expect(docs.get(chaveFila)).toBe(filaAnterior)
    expect(await readEvents('de')).toEqual([anterior])
    expect(publicar).not.toHaveBeenCalled()

    // Mesmo resultado reidratado, mesma operação D-91. A fila volta a aceitar escritas.
    falha = false
    const retomada = entrega(await loadForno(), cleanInventory(await db.get(INV_PATH)))
    const final = await gravarEfeitosForno(retomada.f, caso, () => efeitos(retomada), evidenciar)
    expect(confirmada(final!)).toBe(true)
    expect(await loadForno()).toEqual(final)
    expect(await db.get(INV_PATH)).toEqual(r.inv)
    expect(await db.get(BONDS_PATH)).toEqual(memoria)
    expect(await db.get(PROV_PATH)).toEqual(prov)
    const eventos = await readEvents('de')
    const evento = eventos.find(e => e.id === operacaoForno(r.f, caso, 'evidencia'))
    expect(eventos).toHaveLength(2)
    expect(evento).toMatchObject({ lang: 'de', kind: 'roleplay_turn', meta: { tipo: 'independente', desfecho: 'certa' } })
    expect(publicar).toHaveBeenCalledExactlyOnceWith(evento)

    // Retry de confirmação final: o evento já gravado vale, mesmo se a fila estiver
    // cheia novamente. A UI recebe o evento original, não um novo timestamp.
    falha = true
    vi.setSystemTime(Date.now() + 1000)
    expect(registrarEvidenciaForno(retomada.f, caso)).toEqual(evento)
    expect(await readEvents('de')).toEqual(eventos)
  })
})
