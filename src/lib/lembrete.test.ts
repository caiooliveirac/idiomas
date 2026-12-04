import { expect, it } from 'vitest'
import {
  AGENDA_MAX, adotarUltimoSw, deveNotificar, fundirPrefs, diaLocal, horaNoDia, icsDiario, lerAgenda, lerPrefs, montarAgenda, msAteProximo, atrasado,
  notificacao, textoLembrete, vencidos, type Prefs,
} from './lembrete'

// Datas montadas no fuso do aparelho: os testes valem em qualquer TZ.
const at = (h: number, m = 0, dia = 4) => new Date(2026, 11, dia, h, m, 0, 0).getTime()
const H = 3600_000
const NOME: Record<string, string> = { de: 'alemão', ja: 'japonês', ar: 'árabe' }
const nome = (c: string) => NOME[c] || c
const on = (x: Partial<Prefs> = {}): Prefs => ({ on: true, hora: '19:00', ultimo: '', ...x })

const agora = at(19, 30)
const cards = {
  de: [
    ...Array.from({ length: 8 }, (_, i) => ({ state: 'review', due: agora - (i + 1) * H })),
    { state: 'review', due: agora + 2 * H },          // ainda não venceu
    { state: 'new', due: agora - H },                 // card novo não conta
    { due: agora - H },                               // sem estado = novo
    { state: 'review', due: agora - H, suspended: true },
    { state: 'learning', due: agora - H, needsReview: true },   // proposto por agente, ainda não aprovado
  ],
  ja: Array.from({ length: 4 }, () => ({ state: 'relearning', due: agora - 60_000 })),
  ar: [{ state: 'review', due: agora + 24 * H }],
}
const agenda = montarAgenda(cards, agora)

it('a agenda guarda só card estudado e ativo, em ordem, com teto por idioma', () => {
  expect(agenda.langs.de).toHaveLength(9)
  expect(agenda.langs.de[0]).toBe(agora - 8 * H)
  expect(agenda.langs.ja).toHaveLength(4)
  expect(agenda.langs.ar).toEqual([agora + 24 * H])
  const muitos = montarAgenda({ de: Array.from({ length: AGENDA_MAX + 50 }, (_, i) => ({ state: 'review', due: i })) }, 0)
  expect(muitos.langs.de).toHaveLength(AGENDA_MAX)
})

it('conta os vencidos por idioma em de, ja e ar, sem misturar', () => {
  expect(vencidos(agenda, agora)).toEqual({ total: 12, porIdioma: [['de', 8], ['ja', 4]] })
  // no dia seguinte o árabe também venceu, e o nono card de alemão
  expect(vencidos(agenda, agora + 25 * H)).toEqual({ total: 14, porIdioma: [['de', 9], ['ja', 4], ['ar', 1]] })
  expect(vencidos(agenda, agora - 30 * 24 * H)).toEqual({ total: 0, porIdioma: [] })
})

it('texto em português', () => {
  expect(textoLembrete(vencidos(agenda, agora), nome).body).toBe('12 revisões esperando · alemão 8, japonês 4')
  expect(textoLembrete({ total: 1, porIdioma: [['ar', 1]] }, nome).body).toBe('1 revisão esperando · árabe')
  expect(textoLembrete({ total: 8, porIdioma: [['de', 8]] }, nome).body).toBe('8 revisões esperando · alemão')
  const n = notificacao(vencidos(agenda, agora), nome)
  expect(n.title).toBe('Hora de estudar')
  expect(n.options.data.url).toBe('/?aba=estudar')
})

it('só notifica ligado, com permissão, depois da hora, uma vez por dia e com revisão vencida', () => {
  expect(deveNotificar(on(), agenda, agora, 'granted')).toMatchObject({ notificar: true, motivo: 'ok' })
  expect(deveNotificar(on({ on: false }), agenda, agora, 'granted').motivo).toBe('desligado')
  expect(deveNotificar(on(), agenda, agora, 'default').motivo).toBe('sem-permissao')
  expect(deveNotificar(on(), agenda, agora, 'denied').motivo).toBe('sem-permissao')
  expect(deveNotificar(on({ ultimo: diaLocal(agora) }), agenda, agora, 'granted').motivo).toBe('ja-hoje')
  expect(deveNotificar(on(), agenda, at(18, 59), 'granted').motivo).toBe('cedo')
  expect(deveNotificar(on(), montarAgenda({ ar: cards.ar }, agora), agora, 'granted').motivo).toBe('sem-vencidos')
  expect(deveNotificar(on(), { v: 1, at: 0, langs: {} }, agora, 'granted').notificar).toBe(false)
  // ontem já avisou: hoje pode de novo
  expect(deveNotificar(on({ ultimo: diaLocal(at(19, 0, 3)) }), agenda, agora, 'granted').notificar).toBe(true)
})

it('agenda o horário: hoje se ainda não passou, senão amanhã', () => {
  expect(msAteProximo(on(), at(18, 0))).toBe(H)
  expect(msAteProximo(on({ hora: '07:15' }), at(7, 0))).toBe(15 * 60_000)
  expect(msAteProximo(on(), at(19, 0))).toBe(24 * H)
  expect(msAteProximo(on(), at(22, 0))).toBe(21 * H)
  // já avisou hoje (pelo SW, antes da hora da página): só amanhã
  expect(msAteProximo(on({ ultimo: diaLocal(at(18)) }), at(18, 0))).toBe(25 * H)
  expect(horaNoDia('19:00', at(3, 0), 1)).toBe(at(19, 0, 5))
})

it('hora de hoje passada sem aviso: confere já, em vez de esperar amanhã', () => {
  expect(atrasado(on(), at(18, 59))).toBe(false)
  expect(atrasado(on(), at(19, 0))).toBe(true)
  expect(atrasado(on(), at(20, 0))).toBe(true)
  // já avisou hoje: só amanhã
  expect(atrasado(on({ ultimo: diaLocal(at(20)) }), at(20, 0))).toBe(false)
  // aviso de ontem não vale para hoje
  expect(atrasado(on({ ultimo: diaLocal(at(20, 0, 3)) }), at(20, 0))).toBe(true)
  // e a decisão concorda: aberto às 20:00 com revisão vencida, notifica
  expect(deveNotificar(on(), montarAgenda(cards, at(20, 0)), at(20, 0), 'granted').notificar).toBe(true)
})

it('preferência e agenda inválidas caem no padrão', () => {
  expect(lerPrefs(null)).toEqual({ on: false, hora: '19:00', ultimo: '' })
  expect(lerPrefs({ on: 'sim', hora: '25:00', ultimo: 'ontem' })).toEqual({ on: false, hora: '19:00', ultimo: '' })
  expect(lerPrefs({ on: true, hora: '06:30', ultimo: '2026-12-04' })).toEqual({ on: true, hora: '06:30', ultimo: '2026-12-04' })
  expect(lerAgenda('<html>login</html>')).toEqual({ v: 1, at: 0, langs: {} })
  expect(lerAgenda({ v: 1, at: 5, langs: { de: [1, 'x', 2], alemao: [1], ja: 'x' } })).toEqual({ v: 1, at: 5, langs: { de: [1, 2] } })
})

it('.ics diário na hora local, com UID fixo e o link de Estudar agora', () => {
  const ics = icsDiario('06:45', at(12), 'https://idiomas.example/')
  expect(ics).toContain('DTSTART:20261204T064500\r\n')
  expect(ics).toContain('DTEND:20261204T070000\r\n')
  expect(ics).toContain('RRULE:FREQ=DAILY\r\n')
  expect(ics).toContain('UID:lembrete-estudo@idiomas\r\n')
  expect(ics).toContain('URL:https://idiomas.example/?aba=estudar\r\n')
  expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
})

it('fundirPrefs: outra aba desligou ou mudou a hora', () => {
  const mem = { on: true, hora: '19:00', ultimo: '2026-12-03' }
  // desligado em outra aba: vale o disco, e o dia mais novo fica
  expect(fundirPrefs(mem, { on: false, hora: '19:00', ultimo: '' })).toEqual({ on: false, hora: '19:00', ultimo: '2026-12-03' })
  expect(fundirPrefs(mem, { on: true, hora: '19:00', ultimo: '2026-12-04' }).ultimo).toBe('2026-12-04')
  // hora nova zera o dia junto
  expect(fundirPrefs(mem, { on: true, hora: '07:30', ultimo: '' })).toEqual({ on: true, hora: '07:30', ultimo: '' })
})

it('adotarUltimoSw: ignora aviso gravado pelo SW para uma hora antiga após mudar o horário', () => {
  expect(adotarUltimoSw({ on: true, hora: '19:00', ultimo: '' }, { on: true, hora: '19:00', ultimo: '2026-12-04' })).toBe('2026-12-04')
  expect(adotarUltimoSw({ on: true, hora: '20:00', ultimo: '' }, { on: true, hora: '19:00', ultimo: '2026-12-04' })).toBe('')
})
