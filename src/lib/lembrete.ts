// W22 (D-88) · Lembrete de estudo, camada 1 (sem servidor). Parte pura: a página e o service worker importam daqui.
// Regras: só com permissão dada por toque, no horário do aluno, só com revisão vencida, no máximo uma vez por dia.
// O lembrete não grava evento, não mexe em card e não fala com a caixa de entrada dos agentes (docs/agent-api.md).

export const AGENDA_PATH = '/__sw/agenda.json'
export const PREFS_PATH = '/__sw/lembrete.json'
export const PREFS_KEY = 'idiomas:lembrete'
export const SYNC_TAG = 'idiomas-lembrete'
export const NOTIF_TAG = 'idiomas-lembrete'
export const ABRIR_URL = '/?aba=estudar'
export const AGENDA_MAX = 500

/** Próximos vencimentos (ms) por idioma estudado. O SW conta os vencidos sem ler o localStorage. */
export interface Agenda { v: 1; at: number; langs: Record<string, number[]> }
/** `hora` em HH:MM no fuso do aparelho; `ultimo` é o dia local (AAAA-MM-DD) da última notificação. */
export interface Prefs { on: boolean; hora: string; ultimo: string }

export const PREFS_PADRAO: Prefs = { on: false, hora: '19:00', ultimo: '' }

const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/
export const horaValida = (h: unknown): h is string => typeof h === 'string' && HORA.test(h)

export function lerPrefs(x: unknown): Prefs {
  const p = (x && typeof x === 'object' ? x : {}) as Partial<Prefs>
  return {
    on: p.on === true,
    hora: horaValida(p.hora) ? p.hora : PREFS_PADRAO.hora,
    ultimo: typeof p.ultimo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.ultimo) ? p.ultimo : '',
  }
}

/** Outra aba mudou a preferência gravada: ligar/desligar e hora valem os do disco. O dia do último aviso é o mais novo,
 *  salvo se a hora mudou (a hora nova vale já hoje, então o dia gravado junto com ela manda). */
export function fundirPrefs(mem: Prefs, disco: Prefs): Prefs {
  const ultimo = disco.hora !== mem.hora ? disco.ultimo : disco.ultimo > mem.ultimo ? disco.ultimo : mem.ultimo
  return { on: disco.on, hora: disco.hora, ultimo }
}

/** O SW pode ter notificado com o app fechado: só adota o dia dele se ainda for para a mesma hora configurada. */
export function adotarUltimoSw(mem: Prefs, sw: Prefs): string {
  return sw.hora === mem.hora && sw.ultimo > mem.ultimo ? sw.ultimo : mem.ultimo
}

export function lerAgenda(x: unknown): Agenda {
  const a = (x && typeof x === 'object' ? x : {}) as Partial<Agenda>
  const langs: Agenda['langs'] = {}
  if (a.v === 1 && a.langs && typeof a.langs === 'object') {
    for (const [code, dues] of Object.entries(a.langs)) {
      if (/^[a-z]{2}$/.test(code) && Array.isArray(dues)) langs[code] = dues.filter(d => Number.isFinite(d))
    }
  }
  return { v: 1, at: Number.isFinite(a.at) ? a.at! : 0, langs }
}

interface CardLike { state?: string; due?: number; suspended?: boolean; needsReview?: boolean }

/** Monta a agenda: card já estudado (não novo), ativo, com vencimento; os 500 mais próximos de cada idioma. */
export function montarAgenda(cards: Record<string, CardLike[]>, at: number): Agenda {
  const langs: Agenda['langs'] = {}
  for (const [code, list] of Object.entries(cards)) {
    langs[code] = list
      .filter(c => c.state && c.state !== 'new' && !c.suspended && !c.needsReview && Number.isFinite(c.due))
      .map(c => c.due as number).sort((a, b) => a - b).slice(0, AGENDA_MAX)
  }
  return { v: 1, at, langs }
}

export interface Vencidos { total: number; porIdioma: [string, number][] }

/** Revisões vencidas agora, por idioma, do maior para o menor. Idioma sem vencido não aparece. */
export function vencidos(agenda: Agenda, agora: number): Vencidos {
  const porIdioma = Object.entries(agenda.langs)
    .map(([code, dues]) => [code, dues.filter(d => d <= agora).length] as [string, number])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
  return { total: porIdioma.reduce((n, [, x]) => n + x, 0), porIdioma }
}

const p2 = (n: number) => String(n).padStart(2, '0')
/** Dia no fuso do aparelho. */
export function diaLocal(t: number) {
  const d = new Date(t)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}

/** O instante de `hora` no dia de `agora` (mais `dias`), no fuso do aparelho. */
export function horaNoDia(hora: string, agora: number, dias = 0) {
  const [h, m] = (horaValida(hora) ? hora : PREFS_PADRAO.hora).split(':').map(Number)
  const d = new Date(agora)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias, h, m, 0, 0).getTime()
}

export type Motivo = 'ok' | 'desligado' | 'sem-permissao' | 'ja-hoje' | 'cedo' | 'sem-vencidos'

/** Decide se a notificação sai agora. `permissao` é o `Notification.permission` do aparelho. */
export function deveNotificar(prefs: Prefs, agenda: Agenda, agora: number, permissao: string): { notificar: boolean; motivo: Motivo; vencidos: Vencidos } {
  const v = vencidos(agenda, agora)
  const nao = (motivo: Motivo) => ({ notificar: false, motivo, vencidos: v })
  if (!prefs.on) return nao('desligado')
  if (permissao !== 'granted') return nao('sem-permissao')
  if (prefs.ultimo === diaLocal(agora)) return nao('ja-hoje')
  if (agora < horaNoDia(prefs.hora, agora)) return nao('cedo')
  if (!v.total) return nao('sem-vencidos')
  return { notificar: true, motivo: 'ok', vencidos: v }
}

/** Quanto falta (ms) para a próxima conferência com a página aberta: hoje, se a hora ainda não passou; senão amanhã. */
export function msAteProximo(prefs: Prefs, agora: number) {
  const hoje = horaNoDia(prefs.hora, agora)
  if (agora < hoje && prefs.ultimo !== diaLocal(agora)) return hoje - agora
  return horaNoDia(prefs.hora, agora, 1) - agora
}

/** A hora de hoje já passou e o dia ainda não teve aviso: a página confere já, sem esperar amanhã. */
export function atrasado(prefs: Prefs, agora: number) {
  return agora >= horaNoDia(prefs.hora, agora) && prefs.ultimo !== diaLocal(agora)
}
/** Com a hora passada e nada vencido ainda, a página confere de novo neste intervalo (um card pode vencer à noite). */
export const RECONFERIR_MS = 15 * 60_000

/** Texto da notificação, em português. Ex.: "12 revisões esperando · alemão 8, japonês 4". */
export function textoLembrete(v: Vencidos, nome: (code: string) => string) {
  const n = v.total
  const cab = n === 1 ? '1 revisão esperando' : `${n} revisões esperando`
  const det = v.porIdioma.length === 1
    ? nome(v.porIdioma[0][0])
    : v.porIdioma.slice(0, 4).map(([c, x]) => `${nome(c)} ${x}`).join(', ') + (v.porIdioma.length > 4 ? ` e mais ${v.porIdioma.length - 4}` : '')
  return { title: 'Hora de estudar', body: det ? `${cab} · ${det}` : cab }
}

/** Opções da notificação. Sem `actions`: o toque abre "Estudar agora". */
export function notificacao(v: Vencidos, nome: (code: string) => string) {
  const t = textoLembrete(v, nome)
  return { title: t.title, options: { body: t.body, tag: NOTIF_TAG, lang: 'pt-BR', icon: '/icone-192.png', badge: '/icone-192.png', data: { url: ABRIR_URL } } }
}

const stamp = (t: number) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')

/**
 * Calendário (.ics) com um evento diário na hora escolhida, em hora local "flutuante" (acompanha o fuso do aparelho).
 * UID fixo: importar de novo com outra hora atualiza em vez de duplicar (padrão da D-52).
 * O calendário não sabe se há revisão vencida: ele avisa todo dia.
 */
export function icsDiario(hora: string, agora: number, origem: string) {
  const d = new Date(horaNoDia(hora, agora))
  const ini = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`
  const fim = new Date(d.getTime() + 15 * 60_000)
  const end = `${fim.getFullYear()}${p2(fim.getMonth() + 1)}${p2(fim.getDate())}T${p2(fim.getHours())}${p2(fim.getMinutes())}00`
  const url = origem.replace(/\/$/, '') + ABRIR_URL
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//idiomas//lembrete//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', 'UID:lembrete-estudo@idiomas', `SEQUENCE:${Math.floor(agora / 1000)}`, `DTSTAMP:${stamp(agora)}`,
    `DTSTART:${ini}`, `DTEND:${end}`, 'RRULE:FREQ=DAILY',
    'SUMMARY:Idiomas: revisar os cards', `DESCRIPTION:Abra o Idiomas e faça as revisões do dia: ${url}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Idiomas: revisar os cards', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n') + '\r\n'
}
