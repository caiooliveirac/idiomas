// Presença determinística, agrupamento por lugar, agenda do dia (manhã/tarde/noite)
// e cálculo do próximo horário acessível (DC-20: nunca "não existe").
import { eventById, inWindow } from '../calendar'
import { LUGARES_VIDA, ORDEM_LUGARES } from './cast'
import { PERIODO_ALVO_MIN, PERIODO_PT } from './clock'
import type { AgendaSlot, BlocoAgenda, GrupoLugar, LugarVida, MoradorPerfil, Periodo, PresencaMorador } from './types'

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

function blocoVale(b: BlocoAgenda, d: Date): boolean {
  if (!b.dias.includes(d.getDay())) return false
  const t = d.getHours() * 60 + d.getMinutes()
  if (t < toMin(b.de) || t >= toMin(b.ate)) return false
  if (!b.evento) return true
  const ev = eventById(b.evento)
  return !!ev && inWindow(ev, d)
}

function lugarDe(id: string): LugarVida {
  return LUGARES_VIDA[id] || LUGARES_VIDA.casa
}

function estadoNoInstante(morador: MoradorPerfil, d: Date): { lugar: LugarVida; faz: string; ate?: string; de?: string; acessivel: boolean; foraDaCidadeEvento?: string } {
  if (morador.visitanteEvento) {
    const ev = eventById(morador.visitanteEvento)
    if (!ev || !inWindow(ev, d)) {
      return {
        lugar: LUGARES_VIDA.casa,
        faz: `fora da cidade; volta no ${ev?.nome || morador.visitanteEvento}`,
        acessivel: false,
        foraDaCidadeEvento: morador.visitanteEvento,
      }
    }
  }
  const b = morador.blocos.find(x => blocoVale(x, d))
  if (b) {
    return { lugar: lugarDe(b.lugar), faz: b.faz, de: b.de, ate: b.ate, acessivel: b.acessivel }
  }
  return { lugar: lugarDe(morador.folga.lugar), faz: morador.folga.faz, acessivel: morador.folga.acessivel }
}

/** Próximo momento (nos próximos 8 dias) em que o morador estará acessível. */
export function proximaVezAcessivel(morador: MoradorPerfil, d: Date): Date | null {
  if (morador.visitanteEvento) {
    const ev = eventById(morador.visitanteEvento)
    if (!ev || !inWindow(ev, d)) return null
  }
  const base = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const nowMs = d.getTime()
  for (let i = 0; i < 8; i++) {
    const dia = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)
    const horarios = new Set<string>()
    for (const b of morador.blocos) {
      if (b.acessivel && b.dias.includes(dia.getDay())) horarios.add(b.de)
      if (!b.acessivel && morador.folga.acessivel && b.dias.includes(dia.getDay())) horarios.add(b.ate)
    }
    for (const hhmm of [...horarios].sort()) {
      const [h, m] = hhmm.split(':').map(Number)
      const cand = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), h, m)
      if (cand.getTime() > nowMs && estadoNoInstante(morador, cand).acessivel) return cand
    }
  }
  return null
}

/** Onde o morador está agora, o que faz, até que horas e se está acessível (DC-20). */
export function presencaDe(morador: MoradorPerfil, d: Date): PresencaMorador {
  const st = estadoNoInstante(morador, d)
  return {
    morador,
    lugar: st.lugar,
    faz: st.faz,
    ate: st.ate,
    acessivel: st.acessivel,
    proximaAcessivel: st.acessivel ? null : proximaVezAcessivel(morador, d),
    foraDaCidadeEvento: st.foraDaCidadeEvento,
  }
}

/** Agenda resumida do dia `d` para a ficha do morador (manhã, tarde e noite). */
export function agendaDoDia(morador: MoradorPerfil, d: Date): AgendaSlot[] {
  const periodos: Periodo[] = ['manha', 'tarde', 'noite']
  return periodos.map(p => {
    const min = PERIODO_ALVO_MIN[p]
    const amostra = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(min / 60), min % 60)
    const st = estadoNoInstante(morador, amostra)
    const horario = st.de && st.ate
      ? `${st.de.replace(':', 'h')}–${st.ate.replace(':', 'h')}`
      : p === 'manha' ? '6h–12h' : p === 'tarde' ? '12h–18h' : '18h–6h'
    return {
      periodo: p,
      periodoPt: PERIODO_PT[p],
      horario,
      lugar: st.lugar,
      faz: st.faz,
      acessivel: st.acessivel,
    }
  })
}

/** Agrupa todo o elenco pelo lugar onde está no instante `d` (Münsterplatz primeiro, Em casa por último). */
export function agruparPorLugar(elenco: readonly MoradorPerfil[], d: Date): GrupoLugar[] {
  const mapa = new Map<string, GrupoLugar>()
  for (const m of elenco) {
    const p = presencaDe(m, d)
    const g = mapa.get(p.lugar.id) || { lugar: p.lugar, pessoas: [] }
    g.pessoas.push(p)
    mapa.set(p.lugar.id, g)
  }
  const rank = (id: string) => {
    const i = ORDEM_LUGARES.indexOf(id)
    return i >= 0 ? i : ORDEM_LUGARES.length
  }
  const grupos = [...mapa.values()]
  for (const g of grupos) {
    g.pessoas.sort((a, b) => Number(b.acessivel) - Number(a.acessivel) || a.morador.nome.localeCompare(b.morador.nome, 'pt'))
  }
  return grupos.sort((a, b) => rank(a.lugar.id) - rank(b.lugar.id) || a.lugar.nome.localeCompare(b.lugar.nome, 'pt'))
}

/** Lista quem está na Münsterplatz no instante `d`. */
export function quemNaPraca(elenco: readonly MoradorPerfil[], d: Date): PresencaMorador[] {
  return elenco.map(m => presencaDe(m, d)).filter(p => p.lugar.id === 'muensterplatz')
}
