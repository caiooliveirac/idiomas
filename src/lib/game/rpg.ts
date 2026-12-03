// W08 · Fatia 5: camada RPG trazida do mentor-residencia (D-81). Spec: docs/specs/W08-gamificacao.md (seção "Fatia 5").
//
// [INSPIRADO EM: mentor-residencia (repo do Caio), src/lib/rpg.ts, "RPG clínico" com build, equipamento por slot,
//  MVP semanal com HP e registro de dano, combos de sinergia, álbum de cartas e turma simulada; código próprio, mesmo dono]
// O que veio e como ficou aqui (D-03, D-35, D-62):
//   - Fera da semana: HP e registro de dano. O dano é o XP de maestria da semana (já só de evidência) vezes
//     multiplicadores; nada novo paga XP. O HP é o seu próprio ritmo (média das 4 semanas fechadas), reduzido por
//     plantão. [MELHORIA sobre a "turma simulada" do mentor: lá eram rivais fictícios calibrados ao seu ritmo; aqui o
//     rival é você mesmo, dito com todas as letras. Ranking contra gente inventada fica fora (D-35).]
//   - Fraqueza rotativa: cada semana a fera tem uma trilha fraca (×1,5), o que puxa variedade sem pagar volume.
//   - Foco da semana (build): o aluno declara uma trilha; ela dá ×1,35 de dano. Fica travado até domingo.
//   - Combos de sinergia semanais (tríade de trilhas, ciclo do erro, receptivo→produtivo, memória longa, chefe):
//     cada combo é evidência e só tira HP da fera. Não pagam XP (D-62).
//   - Equipamento: um slot por trilha, 3 graus pela fração de territórios conquistados; patrulha enferruja o item
//     e tira o bônus até a revisão. Só lê `hero()`.
//   - Bestiário: as feras derrubadas ficam gravadas com a data (álbum, não se perde).
// Rejeitado do mentor: Base Lv por XP (I-114), Job Lv, liga com rivais fictícios. Puro.

import type { LearningEvent } from '../events'
import { dayOf, xpFor, TRACKS, TRACK_PT, type Track } from './economy'
import { weekDays, weekStart } from './week'
import type { Attr } from './hero'
import { seedOf } from './quests'

export const WEAK_MULT = 0.5, FOCUS_MULT = 0.35, GEAR_MULT = [0, 0, 0.1, 0.2] as const
export const COMBO_HP = 0.1, HP_MIN = 60, GHOST_WEEKS = 4, SHIELD_CUT = 0.12, SHIELD_FLOOR = 0.55
export const RECOVER_N = 3, LONG_GAP = 21, LONG_N = 5

/** Aba de cada trilha (para o botão "Ir"). */
export const TRACK_GO: Record<Track, string> = { vocab: 'cards', ouvir: 'ouvir', ler: 'ler', falar: 'produzir', escrever: 'produzir' }

// ---------- Fera da semana ----------

export interface BeastDef { id: string; name: string; weak: Track; lore: string }
/** Uma fera por trilha; a fraqueza gira por semana e por idioma. */
export const BEASTS: BeastDef[] = [
  { id: 'hidra', name: 'Hidra do Esquecimento', weak: 'vocab', lore: 'Cada palavra que você deixa vencer vira mais uma cabeça.' },
  { id: 'sereia', name: 'Sereia do Ruído', weak: 'ouvir', lore: 'Canta rápido demais e engole as sílabas.' },
  { id: 'esfinge', name: 'Esfinge dos Textos', weak: 'ler', lore: 'Só deixa passar quem entende o texto inteiro.' },
  { id: 'gargula', name: 'Gárgula Muda', weak: 'falar', lore: 'Vira pedra quem nunca abre a boca.' },
  { id: 'escriba', name: 'Escriba Fantasma', weak: 'escrever', lore: 'Apaga tudo o que você não sabe escrever sozinho.' },
]

const parse = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const weekNum = (start: string) => Math.round(parse(start).getTime() / (7 * 864e5))

export function beastFor(lang: string, week: string): BeastDef {
  return BEASTS[(weekNum(week) + seedOf(lang)) % BEASTS.length]
}

/** As `n` semanas fechadas antes de `week` (segunda-feira), da mais recente para a mais antiga. */
export function prevWeeks(week: string, n = GHOST_WEEKS): string[] {
  const d = parse(week)
  return Array.from({ length: n }, (_, i) => { const x = new Date(d); x.setDate(x.getDate() - 7 * (i + 1)); return weekStart(dayOf(x.getTime())) })
}

/** Seu ritmo: média de XP de maestria das últimas semanas fechadas (semana sem estudo conta 0). */
export function ghostXp(byDay: Record<string, number>, week: string, n = GHOST_WEEKS): number {
  const sum = prevWeeks(week, n).reduce((s, w) => s + weekDays(w).reduce((a, k) => a + (byDay[k] || 0), 0), 0)
  return Math.round(sum / n * 10) / 10
}

/** HP: o seu ritmo, nunca abaixo de HP_MIN; cada dia de plantão na semana tira 12 % (até 45 %). */
export function beastHp(ghost: number, shieldDays: number): number {
  const f = Math.max(SHIELD_FLOOR, 1 - SHIELD_CUT * shieldDays)
  return Math.max(HP_MIN, Math.round(ghost * f))
}

export interface DmgLine { label: string; dmg: number; tags: string[] }
export interface BeastView { def: BeastDef; hp: number; ghost: number; dealt: number; left: number; defeated: boolean; log: DmgLine[]; pace: number; expected: number }

export interface BeastIn {
  lang: string; week: string; today: string
  /** XP de maestria da semana por trilha (o mesmo número da Campanha). */
  weekByTrack: Record<Track, number>
  /** XP por dia de todo o histórico do idioma (ledger). */
  byDay: Record<string, number>
  shieldDays: number
  focus: Track | null
  gear: Gear[]
  combos: Combo[]
  /** Bônus das skills da classe em foco (fatia 6, `levels.classBonus`); só vale na trilha do foco. */
  skill?: number
}

export function beast(x: BeastIn): BeastView {
  const def = beastFor(x.lang, x.week), ghost = ghostXp(x.byDay, x.week), hp = beastHp(ghost, x.shieldDays)
  const log: DmgLine[] = []
  for (const t of TRACKS) {
    const base = x.weekByTrack[t] || 0
    if (base <= 0) continue
    const g = x.gear.find(e => e.track === t), tags: string[] = []
    let m = 1
    if (def.weak === t) { m += WEAK_MULT; tags.push('fraqueza') }
    if (x.focus === t) { m += FOCUS_MULT; tags.push('foco'); if (x.skill) { m += x.skill; tags.push('skills') } }
    if (g && !g.rusty && GEAR_MULT[g.tier]) { m += GEAR_MULT[g.tier]; tags.push(g.name) }
    log.push({ label: TRACK_PT[t], dmg: Math.round(base * m), tags })
  }
  for (const c of x.combos) if (c.done) log.push({ label: 'Combo: ' + c.title, dmg: Math.round(hp * COMBO_HP), tags: ['combo'] })
  const dealt = log.reduce((s, l) => s + l.dmg, 0)
  const dow = Math.min(7, Math.max(1, weekDays(x.week).indexOf(x.today) + 1))
  const expected = Math.round(hp * dow / 7)
  return { def, hp, ghost, dealt, left: Math.max(0, hp - dealt), defeated: dealt >= hp, log, pace: dealt - expected, expected }
}

// ---------- Foco da semana (build) ----------

export interface Focus { v: 1; week: string; track: Track; at: number }
/** Foco vale só na semana em que foi escolhido; escolhido, trava até domingo. */
export const focusOf = (f: Focus | null | undefined, week: string): Track | null => (f && f.v === 1 && f.week === week && TRACKS.includes(f.track) ? f.track : null)
export function pickFocus(cur: Focus | null | undefined, week: string, track: Track, now: number): Focus | { error: string } {
  if (focusOf(cur, week)) return { error: 'O foco desta semana já foi escolhido. Muda na segunda.' }
  if (!TRACKS.includes(track)) return { error: 'Trilha desconhecida.' }
  return { v: 1, week, track, at: now }
}
/** Sugestão: a trilha mais fraca da ficha; sem ficha, a fraqueza da fera. */
export const suggestFocus = (weak: Attr | null, def: BeastDef): Track => weak && weak.frac < 1 ? weak.id : def.weak

// ---------- Equipamento ----------

export const GEAR_NAMES: Record<Track, [string, string, string]> = {
  vocab: ['Caderno de bolso', 'Fichário de campo', 'Códice da memória'],
  ouvir: ['Fones simples', 'Concha acústica', 'Ouvido de intérprete'],
  ler: ['Lanterna', 'Lupa de leitor', 'Biblioteca de bolso'],
  falar: ['Apito', 'Corneta', 'Voz de arauto'],
  escrever: ['Lápis', 'Pena', 'Pena de ouro'],
}
export const RARITY = ['', 'comum', 'raro', 'épico'] as const
export interface Gear { track: Track; tier: 1 | 2 | 3; name: string; rarity: string; rusty: boolean; next: { name: string; need: number } | null }

/** Grau pela fração de territórios: 2 a partir de 1/3, 3 a partir de 2/3. Patrulha enferruja (sem bônus). */
export function gearOf(attrs: Attr[]): Gear[] {
  return attrs.map(a => {
    const n2 = Math.max(1, Math.ceil(a.total / 3)), n3 = Math.max(n2 + 1, Math.ceil(a.total * 2 / 3))
    const tier: 1 | 2 | 3 = a.won >= n3 ? 3 : a.won >= n2 ? 2 : 1
    const names = GEAR_NAMES[a.id]
    const next = tier === 3 ? null : { name: names[tier], need: (tier === 1 ? n2 : n3) - a.won }
    return { track: a.id, tier, name: names[tier - 1], rarity: RARITY[tier], rusty: a.patrol > 0, next }
  })
}

// ---------- Combos de sinergia da semana ----------

export type ComboId = 'triade' | 'ciclo' | 'ponte' | 'longa' | 'chefe'
export interface Combo { id: ComboId; title: string; desc: string; have: number; need: number; done: boolean; locked?: string; go: string; next: string }

const cleanReview = (e: LearningEvent) => e.kind === 'review' && !!e.grade && e.grade >= 2 && !(e.hints && e.hints > 0)
/** Autoavaliação (ex.: shadowing com `self` sem reconhecimento de voz) não é evidência, nem de erro nem de acerto. */
const selfRated = (e: LearningEvent) => !!e.meta && 'self' in e.meta && e.meta.asr !== true
const failOf = (e: LearningEvent) => (e.kind === 'review' ? e.grade === 1 : e.result === 'fail' && !selfRated(e))
/** Acerto fora de card: só o que a economia aceita como evidência (xpFor > 0), sem pista. */
const okOf = (e: LearningEvent) => (e.kind === 'review' ? cleanReview(e) : e.result === 'ok' && !(e.hints && e.hints > 0) && xpFor(e) > 0)

/**
 * Erros recuperados na semana: o mesmo item, errado antes, acertado de primeira e sem pista em OUTRO dia (não vale
 * o passo de reaprendizagem da mesma sessão). Conta uma vez por item.
 */
export function recoveredIn(events: LearningEvent[], days: Set<string>): string[] {
  const out: string[] = [], lastFail = new Map<string, string>(), done = new Set<string>()
  for (const e of [...events].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1))) {
    if (!e.item || e.result === 'done' || e.kind === 'card_add' || e.kind === 'card_delete' || e.kind === 'mark_word') continue
    const k = e.kind + '|' + e.item, d = dayOf(e.t)
    if (failOf(e)) { lastFail.set(k, d); continue }
    const f = lastFail.get(k)
    if (okOf(e) && f && f !== d) {
      lastFail.delete(k)
      if (days.has(d) && !done.has(k)) { done.add(k); out.push(e.item) }
    }
  }
  return out
}

/** Revisões vencidas lembradas de primeira com intervalo ≥ LONG_GAP dias. */
export const longRecalls = (events: LearningEvent[], days: Set<string>) =>
  events.filter(e => cleanReview(e) && e.rv?.state === 2 && (e.rv.elapsed ?? 0) >= LONG_GAP && days.has(dayOf(e.t))).length

export interface ComboIn { week: string; events: LearningEvent[]; weekByTrack: Record<Track, number>; boss: 'locked' | 'ready' | 'wounded' | 'defeated' | 'escaped' }

export function combos(x: ComboIn): Combo[] {
  const days = new Set(weekDays(x.week))
  const active = TRACKS.filter(t => (x.weekByTrack[t] || 0) > 0)
  const missing = TRACKS.find(t => !active.includes(t)) || 'vocab'
  const rec = recoveredIn(x.events, days).length
  const recv = (['ouvir', 'ler'] as Track[]).some(t => active.includes(t)), prod = (['falar', 'escrever'] as Track[]).some(t => active.includes(t))
  const longN = longRecalls(x.events, days)
  return [
    {
      id: 'triade', title: 'Tríade de estímulos', desc: 'Evidência em 3 trilhas diferentes na semana.',
      have: Math.min(3, active.length), need: 3, done: active.length >= 3, go: TRACK_GO[missing],
      next: active.length >= 3 ? `Fechado: ${active.map(t => TRACK_PT[t]).join(' + ')}` : `Ativas: ${active.map(t => TRACK_PT[t]).join(', ') || 'nenhuma'} · falta ${TRACK_PT[missing]}`,
    },
    {
      id: 'ciclo', title: 'Ciclo do erro', desc: `Acertar de primeira, em outro dia, ${RECOVER_N} itens que você tinha errado.`,
      have: Math.min(RECOVER_N, rec), need: RECOVER_N, done: rec >= RECOVER_N, go: 'cards', next: `${rec} recuperados nesta semana`,
    },
    {
      id: 'ponte', title: 'Do ouvido à boca', desc: 'Evidência em uma trilha receptiva (Ouvir ou Ler) e em uma produtiva (Falar ou Escrever).',
      have: (recv ? 1 : 0) + (prod ? 1 : 0), need: 2, done: recv && prod, go: recv ? 'produzir' : 'ouvir',
      next: recv && prod ? 'Receptivo e produtivo na mesma semana' : recv ? 'Falta falar ou escrever' : prod ? 'Falta ouvir ou ler com perguntas' : 'Faltam as duas pontas',
    },
    {
      id: 'longa', title: 'Memória longa', desc: `Lembrar de primeira ${LONG_N} cards com ${LONG_GAP} dias ou mais desde a última revisão.`,
      have: Math.min(LONG_N, longN), need: LONG_N, done: longN >= LONG_N, go: 'cards', next: `${longN} lembranças de longo prazo`,
    },
    {
      id: 'chefe', title: 'Chefe da semana', desc: 'Derrubar o chefe semanal (frases inéditas e reavaliação depois de 48 h).',
      have: x.boss === 'defeated' ? 1 : 0, need: 1, done: x.boss === 'defeated',
      locked: x.boss === 'locked' ? 'zere o atraso de cards antes' : undefined, go: 'campanha',
      next: x.boss === 'defeated' ? 'Chefe derrubado' : x.boss === 'locked' ? 'Trancado pelo atraso' : x.boss === 'escaped' ? 'Fugiu nesta semana' : 'Liberado',
    },
  ]
}

// ---------- Bestiário ----------

export interface BestiaryEntry { beast: string; name: string; at: number }
export type Bestiary = Record<string, BestiaryEntry>
/** Registra a fera derrubada na semana (uma vez; nunca apaga). Devolve null se nada mudou. */
export function recordKill(b: Bestiary | null | undefined, week: string, v: BeastView, now: number): Bestiary | null {
  if (!v.defeated || (b && b[week])) return null
  return { ...(b || {}), [week]: { beast: v.def.id, name: v.def.name, at: now } }
}
export const killsBy = (b: Bestiary | null | undefined) => {
  const m: Record<string, number> = {}
  for (const e of Object.values(b || {})) m[e.beast] = (m[e.beast] || 0) + 1
  return m
}
