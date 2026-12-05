// Calendário do mundo (RPG-11/26/31, direção §15 e §17). Um evento muda o que existe para fazer (visitantes,
// bancas, lembranças, rotas), não só a decoração; o overlay visual é da thread do 3D, que lê activeEvents.
// Ninguém perde conteúdo por compromisso da vida real: fora da janela, o evento pode ser jogado em reprise,
// e as lembranças guardam a procedência (provenance.ts).
//
// O relógio do jogo é o do aparelho do jogador (como em Animal Crossing): de manhã no Brasil é de manhã em
// Freiburg. As datas seguem o padrão anual real de cada evento (fonte em `fonte`); datas móveis (Fasnet)
// saem da Páscoa, e feriados de Baden-Württemberg fecham o Münstermarkt como na vida real.
export type Regra =
  | { tipo: 'fixa'; de: string; ate: string } // MM-DD, inclusive; pode virar o ano
  | { tipo: 'pascoa'; de: number; ate: number } // dias a partir do domingo de Páscoa (negativo = antes)
  | { tipo: 'semana-do-mes'; mes: number; diaSemana: number; ordem: number; dias: number } // ex.: 1ª quinta de julho, 6 dias
  | { tipo: 'semanal'; dias: number[]; fechaFeriado?: boolean; fecha?: string[] } // 0 = domingo; `fecha` em MM-DD

export interface WorldEvent {
  id: string
  nome: string // em português (UI)
  de: string // nome na língua da região
  regiao: string
  regra: Regra
  horas?: Partial<Record<number, [string, string]>> // por dia da semana, 'HH:MM'; sem horas = o dia todo
  lugar: string // onde acontece, para o mapa e para a aba Cidade
  fonte: string // de onde vêm as datas
  muda: string[] // o que o evento acrescenta ao jogo
  reprise: boolean
  rotina?: boolean // acontece toda semana (não entra em "novidades" nem em reprise)
}

const SEG_SEX = [1, 2, 3, 4, 5]
const hrs = (dias: number[], de: string, ate: string) => Object.fromEntries(dias.map(d => [d, [de, ate]])) as Partial<Record<number, [string, string]>>

export const WORLD_EVENTS: WorldEvent[] = [
  {
    id: 'weihnachtsmarkt', nome: 'Mercado de Natal', de: 'Weihnachtsmarkt', regiao: 'de-altstadt',
    // 2025: de 20/11 a 23/12; 2026: de 19/11 a 23/12 (FWTM). A janela do jogo segue esse padrão anual,
    // sem prometer as datas oficiais de cada ano. Dias úteis 10h–20h30, domingo 11h30–19h30.
    regra: { tipo: 'fixa', de: '11-20', ate: '12-23' },
    horas: { ...hrs([1, 2, 3, 4, 5, 6], '10:00', '20:30'), 0: ['11:30', '19:30'] },
    lugar: 'Rathausplatz e Kartoffelmarkt',
    fonte: 'https://weihnachtsmarkt.freiburg.de/',
    muda: ['banca do entalhador visitante Toni Wehrle', 'caneca de Kinderpunsch como lembrança (Pfand)', 'exposição de relógios no Kaufhaus'],
    reprise: true,
  },
  {
    id: 'nikolaus', nome: 'Visita do Nikolaus', de: 'Nikolaus auf dem Rathausplatz', regiao: 'de-altstadt',
    regra: { tipo: 'fixa', de: '12-06', ate: '12-06' }, horas: hrs([0, 1, 2, 3, 4, 5, 6], '16:30', '18:30'),
    lugar: 'Rathausplatz', fonte: 'https://weihnachtsmarkt.freiburg.de/highlights',
    muda: ['o Nikolaus chega às 17h e as crianças recitam um verso em troca de um doce'],
    reprise: true,
  },
  {
    id: 'muenstermarkt', nome: 'Feira da Catedral', de: 'Münstermarkt', regiao: 'de-altstadt',
    // seg–sáb o ano inteiro; fecha domingo, feriado e 15/08 (Mariä Himmelfahrt); 24 e 31/12 até 14h
    regra: { tipo: 'semanal', dias: [1, 2, 3, 4, 5, 6], fechaFeriado: true, fecha: ['08-15'] },
    horas: { ...hrs(SEG_SEX, '07:30', '13:30'), 6: ['07:30', '14:00'] },
    lugar: 'Münsterplatz', fonte: 'https://muenstermarkt.freiburg.de/service/allgemeine-informationen',
    muda: ['lado norte com produtores da região, lado sul com comerciantes', 'Lange Rote nas barracas do lado norte', 'quem procura alguém pergunta aos feirantes'],
    reprise: false, rotina: true,
  },
  {
    id: 'fasnet', nome: 'Carnaval alemânico', de: 'Fasnet', regiao: 'de-altstadt',
    // da Schmutziger Dunschdig (quinta, Páscoa − 52) à Fasnetzischdig (terça, Páscoa − 47); em 2027, 04–09/02
    regra: { tipo: 'pascoa', de: -52, ate: -47 },
    lugar: 'Altstadt (Turmstraße, Rathausplatz, Kartoffelmarkt)', fonte: 'https://www.breisgauer-narrenzunft.de/friburger-fasnet-2027/',
    muda: ['as guildas tomam a prefeitura (Rathaussturm) na quinta', 'máscaras de madeira (Holzlarven) e o grito "Narri – Narro!"', 'Fasnetsküchli e Scherben nas padarias', 'desfile grande na segunda (Fasnetmendig)'],
    reprise: true,
  },
  {
    id: 'narrenbier', nome: 'Abertura da Fasnet', de: 'Narrenbier am 11.11.', regiao: 'de-altstadt',
    regra: { tipo: 'fixa', de: '11-11', ate: '11-11' }, lugar: 'Altstadt',
    fonte: 'https://visit.freiburg.de/en/freiburg-fasnet',
    muda: ['as guildas abrem a temporada sem máscara, de roupa comum', 'no mesmo dia, crianças fazem o desfile de lanternas de São Martinho'],
    reprise: true,
  },
  {
    id: 'fruehjahrsmess', nome: 'Feira de primavera', de: "Frühjahrsmess'", regiao: 'de-altstadt',
    // 2027: 14–24/05 (FWTM); o jogo usa a 2ª quinzena de maio
    regra: { tipo: 'fixa', de: '05-14', ate: '05-24' }, lugar: 'recinto da Messe',
    fonte: 'https://freiburgermess.freiburg.de/',
    muda: ['roda-gigante, barracas e brinquedos', 'feirantes visitantes de toda a região'],
    reprise: true,
  },
  {
    id: 'weinfest', nome: 'Festa do Vinho', de: 'Freiburger Weinfest', regiao: 'de-altstadt',
    // 6 dias de quinta a terça no começo de julho, na própria Münsterplatz, à noite; 2027: 01–06/07
    regra: { tipo: 'semana-do-mes', mes: 7, diaSemana: 4, ordem: 1, dias: 6 },
    horas: hrs([0, 1, 2, 3, 4, 5, 6], '17:00', '24:00'),
    lugar: 'Münsterplatz', fonte: 'https://weinfest.freiburg.de/',
    muda: ['vinicultores de Baden na praça da catedral à noite, com opção sem álcool em toda banca', 'taça oficial que ajuda a conservar o Münster'],
    reprise: true,
  },
  {
    id: 'herbstmess', nome: 'Feira de outono', de: "Herbstmess'", regiao: 'de-altstadt',
    // 2026: 16–26/10 (FWTM). Em Freiburg, outubro é Mess', não Oktoberfest (que é de Munique).
    regra: { tipo: 'fixa', de: '10-16', ate: '10-26' }, lugar: 'recinto da Messe',
    fonte: 'https://freiburgermess.freiburg.de/',
    muda: ['roda-gigante, barracas e brinquedos', 'feirantes visitantes de toda a região'],
    reprise: true,
  },
]

// ---------- datas

const pad = (n: number) => String(n).padStart(2, '0')
const mmdd = (d: Date) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const dia = (y: number, m: number, d: number) => new Date(y, m - 1, d)
const somar = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const meiaNoite = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano).
export function pascoa(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), d0 = ((h + l - 7 * m + 114) % 31) + 1
  return dia(y, mes, d0)
}

// Feriados legais em Baden-Württemberg (fecham o Münstermarkt).
export function feriadoBW(d: Date): boolean {
  const fixos = ['01-01', '01-06', '05-01', '10-03', '11-01', '12-25', '12-26']
  if (fixos.includes(mmdd(d))) return true
  const p = pascoa(d.getFullYear()).getTime(), x = meiaNoite(d).getTime()
  return [-2, 1, 39, 50, 60].some(n => somar(new Date(p), n).getTime() === x) // Sexta Santa, 2ª de Páscoa, Ascensão, 2ª de Pentecostes, Corpus Christi
}

// Janela [início, fim] (datas, inclusive) da ocorrência do ano `y`. Eventos semanais não têm janela.
export function janelaNoAno(ev: WorldEvent, y: number): [Date, Date] | null {
  const r = ev.regra
  if (r.tipo === 'fixa') {
    const [m1, d1] = r.de.split('-').map(Number), [m2, d2] = r.ate.split('-').map(Number)
    const ini = dia(y, m1, d1)
    const fim = r.de <= r.ate ? dia(y, m2, d2) : dia(y + 1, m2, d2)
    return [ini, fim]
  }
  if (r.tipo === 'pascoa') { const p = pascoa(y); return [somar(p, r.de), somar(p, r.ate)] }
  if (r.tipo === 'semana-do-mes') {
    const primeiro = dia(y, r.mes, 1)
    const ini = somar(primeiro, ((r.diaSemana - primeiro.getDay() + 7) % 7) + 7 * (r.ordem - 1))
    return [ini, somar(ini, r.dias - 1)]
  }
  return null
}

// O evento acontece neste dia? (sem olhar a hora)
export function inWindow(ev: WorldEvent, d: Date): boolean {
  const r = ev.regra
  if (r.tipo === 'semanal') return r.dias.includes(d.getDay()) && !(r.fechaFeriado && feriadoBW(d)) && !(r.fecha || []).includes(mmdd(d))
  const x = meiaNoite(d).getTime()
  for (const y of [d.getFullYear() - 1, d.getFullYear()]) {
    const j = janelaNoAno(ev, y)
    if (j && x >= j[0].getTime() && x <= j[1].getTime()) return true
  }
  return false
}

const minutos = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }
export const agoraMin = (d: Date) => d.getHours() * 60 + d.getMinutes()

// Horário do dia (ou null se o evento não tem hora: dura o dia todo). Véspera de Natal e Ano-Novo: feira até 14h.
export function horasDoDia(ev: WorldEvent, d: Date): [string, string] | null {
  const h = ev.horas?.[d.getDay()]
  if (!h) return null
  if (ev.id === 'muenstermarkt' && ['12-24', '12-31'].includes(mmdd(d))) return [h[0], '14:00']
  return h
}

// Aberto neste minuto? Fora da janela, nunca; sem horas, o dia todo.
export function abertoAgora(ev: WorldEvent, d: Date): boolean {
  if (!inWindow(ev, d)) return false
  const h = horasDoDia(ev, d)
  if (!h) return true
  const t = agoraMin(d)
  return t >= minutos(h[0]) && t < minutos(h[1])
}

// Eventos ativos hoje: os da janela mais os que o jogador abriu em reprise. Para as rotas de quest
// conta o dia (o festival "está na cidade"); quem quer o minuto usa abertoAgora.
export function activeEvents(d: Date, reprises: readonly string[] = []): string[] {
  return WORLD_EVENTS.filter(e => inWindow(e, d) || (e.reprise && reprises.includes(e.id))).map(e => e.id)
}

export const eventById = (id: string) => WORLD_EVENTS.find(e => e.id === id)

// Próxima ocorrência a partir de hoje (inclusive), para "o que vem aí".
export function proximaData(ev: WorldEvent, d: Date): Date | null {
  if (ev.regra.tipo === 'semanal') { for (let i = 0; i < 14; i++) { const x = somar(d, i); if (inWindow(ev, x)) return x } return null }
  const hoje = meiaNoite(d).getTime()
  for (const y of [d.getFullYear() - 1, d.getFullYear(), d.getFullYear() + 1]) {
    const j = janelaNoAno(ev, y)
    if (j && j[1].getTime() >= hoje) return j[0].getTime() > hoje ? j[0] : meiaNoite(d)
  }
  return null
}

export function proximos(d: Date, regiao: string, n = 4): { ev: WorldEvent; data: Date; dias: number }[] {
  const hoje = meiaNoite(d).getTime()
  return WORLD_EVENTS.filter(e => e.regiao === regiao && !e.rotina)
    .map(ev => ({ ev, data: proximaData(ev, d)! })).filter(x => x.data && x.data.getTime() > hoje)
    .map(x => ({ ...x, dias: Math.round((x.data.getTime() - hoje) / 86400000) }))
    .sort((a, b) => a.dias - b.dias).slice(0, n)
}

// ---------- hora do dia: rotas que só existem de manhã, à tarde ou à noite (sempre rota a mais, nunca a única)

export const MOMENTOS = { manha: 'de manhã (6h–12h)', tarde: 'à tarde (12h–18h)', noite: 'à noite (18h–6h)' } as const
export type Momento = keyof typeof MOMENTOS
export function momento(d: Date): Momento {
  const h = d.getHours()
  return h >= 6 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite'
}

// O que a quest enxerga agora: eventos do dia, o momento do dia e o que está aberto neste minuto
// (`aberto:<id>`), para rotas como "esperar na feira enquanto ela funciona".
export function worldNow(d: Date, reprises: readonly string[] = []): string[] {
  return [...activeEvents(d, reprises), momento(d), ...WORLD_EVENTS.filter(e => abertoAgora(e, d)).map(e => `aberto:${e.id}`)]
}

// Nome em português de qualquer coisa que pode estar em `evento` de uma passagem.
export function eventName(id: string): string {
  if (id in MOMENTOS) return MOMENTOS[id as Momento]
  if (id.startsWith('aberto:')) { const e = eventById(id.slice(7)); return e ? `com o ${e.de} aberto` : id }
  return eventById(id)?.nome || id
}
