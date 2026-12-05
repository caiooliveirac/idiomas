// Teste de componente/integração do caminho do usuário (issue #389 / item 7):
// 1. Esperar até a noite muda quem está na Münsterplatz (renderização real de RelogioJogo e Moradores).
// 2. Dizer o nome + dar um item do rpg/inv → desmontar/recarregar o estado do save → a saudação usa
//    o nome, a ficha lista o item e um conhecido comenta o presente.
// 3. Morador inacessível informa onde está e quando volta (DC-20), sem botão Conversar.
// 4. Idiomas sem elenco renderizam a aba Cidade normalmente, sem erro.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it } from 'vitest'
import * as db from '../../../lib/store'
import { applyOp, count, emptyInventory } from '../../../lib/rpg/items'
import { INV_PATH, cleanInventory } from '../../../lib/rpg/save'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'
import {
  MORADORES_DE,
  darItemAoMorador,
  defaultClock,
  dizerNome,
  elencoDoIdioma,
  emptyMemoryStore,
  gameNow,
  loadClock,
  loadMemory,
  moradorPorId,
  presencaDe,
  saveClock,
  saveMemory,
  waitUntilPeriod,
} from '../../../lib/rpg/vidaMoradores'
import { City } from './City'
import { MoradorEncontro, MoradorFicha, Moradores, RelogioJogo } from './Moradores'

function installStorage() {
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

const noop = () => {}

describe('Aventura · Cidade e Moradores (caminho completo do usuário)', () => {
  beforeEach(() => { installStorage() })

  it('esperar até a noite muda quem está na Münsterplatz e atualiza o relógio salvo', async () => {
    const baseReal = new Date(2026, 11, 5, 7, 30) // sábado 07h30

    // Manhã (09h00)
    const clockManha = waitUntilPeriod(defaultClock(), 'manha', baseReal)
    await saveClock('de', clockManha)
    await db.idle()

    const reloadedManha = await loadClock('de')
    const agoraManha = gameNow(reloadedManha, baseReal)
    const htmlRelogioManha = renderToStaticMarkup(createElement(RelogioJogo, {
      agora: agoraManha,
      clock: reloadedManha,
      onEsperarHora: noop,
      onEsperarPeriodo: noop,
      onVoltarReal: noop,
    }))
    expect(htmlRelogioManha).toContain('09h00')
    expect(htmlRelogioManha).toContain('manhã')

    const htmlListaManha = renderToStaticMarkup(createElement(Moradores, {
      lang: 'de',
      agora: agoraManha,
      elenco: elencoDoIdioma('de'),
      memory: emptyMemoryStore(),
      inv: emptyInventory(),
      onMemory: noop,
    }))
    // Grupo da Münsterplatz começa aberto e lista os moradores da manhã
    const pracaManhaMatch = htmlListaManha.match(/Münsterplatz \(Praça da Catedral\)[\s\S]*?<\/details>/)
    expect(pracaManhaMatch).toBeTruthy()
    const pracaManha = pracaManhaMatch![0]
    expect(pracaManha).toContain('Frau Yilmaz')
    expect(pracaManha).toContain('Herr Meier')
    expect(pracaManha).not.toContain('Herr Ruf')
    expect(pracaManha).not.toContain('Dr. Henrik Fischer')

    // Esperar até a noite (20h00), persistir e recarregar
    const clockNoite = waitUntilPeriod(reloadedManha, 'noite', baseReal)
    await saveClock('de', clockNoite)
    await db.idle()

    const reloadedNoite = await loadClock('de')
    const agoraNoite = gameNow(reloadedNoite, baseReal)
    const htmlRelogioNoite = renderToStaticMarkup(createElement(RelogioJogo, {
      agora: agoraNoite,
      clock: reloadedNoite,
      onEsperarHora: noop,
      onEsperarPeriodo: noop,
      onVoltarReal: noop,
    }))
    expect(htmlRelogioNoite).toContain('20h00')
    expect(htmlRelogioNoite).toContain('noite')

    const htmlListaNoite = renderToStaticMarkup(createElement(Moradores, {
      lang: 'de',
      agora: agoraNoite,
      elenco: elencoDoIdioma('de'),
      memory: emptyMemoryStore(),
      inv: emptyInventory(),
      onMemory: noop,
    }))
    const pracaNoiteMatch = htmlListaNoite.match(/Münsterplatz \(Praça da Catedral\)[\s\S]*?<\/details>/)
    expect(pracaNoiteMatch).toBeTruthy()
    const pracaNoite = pracaNoiteMatch![0]
    expect(pracaNoite).toContain('Herr Ruf')
    expect(pracaNoite).toContain('Dr. Henrik Fischer')
    expect(pracaNoite).toContain('Amira Hassan')
    expect(pracaNoite).not.toContain('Frau Yilmaz')

    // Ficha de morador inacessível à noite (Frau Yilmaz em casa): diz onde está e quando volta (DC-20)
    const yilmaz = moradorPorId('de', 'frau-yilmaz')!
    const htmlFichaAusente = renderToStaticMarkup(createElement(MoradorFicha, {
      npc: yilmaz,
      presenca: presencaDe(yilmaz, agoraNoite),
      agora: agoraNoite,
      elenco: MORADORES_DE,
      memory: emptyMemoryStore(),
      onBack: noop,
      onOpenNpc: noop,
      onTalk: noop,
    }))
    expect(htmlFichaAusente).toContain('Em casa')
    expect(htmlFichaAusente).toContain('Volta a ficar acessível')
    expect(htmlFichaAusente).not.toContain('>Conversar<')
  })

  it('dizer o nome + dar um item do rpg/inv → desmontar/recarregar o save → saudação usa o nome, ficha lista o item e conhecido comenta', async () => {
    const agoraManha = new Date(2026, 11, 5, 9, 30)
    const yilmaz = moradorPorId('de', 'frau-yilmaz')!
    const meier = moradorPorId('de', 'herr-meier')!

    // Inventário inicial em rpg/inv com item presenteável + euro + item protegido
    const seeded = applyOp(emptyInventory(), { id: 'init-inv', kind: 'obter', add: { erdbeeren: 2, euro: 30, 'karte-nord': 1 } }, WORLD_CATALOG)
    expect(seeded.ok).toBe(true)
    if (!seeded.ok) return
    await db.put(INV_PATH, seeded.inv, 0)
    await db.idle()

    // Antes de conversar: saudação pergunta o nome e apenas morangos aparece para presentear
    const htmlAntes = renderToStaticMarkup(createElement(MoradorEncontro, {
      npc: yilmaz,
      presenca: presencaDe(yilmaz, agoraManha),
      agora: agoraManha,
      elenco: MORADORES_DE,
      memory: emptyMemoryStore(),
      inv: seeded.inv,
      tappable: false,
      onMemory: noop,
      onInv: noop,
      onBack: noop,
      onOpenNpc: noop,
    }))
    expect(htmlAntes).toContain('Wie heißen Sie?')
    expect(htmlAntes).toContain('Dar morangos (Erdbeeren)')
    expect(htmlAntes).not.toContain('Dar euro')
    expect(htmlAntes).not.toContain('pedaço norte do mapa')

    // Jogador diz o nome e dá morangos -> salva memória e inventário rpg/inv
    const rNome = dizerNome(emptyMemoryStore(), yilmaz, 'Helena', agoraManha)
    expect(rNome.ok).toBe(true)
    if (!rNome.ok) return
    const rItem = darItemAoMorador(rNome.store, seeded.inv, WORLD_CATALOG, yilmaz, 'erdbeeren', MORADORES_DE, agoraManha)
    expect(rItem.ok).toBe(true)
    if (!rItem.ok) return

    await saveMemory('de', rItem.store)
    await db.put(INV_PATH, rItem.inv, 0)
    await db.idle()

    // Simula desmontar e recarregar a página relendo tudo do armazenamento persistido
    const memRecarregada = await loadMemory('de')
    const invRecarregado = cleanInventory(await db.get(INV_PATH))
    expect(count(invRecarregado, 'erdbeeren')).toBe(1)

    // Saudação após recarregar usa o nome ("Helena") e comenta o item ("Erdbeeren")
    const htmlDepois = renderToStaticMarkup(createElement(MoradorEncontro, {
      npc: yilmaz,
      presenca: presencaDe(yilmaz, agoraManha),
      agora: agoraManha,
      elenco: MORADORES_DE,
      memory: memRecarregada,
      inv: invRecarregado,
      tappable: false,
      onMemory: noop,
      onInv: noop,
      onBack: noop,
      onOpenNpc: noop,
    }))
    expect(htmlDepois).toContain('Helena')
    expect(htmlDepois).toContain('Erdbeeren')
    expect(htmlDepois).not.toContain('Wie heißen Sie?')

    // Ficha após recarregar lista o nome e o item em "O que ele(a) lembra de você", além de relações e agenda
    const htmlFicha = renderToStaticMarkup(createElement(MoradorFicha, {
      npc: yilmaz,
      presenca: presencaDe(yilmaz, agoraManha),
      agora: agoraManha,
      elenco: MORADORES_DE,
      memory: memRecarregada,
      onBack: noop,
      onOpenNpc: noop,
      onTalk: noop,
    }))
    expect(htmlFicha).toContain('O que ele(a) lembra de você')
    expect(htmlFicha).toContain('Helena')
    expect(htmlFicha).toContain('morangos (Erdbeeren)')
    expect(htmlFicha).toContain('Objetivos')
    expect(htmlFicha).toContain('Relações')
    expect(htmlFicha).toContain('Herr Meier')
    expect(htmlFicha).toContain('Manhã')
    expect(htmlFicha).toContain('Noite')

    // Conhecido (Herr Meier) comenta o presente dado à Frau Yilmaz
    const htmlConhecido = renderToStaticMarkup(createElement(MoradorEncontro, {
      npc: meier,
      presenca: presencaDe(meier, agoraManha),
      agora: agoraManha,
      elenco: MORADORES_DE,
      memory: memRecarregada,
      inv: invRecarregado,
      tappable: false,
      onMemory: noop,
      onInv: noop,
      onBack: noop,
      onOpenNpc: noop,
    }))
    expect(htmlConhecido).toContain('Comentário sobre')
    expect(htmlConhecido).toContain('Frau Yilmaz')
    expect(htmlConhecido).toContain('Erdbeeren')
  })

  it('bloqueia interações em idiomas com elenco enquanto relógio e memória ainda estão carregando', () => {
    const html = renderToStaticMarkup(createElement(City, { lang: 'de', onPlay: noop }))
    expect(html).toContain('Abrindo a cidade…')
    expect(html).not.toContain('Esperar 1 hora')
    expect(html).not.toContain('Onde está cada um agora')
    expect(html).not.toContain('Frau Yilmaz')
    expect(html).not.toContain('Conversar')
  })

  it('idiomas sem elenco renderizam a aba Cidade normalmente, sem erro', () => {
    for (const lang of ['ja', 'ar', 'es', 'fr']) {
      const html = renderToStaticMarkup(createElement(City, { lang, onPlay: noop }))
      expect(html).not.toContain('Abrindo a cidade…')
      expect(html).toContain('Onde está cada um agora')
      expect(html).not.toContain('Esperar 1 hora')
    }
  })
})
