// Relógio do jogo e memória de conversa com moradores no Mundo conectado (#390 / missão #385).
// Persiste no mesmo store (src/lib/store.ts) e nos vínculos/memória do RPG (rpg/bonds),
// com ponto de encaixe limpo (setTownsfolkBridge) para conectar a API de t1 (src/lib/rpg/npc/) sem conflito.
import * as db from '../store'
import { activeEvents, iso, momento, type Momento } from '../rpg/calendar'
import { emptyWorld, encontrar, lembrar, lembranca, type BondWorld } from '../rpg/bonds'
import { RESIDENTES } from '../rpg/residentes'
import { loadBonds, saveBonds } from '../rpg/save'
import { MEMORIA_MUNDO } from '../rpg/stories'
import type { PresentTownsfolk } from './presence'

export const WORLD_CLOCK_PATH = 'rpg/world-clock'
export const WORLD_CLOCK_EVENT = 'idiomas:world-clock'

export type FaixaHorario = 'manha' | 'tarde' | 'noite'

export const FAIXAS_HORARIO: Readonly<Record<FaixaHorario, { label: string; hora: number; minuto: number }>> = {
  manha: { label: 'Manhã', hora: 9, minuto: 0 },
  tarde: { label: 'Tarde', hora: 15, minuto: 0 },
  noite: { label: 'Noite', hora: 20, minuto: 30 },
}

export interface WorldClockState {
  /** Deslocamento em milissegundos sobre o relógio do aparelho. */
  offsetMs: number
  /** Data fixa opcional (ex.: ensaios/capturas determinísticas). */
  fixedIso?: string | null
}

export interface TownsfolkGreeting {
  de: string
  pt: string
  /** Nota curta em português quando o morador reconhece conversa ou feito anterior. */
  memoriaPt?: string
  jaConversou: boolean
}

export interface TownsfolkBridge {
  now(clock: WorldClockState, realNow?: Date): Date
  greet(person: PresentTownsfolk, date: Date, bonds: BondWorld): TownsfolkGreeting
  record(bonds: BondWorld, person: PresentTownsfolk, date: Date): BondWorld
}

let customBridge: TownsfolkBridge | null = null

/** Ponto de integração para ligar o relógio, a saudação e a memória de t1 (src/lib/rpg/npc/). */
export function setTownsfolkBridge(bridge: TownsfolkBridge | null) {
  customBridge = bridge
}

export function cleanWorldClock(raw: unknown): WorldClockState {
  const v = raw as Partial<WorldClockState> | null
  if (!v || typeof v !== 'object') return { offsetMs: 0, fixedIso: null }
  const offsetMs = typeof v.offsetMs === 'number' && Number.isFinite(v.offsetMs) ? v.offsetMs : 0
  const fixedIso = typeof v.fixedIso === 'string' && !Number.isNaN(Date.parse(v.fixedIso)) ? v.fixedIso : null
  return { offsetMs, fixedIso }
}

export function agoraDoJogo(clock: WorldClockState, realNow = new Date()): Date {
  if (customBridge) return customBridge.now(clock, realNow)
  if (clock.fixedIso) return new Date(clock.fixedIso)
  return new Date(realNow.getTime() + clock.offsetMs)
}

/** Ajusta o relógio do jogo para manhã (09:00), tarde (15:00) ou noite (20:30) no mesmo dia do jogo. */
export function esperarParaFaixa(clock: WorldClockState, faixa: FaixaHorario, realNow = new Date()): WorldClockState {
  const cur = agoraDoJogo(clock, realNow)
  const { hora, minuto } = FAIXAS_HORARIO[faixa]
  const next = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate(), hora, minuto, 0, 0)
  if (clock.fixedIso) return { offsetMs: 0, fixedIso: next.toISOString() }
  return { offsetMs: next.getTime() - realNow.getTime(), fixedIso: null }
}

/** Avança o relógio do jogo um número de horas (útil para passar o tempo). */
export function avancarHoras(clock: WorldClockState, horas: number, realNow = new Date()): WorldClockState {
  const delta = Math.round(horas * 3_600_000)
  if (clock.fixedIso) return { offsetMs: 0, fixedIso: new Date(Date.parse(clock.fixedIso) + delta).toISOString() }
  return { offsetMs: clock.offsetMs + delta, fixedIso: null }
}

export function formatarHoraJogo(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`
}

export function faixaDaHora(d: Date): FaixaHorario {
  const h = d.getHours()
  return h >= 6 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite'
}

export function faseDoDia(d: Date): 'manha' | 'tarde' | 'entardecer' | 'noite' {
  const h = d.getHours() + d.getMinutes() / 60
  if (h >= 6 && h < 12) return 'manha'
  if (h >= 12 && h < 17) return 'tarde'
  if (h >= 17 && h < 19.5) return 'entardecer'
  return 'noite'
}

export function rotuloFasePt(d: Date): string {
  switch (faseDoDia(d)) {
    case 'manha': return 'Manhã'
    case 'tarde': return 'Tarde'
    case 'entardecer': return 'Entardecer'
    case 'noite': return 'Noite'
  }
}

export async function loadWorldClock(): Promise<WorldClockState> {
  return cleanWorldClock(await db.get(WORLD_CLOCK_PATH).catch(() => null))
}

export function saveWorldClock(clock: WorldClockState) {
  db.put(WORLD_CLOCK_PATH, clock, 150)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WORLD_CLOCK_EVENT, { detail: clock }))
  }
}

export async function loadTownsfolkMemory(): Promise<BondWorld> {
  return loadBonds().catch(() => emptyWorld())
}

// Falas de saudação em alemão + resumo em português por morador (1ª conversa e retorno com memória).
const FALAS_BASE: Readonly<Record<string, { primeira: { de: string; pt: string }; retorno: { de: string; pt: string } }>> = {
  'herr-meier': {
    primeira: { de: 'Guten Morgen! Frische Äpfel vom Kaiserstuhl — oder suchen Sie Frau Yilmaz?', pt: 'Bom dia! Maçãs frescas do Kaiserstuhl — ou você está procurando a Frau Yilmaz?' },
    retorno: { de: 'Ah, Sie sind es wieder! Am Donnerstag treffen wir uns abends in der Weinstube.', pt: 'Ah, é você de novo! Na quinta à noite a gente se encontra na Weinstube.' },
  },
  'herr-brandt': {
    primeira: { de: 'Guten Tag. Auf dem Platz findet man manchmal die schönsten alten Stücke.', pt: 'Boa tarde. Na praça às vezes se encontram as peças antigas mais bonitas.' },
    retorno: { de: 'Schön, Sie wiederzusehen! Wenn Sie etwas Altes entdecken, zeigen Sie es mir.', pt: 'Que bom rever você! Se descobrir algo antigo, me mostre.' },
  },
  'frau-sommer': {
    primeira: { de: 'Kurze Pause auf dem Platz! In der Werkstatt warten noch drei Uhren.', pt: 'Pausa rápida na praça! Na oficina ainda esperam três relógios.' },
    retorno: { de: 'Hallo wieder! Die Zeit vergeht schnell heute, finden Sie nicht?', pt: 'Olá de novo! O tempo voa hoje, não acha?' },
  },
  'dr-lenz': {
    primeira: { de: 'Guten Tag. Im Stadtarchiv liegen Briefe aus mehr als fünfhundert Jahren.', pt: 'Bom dia. No arquivo da cidade há cartas de mais de quinhentos anos.' },
    retorno: { de: 'Willkommen zurück! Haben Sie noch Fragen zur Freiburger Geschichte?', pt: 'Bem-vindo de volta! Ainda tem perguntas sobre a história de Freiburg?' },
  },
  'nico-brugger': {
    primeira: { de: 'Hey! Nach den Lieferungen tut ein Kaffee hier richtig gut.', pt: 'Oi! Depois das entregas, um café aqui cai muito bem.' },
    retorno: { de: 'Na, wieder unterwegs? Wenn du mal ein Rad brauchst, sag Bescheid.', pt: 'E aí, passeando de novo? Se precisar de bicicleta, avisa.' },
  },
  'jonas-hoffmann': {
    primeira: { de: 'Frische Brezeln! Noch warm aus dem Ofen — möchten Sie eine probieren?', pt: 'Brezels frescos! Ainda quentes do forno — quer provar um?' },
    retorno: { de: 'Hallo Nachbar! Mia hat heute schon nach Ihnen gefragt.', pt: 'Olá, vizinho! A Mia hoje já perguntou por você.' },
  },
  'mia-hoffmann': {
    primeira: { de: 'Schau mal! Mein Papierboot schwimmt fast bis zur Ecke!', pt: 'Olha só! Meu barquinho de papel está navegando quase até a esquina!' },
    retorno: { de: 'Du bist wieder da! Wollen wir noch ein Boot falten?', pt: 'Você voltou! Vamos dobrar mais um barquinho?' },
  },
  'frau-hug': {
    primeira: { de: 'Guten Morgen! Bauernbrot oder Holzofenbrot? Heute ist die Kruste perfekt.', pt: 'Bom dia! Pão colonial ou pão de forno a lenha? Hoje a casca está perfeita.' },
    retorno: { de: 'Da sind Sie ja wieder! Ich lege Ihnen gern einen halben Laib zurück.', pt: 'Olha você de novo! Posso separar meio pão para você.' },
  },
  'herr-gruber': {
    primeira: { de: 'Morgen! Wer früh auf den Münstermarkt kommt, bekommt das beste Brot.', pt: 'Bom dia! Quem chega cedo ao Münstermarkt pega o melhor pão.' },
    retorno: { de: 'Guten Tag, mein Freund! Wir treffen uns ja schon fast jeden Tag hier.', pt: 'Bom dia, meu amigo! A gente já se encontra quase todo dia por aqui.' },
  },
  'herr-albiez': {
    primeira: { de: 'Grüß Gott! Alle Stände stehen ordentlich — heute wird ein guter Markttag.', pt: 'Olá! Todas as bancas estão em ordem — hoje será um bom dia de feira.' },
    retorno: { de: 'Ah, Sie kennen den Markt ja inzwischen fast so gut wie ich!', pt: 'Ah, você já conhece a feira quase tão bem quanto eu!' },
  },
  'jonas-kern': {
    primeira: { de: 'Hallo! Mein Sauerteig ruht vierundzwanzig Stunden — probieren Sie ein Stück!', pt: 'Olá! Meu fermento natural descansa 24 horas — prove um pedaço!' },
    retorno: { de: 'Schön, Sie wieder am Stand zu sehen! Heute habe ich Walnussbrot dabei.', pt: 'Bom ver você na banca de novo! Hoje trouxe pão de nozes.' },
  },
  'loot-frau-pfaff': {
    primeira: { de: 'Guten Morgen! Ein Stück Käsekuchen für den Spaziergang?', pt: 'Bom dia! Um pedaço de torta de queijo para o passeio?' },
    retorno: { de: 'Willkommen zurück! Der Duft zieht Sie wohl wieder her.', pt: 'Bem-vindo de volta! O cheiro te trouxe de volta para cá.' },
  },
  'loot-frau-woessner': {
    primeira: { de: 'Guten Nachmittag! Schauen Sie ruhig — jedes Stück hat eine Geschichte.', pt: 'Boa tarde! Pode olhar à vontade — cada peça tem uma história.' },
    retorno: { de: 'Schön, dass Sie wieder vorbeischauen! Ich habe neue Postkarten sortiert.', pt: 'Que bom você passar de novo! Separei postais novos.' },
  },
  'loot-herr-faller': {
    primeira: { de: 'Guten Tag! Sammeln Sie auch alte Ansichten von Freiburg?', pt: 'Boa tarde! Você também coleciona vistas antigas de Freiburg?' },
    retorno: { de: 'Ah, wir kennen uns schon! Haben Sie das alte Münster-Motiv gesehen?', pt: 'Ah, a gente já se conhece! Viu o postal antigo da catedral?' },
  },
  'astro-albrecht': {
    primeira: { de: 'Guten Abend! Über dem Platz sieht man heute schon den Orion sehr klar.', pt: 'Boa noite! Sobre a praça hoje já se vê Órion muito nítido.' },
    retorno: { de: 'Schön, Sie heute Abend wiederzusehen! Der Himmel bleibt klar.', pt: 'Bom rever você esta noite! O céu continua limpo.' },
  },
  'gui-burkart': {
    primeira: { de: 'Guten Abend! In der Dämmerung erzählen die alten Fassaden am schönsten.', pt: 'Boa noite! Ao cair da noite as fachadas antigas contam melhor suas histórias.' },
    retorno: { de: 'Hallo wieder! Kommen Sie heute mit auf die Abendrunde?', pt: 'Olá de novo! Vai acompanhar a ronda da noite hoje?' },
  },
  'astro-vogt': {
    primeira: { de: 'Guten Abend. Nach Stunden zwischen Büchern tut die frische Luft auf dem Platz gut.', pt: 'Boa noite. Depois de horas entre livros, o ar fresco da praça faz bem.' },
    retorno: { de: 'Guten Abend! Schön, Ihnen bei meinem Spaziergang wieder zu begegnen.', pt: 'Boa noite! Bom reencontrar você no meu passeio.' },
  },
  'rom-valentina': {
    primeira: { de: 'Guten Abend! Nach der Tangostunde sitzen wir gern noch kurz zusammen.', pt: 'Boa noite! Depois da aula de tango gostamos de ficar um pouco conversando.' },
    retorno: { de: 'Qué alegría, Sie wiederzusehen! Kommen Sie doch mit zum Stammtisch.', pt: 'Que alegria te rever! Venha se sentar conosco no Stammtisch.' },
  },
  'casa-paula': {
    primeira: { de: 'Hey, guten Abend! Eine kurze Pause mit Tee vor dem letzten Kapitel.', pt: 'Oi, boa noite! Uma pausa rápida com chá antes do último capítulo.' },
    retorno: { de: 'Hi! Schön, dich wieder hier zu treffen — lernst du auch noch?', pt: 'Oi! Bom te encontrar aqui de novo — ainda estudando também?' },
  },
  'casa-timo': {
    primeira: { de: 'Nabend! Erst ein Glas am Stammtisch, später lege ich Musik auf.', pt: 'Boa noite! Primeiro um copo no Stammtisch, mais tarde eu toco música.' },
    retorno: { de: 'Hey, schon wieder hier! Die Stimmung auf dem Platz ist super heute Abend.', pt: 'Ei, de volta por aqui! O clima na praça está ótimo hoje à noite.' },
  },
  'sol-hartmann': {
    primeira: { de: 'Guten Nachmittag! Freiburg hat fast das ganze Jahr gute Sonne für die Module.', pt: 'Boa tarde! Freiburg tem bom sol quase o ano todo para os painéis.' },
    retorno: { de: 'Hallo wieder! Die Werte von heute Nachmittag sehen hervorragend aus.', pt: 'Olá de novo! Os números desta tarde estão excelentes.' },
  },
  'pad-ziegler': {
    primeira: { de: 'Guten Tag! Die Kinder lieben es, dem Wasser im Bächle zuzusehen.', pt: 'Boa tarde! As crianças adoram observar a água no Bächle.' },
    retorno: { de: 'Schön, Sie wiederzusehen! Ein ruhiger Nachmittag in der Gerberau.', pt: 'Bom rever você! Uma tarde tranquila na Gerberau.' },
  },
  'cidade-res-ruf': {
    primeira: { de: 'Hört, ihr Herrn, und lasst euch sagen: Auf dem Münsterplatz beginnt mein Rundgang!', pt: 'Ouçam, senhores, e deixem-se avisar: na Münsterplatz começa a minha ronda!' },
    retorno: { de: 'Ah, ein bekanntes Gesicht im Laternenschein! Bleiben Sie gern bei meiner Runde.', pt: 'Ah, um rosto conhecido à luz da lanterna! Fique à vontade para acompanhar minha ronda.' },
  },
  'cidade-res-maurer': {
    primeira: { de: 'Drei Bund für fünf Euro! Frischer geht es auf dem Münstermarkt nicht.', pt: 'Três maços por cinco euros! Mais fresco no Münstermarkt, impossível.' },
    retorno: { de: 'Schön, Sie wiederzusehen! Heute sind die frischen Kräuter besonders duftend.', pt: 'Que bom te rever! Hoje as ervas frescas estão especialmente perfumadas.' },
  },
  'cidade-res-selin': {
    primeira: { de: 'Guten Tag! Hafermilch oder normale Milch — zum Hiertrinken?', pt: 'Olá! Leite de aveia ou comum — para tomar aqui?' },
    retorno: { de: 'Willkommen zurück! Darf es wieder dasselbe wie beim letzten Mal sein?', pt: 'Bem-vindo de volta! Pode ser o mesmo da última vez?' },
  },
  'cidade-res-kuhn': {
    primeira: { de: 'Guten Morgen! Ich bin ein echter Bobbele — hier geboren, 1948.', pt: 'Bom dia! Sou um Bobbele de verdade — nascido aqui em 1948.' },
    retorno: { de: 'Da sind Sie ja wieder! Setzen Sie sich, in der Zeitung steht heute Allerlei.', pt: 'Olha você aí de novo! Sente-se, hoje o jornal traz de tudo.' },
  },
  'cidade-res-vogt': {
    primeira: { de: 'Hey! Noch einen Kaffee — oder sehen wir uns abends am Stammtisch?', pt: 'Oi! Mais um café — ou a gente se vê à noite no Stammtisch?' },
    retorno: { de: 'Hi, schön dich wiederzusehen! Die Klausur rückt näher, aber eine Pause muss sein.', pt: 'Oi, bom te rever! A prova está chegando, mas uma pausa é necessária.' },
  },
  'cidade-res-schaefer': {
    primeira: { de: 'Vorsicht, nicht reintreten! Wer ins Bächle tritt, heiratet einen Freiburger.', pt: 'Cuidado, não pise! Quem pisa no Bächle casa com alguém de Freiburg.' },
    retorno: { de: 'Hallo wieder! Keine Sorge, die Schuhe bleiben heute trocken.', pt: 'Olá de novo! Fique tranquilo, hoje os sapatos continuam secos.' },
  },
}

const SAUDA_HORA: Record<Momento, { de: string; pt: string }> = {
  manha: { de: 'Guten Morgen!', pt: 'Bom dia!' },
  tarde: { de: 'Guten Tag!', pt: 'Boa tarde!' },
  noite: { de: 'Guten Abend!', pt: 'Boa noite!' },
}

export function saudacaoMorador(person: PresentTownsfolk, date: Date, bonds: BondWorld): TownsfolkGreeting {
  if (customBridge) return customBridge.greet(person, date, bonds)

  const state = bonds.bonds[person.id]
  const conversas = (state?.memoria || []).filter(m => m.fato.startsWith('conversa-praca:')).length
  const jaConversou = conversas > 0 || !!state?.visto

  // 1) Se existe lembrança de história concluída (MEMORIA_MUNDO), prioriza esse reconhecimento.
  const hist = lembranca(bonds, person.id, MEMORIA_MUNDO[person.id])
  if (hist) {
    return { de: hist.fala.de, pt: hist.fala.pt, memoriaPt: 'Lembra do que vocês viveram na cidade.', jaConversou: true }
  }

  // 2) Se há fala de festival para residente de residentes.ts na 1ª conversa, usa a fala do festival.
  const res = RESIDENTES.find(r => r.id === person.id)
  if (res && !jaConversou) {
    const ev = new Set(activeEvents(date))
    const festa = res.falas.find(f => f.evento && ev.has(f.evento))
    if (festa) return { de: festa.de, pt: festa.pt, jaConversou: false }
  }

  // 3) Fala curada (primeira vez vs retorno com memória).
  const curated = FALAS_BASE[person.id]
  if (curated) {
    const fala = jaConversou ? curated.retorno : curated.primeira
    return {
      de: fala.de,
      pt: fala.pt,
      memoriaPt: jaConversou ? 'Lembra de já ter conversado com você aqui.' : undefined,
      jaConversou,
    }
  }

  // 4) Fallback seguro para qualquer NPC novo vindo de t1/outros pacotes.
  const base = SAUDA_HORA[momento(date)]
  return jaConversou
    ? {
        de: `${base.de} Schön, Sie hier auf dem ${person.placeName} wiederzusehen.`,
        pt: `${base.pt} Bom rever você aqui em ${person.placeName}.`,
        memoriaPt: 'Lembra de já ter conversado com você aqui.',
        jaConversou: true,
      }
    : {
        de: `${base.de} Ich bin ${person.name}.`,
        pt: `${base.pt} Sou ${person.name} (${person.rolePt}).`,
        jaConversou: false,
      }
}

export function registrarConversaMorador(bonds: BondWorld, person: PresentTownsfolk, date: Date): BondWorld {
  if (customBridge) return customBridge.record(bonds, person, date)
  const hoje = iso(date)
  const w1 = encontrar(bonds, person.id, hoje)
  return lembrar(w1, person.id, `conversa-praca:${person.placeId}:${momento(date)}`)
}

export function salvarMemoriaMorador(bonds: BondWorld) {
  saveBonds(bonds)
}
