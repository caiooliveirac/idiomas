// Runtime puro do motor de cenários. Fluxo GP §10: carregar estado → ação aberta do aluno →
// interpretação pelo Claude (Proposal) → validação aqui → transição → resposta → evidência → debriefing.
// Como o `transition` do XState: recebe estado e evento, devolve o próximo estado sem efeitos colaterais.
// Diferente do XState, cada parte recusada da proposta vira uma entrada explícita em `rejected`.
import type { Level } from '../languages'
import type { EvidenceEvent, MissionDef, MissionRun, Proposal, Turn } from './types'
import { condHolds } from './validate'
import { quoteIn, mentions, countMentions, longEnough } from './normalize'

export const RAPPORT_MIN = -3, RAPPORT_MAX = 3
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) }

export interface RunInit {
  world: Record<string, string>; names: Record<string, string>; targets: string[]; scene?: string
  rapport?: Record<string, number>
  promptV?: number
  maxTurns?: number
  feedback?: 'recast' | 'prompt'
  opening?: { speaker?: string; reply: string; reply_pt?: string }
  hint?: string
}

export function newRun(m: MissionDef, lang: string, level: Level, init: RunInit, now = Date.now(), id = 'r' + now.toString(36)): MissionRun {
  const world: Record<string, string> = {}
  m.slots.forEach(s => { const v = String(init.world?.[s.id] ?? '').trim(); world[s.id] = v || '—' })
  const names: Record<string, string> = {}
  m.cast.forEach(c => { names[c.char] = String(init.names?.[c.char] || '').trim() || c.pt })
  const rapport: Record<string, number> = {}
  m.cast.forEach(c => { rapport[c.char] = clamp(Math.round(init.rapport?.[c.char] ?? 0), RAPPORT_MIN, RAPPORT_MAX) })
  const run: MissionRun = {
    id, v: 1, mission: m.id, missionV: m.v, lang, level, started: now, updated: now, status: 'active',
    phase: m.phases[0].id, turn: 0, done: {}, quotes: {}, world, revealed: [],
    vars: Object.fromEntries(m.vars.map(v => [v.id, v.start])), rapport, names,
    targets: init.targets.filter(t => m.targets.some(x => x.id === t)).slice(0, 3), targetUses: {},
    transcript: [], log: [], events: [], scene: init.scene, hint: init.hint,
    maxTurns: init.maxTurns ? clamp(Math.round(init.maxTurns), 4, m.maxTurns) : undefined, feedback: init.feedback || 'recast', promptV: init.promptV,
  }
  if (init.opening?.reply) run.transcript.push({ who: speakerOf(m, run, init.opening.speaker), t: init.opening.reply, pt: init.opening.reply_pt, n: 0 })
  return run
}

const phaseIdx = (m: MissionDef, id: string) => m.phases.findIndex(p => p.id === id)
const ownerPhase = (m: MissionDef, obj: string) => m.phases.find(p => p.objectives.includes(obj))?.id
export const presentCast = (m: MissionDef, run: MissionRun) => m.phases.find(p => p.id === run.phase)?.cast || m.cast.map(c => c.char)
function speakerOf(m: MissionDef, run: MissionRun, s?: string) {
  const here = presentCast(m, run)
  return s && here.includes(s) ? s : here[0]
}

/** Objetivos que podem ser cumpridos agora: fase atual ou anterior, pré-requisitos feitos, ainda pendentes. */
export function openObjectives(m: MissionDef, run: MissionRun) {
  const cur = phaseIdx(m, run.phase)
  return m.objectives.filter(o => run.done[o.id] == null && phaseIdx(m, ownerPhase(m, o.id)!) <= cur && (o.requires || []).every(r => run.done[r] != null))
}

/** Slots que o personagem pode revelar agora. */
export function revealable(m: MissionDef, run: MissionRun) {
  return m.slots.filter(s => !run.revealed.includes(s.id) && (!s.revealAfter || run.done[s.revealAfter] != null))
}

/** Falas do aluno desde o último objetivo aceito (para liberar ajuda só depois de tentar, D-35). */
export const stalled = (run: MissionRun) => run.turn - Math.max(0, ...Object.values(run.done))
export const turnsOf = (m: MissionDef, run: MissionRun) => run.maxTurns || m.maxTurns
export const speakerRapport = (run: MissionRun, who: string) => run.rapport[who] ?? 0
const meanRapport = (run: MissionRun) => { const v = Object.values(run.rapport); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0 }

export interface StepResult {
  run: MissionRun
  accepted: string[]
  rejected: { what: string; why: string }[]
  events: EvidenceEvent[]
  memory: { char: string; text: string; importance: number }[]
  ended: boolean
}

/** Aplica um turno. Nunca muta `prev`. */
export function step(m: MissionDef, prev: MissionRun, learnerText: string, p: Proposal | null, now = Date.now(), modality: 'speak' | 'write' = 'write'): StepResult {
  const rejected: StepResult['rejected'] = [], accepted: string[] = [], events: EvidenceEvent[] = [], memory: StepResult['memory'] = []
  const text = String(learnerText || '').trim()
  // turno repetido = a mesma fala reenviada logo em seguida (reenvio após falha de rede, duplo toque)
  const key = hash(text)
  if (prev.status !== 'active') return { run: prev, accepted, rejected: [{ what: 'turno', why: 'sessão encerrada' }], events, memory, ended: true }
  if (!text) return { run: prev, accepted, rejected: [{ what: 'turno', why: 'fala vazia' }], events, memory, ended: false }
  if (prev.lastKey === key) return { run: prev, accepted, rejected: [{ what: 'turno', why: 'turno repetido' }], events, memory, ended: false }

  const run: MissionRun = structuredClone(prev)
  const here0 = presentCast(m, prev)
  run.turn++; run.updated = now; run.lastKey = key
  const n = run.turn
  const ev = (result: EvidenceEvent['result'], item: string, detail?: string) => events.push({ id: `${run.id}-${n}-${result}-${item}`, t: now, lang: run.lang, kind: 'roleplay_turn', item: `${run.mission}/${item}`, modality, result, detail, src: 'w06', v: 1 })
  const me: Turn = { who: 'eu', t: text, n }
  run.transcript.push(me)
  ev('turn', 'turn', String(n))
  p = p || {}

  // 1. objetivos reivindicados: citação real + fase + pré-requisitos (repete até estabilizar, para cadeias no mesmo turno)
  let pending = [...(p.claims || [])].filter(c => c && typeof c.objective === 'string')
  for (let guard = 0; guard <= m.objectives.length && pending.length; guard++) {
    const left: typeof pending = []
    for (const c of pending) {
      const o = m.objectives.find(x => x.id === c.objective)
      if (!o) { rejected.push({ what: `objetivo ${c.objective}`, why: 'não existe nesta missão' }); continue }
      if (run.done[o.id] != null) continue
      if (!quoteIn(c.quote, text)) { rejected.push({ what: `objetivo ${o.id}`, why: 'citação não está na fala do aluno' }); continue }
      if (!longEnough(c.quote, text)) { rejected.push({ what: `objetivo ${o.id}`, why: 'citação curta demais' }); continue }
      if (phaseIdx(m, ownerPhase(m, o.id)!) > phaseIdx(m, run.phase) || !(o.requires || []).every(r => run.done[r] != null)) { left.push(c); continue }
      if (o.mustMention && !mentions(c.quote, run.world[o.mustMention] || '')) { rejected.push({ what: `objetivo ${o.id}`, why: 'não menciona o que precisava' }); continue }
      if (o.exclusiveFrom && countMentions(c.quote, run.world[o.exclusiveFrom] || '') > 1) { rejected.push({ what: `objetivo ${o.id}`, why: 'cita mais de um candidato' }); continue }
      run.done[o.id] = n; run.quotes[o.id] = String(c.quote).slice(0, 200); accepted.push(`objetivo ${o.id}`); ev('objective', o.id, c.quote)
      if (o.slot && !run.revealed.includes(o.slot)) { run.revealed.push(o.slot); ev('reveal', o.slot) }
      advance(m, run)
    }
    if (left.length === pending.length) {
      left.forEach(c => { const o = m.objectives.find(x => x.id === c.objective)!; rejected.push({ what: `objetivo ${o.id}`, why: phaseIdx(m, ownerPhase(m, o.id)!) > phaseIdx(m, run.phase) ? 'pertence a uma fase futura' : 'pré-requisito pendente' }) })
      break
    }
    pending = left
  }

  // 2. revelações explícitas
  const canReveal = new Set(revealable(m, run).map(s => s.id))
  ;(p.reveal || []).forEach(id => {
    if (run.revealed.includes(id)) return
    if (!canReveal.has(id)) { rejected.push({ what: `revelar ${id}`, why: m.slots.some(s => s.id === id) ? 'condição não satisfeita' : 'slot inexistente' }); return }
    run.revealed.push(id); accepted.push(`revelar ${id}`); ev('reveal', id)
  })

  // 3. variáveis: só declaradas, passo e faixa limitados
  Object.entries(p.vars || {}).forEach(([id, d]) => {
    const v = m.vars.find(x => x.id === id)
    if (!v) { rejected.push({ what: `variável ${id}`, why: 'não declarada' }); return }
    const delta = Number(d)
    if (!Number.isFinite(delta) || delta === 0) return
    const step = clamp(Math.round(delta), -v.maxStep, v.maxStep)
    if (step !== Math.round(delta)) rejected.push({ what: `variável ${id}`, why: `passo ${delta} limitado a ${step}` })
    run.vars[id] = clamp(run.vars[id] + step, v.min, v.max); accepted.push(`variável ${id} ${step > 0 ? '+' : ''}${step}`)
  })

  // 4. resposta e relação com quem fala
  // o Claude escreveu a fala vendo a fase do início do turno; vale quem estava presente antes ou depois das transições
  const here = [...here0, ...presentCast(m, run)]
  const who = p.speaker && here.includes(p.speaker) ? p.speaker : here0[0]
  if (p.speaker && p.speaker !== who) rejected.push({ what: `falante ${p.speaker}`, why: 'não está presente nesta fase' })
  const r = Math.round(Number(p.rapport) || 0)
  if (r) {
    const s = clamp(r, -1, 1)
    if (s !== r) rejected.push({ what: 'relação', why: 'no máximo ±1 por turno' })
    run.rapport[who] = clamp(speakerRapport(run, who) + s, RAPPORT_MIN, RAPPORT_MAX)
  }

  // 5. alvos do diretor usados pelo aluno (com citação)
  ;(p.targets_used || []).forEach(u => {
    if (!run.targets.includes(u?.target)) { rejected.push({ what: `alvo ${u?.target}`, why: 'não é alvo desta sessão' }); return }
    if (!quoteIn(u.quote, text)) { rejected.push({ what: `alvo ${u.target}`, why: 'citação não está na fala do aluno' }); return }
    const list = run.targetUses[u.target] || (run.targetUses[u.target] = [])
    if (!list.includes(u.quote)) { list.push(String(u.quote).slice(0, 160)); accepted.push(`alvo ${u.target}`); ev('target', u.target, u.quote) }
  })

  // 6. recast implícito e resposta
  const rc = String(p.recast || '').trim()
  if (rc && rc !== text) { me.recast = rc; me.note = String(p.note || '').slice(0, 120) || undefined }
  if (p.reply) run.transcript.push({ who, t: String(p.reply), pt: p.reply_pt ? String(p.reply_pt) : undefined, n })
  run.hint = p.hint ? String(p.hint).slice(0, 200) : undefined
  run.options = (p.options || []).map(String).filter(Boolean).slice(0, 3)

  // 7. memória narrativa do personagem (no máximo 2 por turno, curta)
  ;(p.memory || []).slice(0, 2).forEach(x => {
    const t = String(x?.text || '').trim()
    if (!t) return
    memory.push({ char: who, text: t.slice(0, 160), importance: clamp(Math.round(Number(x.importance) || 2), 1, 5) })
  })
  if ((p.memory || []).length > 2) rejected.push({ what: 'memória', why: 'no máximo 2 lembranças por turno' })

  // 8. transições de fase e finais
  advance(m, run)
  const ending = m.endings.find(e => condHolds(e.when, run.done, run.vars, meanRapport(run), run.turn))
  if (ending) close(run, ending.id, ending.outcome, ev)
  else if (run.turn >= turnsOf(m, run)) { const t = m.endings.find(e => e.id === m.timeout)!; close(run, t.id, t.outcome, ev) }
  else if (p.end) rejected.push({ what: 'encerrar', why: 'nenhum final foi alcançado' })

  run.log.push(...rejected.map(x => ({ n, ...x })))
  run.log = run.log.slice(-80)
  run.events.push(...events)
  return { run, accepted, rejected, events, memory, ended: run.status !== 'active' }
}

function advance(m: MissionDef, run: MissionRun) {
  for (let i = 0; i < m.phases.length; i++) {
    const ph = m.phases.find(p => p.id === run.phase)!
    if (!ph.next || !condHolds(ph.exit, run.done, run.vars, meanRapport(run), run.turn)) return
    run.phase = ph.next
  }
}
function close(run: MissionRun, id: string, outcome: MissionRun['outcome'], ev: (r: EvidenceEvent['result'], item: string, d?: string) => void) {
  run.status = 'done'; run.ending = id; run.outcome = outcome; ev('end', id, outcome)
}

/** O aluno encerra: vale o primeiro final cuja condição já é verdadeira; senão o final de tempo. */
export function finish(m: MissionDef, prev: MissionRun, now = Date.now()): MissionRun {
  if (prev.status !== 'active') return prev
  const run: MissionRun = structuredClone(prev)
  const e = m.endings.find(x => condHolds(x.when, run.done, run.vars, meanRapport(run), run.turn)) || m.endings.find(x => x.id === m.timeout)!
  run.status = 'done'; run.ending = e.id; run.outcome = e.outcome; run.updated = now
  run.events.push({ id: `${run.id}-${run.turn}-end-${e.id}`, t: now, lang: run.lang, kind: 'roleplay_turn', item: `${run.mission}/${e.id}`, modality: 'write', result: 'end', detail: e.outcome, src: 'w06', v: 1 })
  return run
}

/** Resumo calculado em código para o debriefing (não depende do Claude). */
export function summary(m: MissionDef, run: MissionRun) {
  const req = m.objectives.filter(o => !o.optional)
  return {
    done: m.objectives.filter(o => run.done[o.id] != null).map(o => ({ id: o.id, pt: o.pt, turn: run.done[o.id], quote: run.quotes[o.id] })),
    missed: m.objectives.filter(o => run.done[o.id] == null).map(o => ({ id: o.id, pt: o.pt, optional: !!o.optional })),
    required: req.length, requiredDone: req.filter(o => run.done[o.id] != null).length,
    targets: run.targets.map(t => ({ id: t, pt: m.targets.find(x => x.id === t)?.pt || t, uses: run.targetUses[t] || [] })),
    turns: run.turn, rejected: run.log.length,
    recasts: run.transcript.filter(t => t.who === 'eu' && t.recast).length,
  }
}

/**
 * Nota por dimensão, calculada só em código a partir das evidências aceitas (D-34). 0–100 por dimensão.
 * tarefa: objetivos principais cumpridos (extras valem bônus até 100); interação: clima e relação no fim;
 * precisão: falas sem correção; alvos: construções do diretor que apareceram na fala.
 */
export function grade(m: MissionDef, run: MissionRun) {
  const req = m.objectives.filter(o => !o.optional), opt = m.objectives.filter(o => o.optional)
  const rd = req.filter(o => run.done[o.id] != null).length, od = opt.filter(o => run.done[o.id] != null).length
  const tarefa = Math.min(100, Math.round(100 * rd / Math.max(1, req.length) + (opt.length ? 15 * od / opt.length : 0)))
  const vs = m.vars.map(v => { const x = (run.vars[v.id] - v.min) / (v.max - v.min); return v.bad ? 1 - x : x })
  const rs = Object.values(run.rapport).map(r => (r - RAPPORT_MIN) / (RAPPORT_MAX - RAPPORT_MIN))
  const all = [...vs, ...rs]
  const interacao = Math.round(100 * (all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0.5))
  const mine = run.transcript.filter(t => t.who === 'eu')
  const precisao = mine.length ? Math.round(100 * mine.filter(t => !t.recast && !t.note).length / mine.length) : 0
  const alvos = run.targets.length ? Math.round(100 * run.targets.filter(t => run.targetUses[t]?.length).length / run.targets.length) : 0
  return { tarefa, interacao, precisao, alvos }
}

/** Caminho de volta (D-34: nenhuma missão trava por erro): reabre um final ruim na mesma fase, com o clima de volta ao início e mais 4 falas. */
export function retry(m: MissionDef, prev: MissionRun, now = Date.now()): MissionRun {
  if (prev.status === 'active' || prev.outcome === 'success') return prev
  const run: MissionRun = structuredClone(prev)
  // os objetivos que dispararam o final voltam a ficar abertos (senão o mesmo final parcial dispara de novo)
  const e = m.endings.find(x => x.id === prev.ending)
  const term = [...(e?.when.all || []), ...(e?.when.any || [])].filter(o => run.done[o] != null)
  term.forEach(o => { delete run.done[o]; delete run.quotes[o] })
  const first = term.map(o => m.phases.findIndex(p => p.objectives.includes(o))).filter(i => i >= 0).sort((a, b) => a - b)[0]
  if (first != null && first < phaseIdx(m, run.phase)) run.phase = m.phases[first].id
  run.status = 'active'; run.ending = undefined; run.outcome = undefined; run.updated = now; run.debrief = undefined
  run.retries = (run.retries || 0) + 1
  m.vars.forEach(v => { run.vars[v.id] = v.start })
  Object.keys(run.rapport).forEach(k => { run.rapport[k] = Math.max(0, run.rapport[k]) })
  run.maxTurns = Math.max(turnsOf(m, run), run.turn + 4)
  run.lastKey = undefined
  return run
}
