// Validador estático de missões (inspirado no H5P Branching Scenario, que enumera caminhos até os finais,
// e no Twine, que marca links quebrados). Roda nos testes e em desenvolvimento.
import type { Cond, MissionDef } from './types'

export function condRefs(c: Cond | undefined): { objs: string[]; vars: string[] } {
  if (!c) return { objs: [], vars: [] }
  return { objs: [...(c.all || []), ...(c.any || [])], vars: (c.vars || []).map(v => v[0]) }
}

export function validateMission(m: MissionDef): string[] {
  const errs: string[] = []
  const dup = (kind: string, ids: string[]) => ids.forEach((id, i) => { if (ids.indexOf(id) !== i) errs.push(`${kind} duplicado: ${id}`) })
  const O = new Set(m.objectives.map(o => o.id)), S = new Set(m.slots.map(s => s.id)), V = new Set(m.vars.map(v => v.id))
  const P = new Set(m.phases.map(p => p.id)), C = new Set(m.cast.map(c => c.char)), E = new Set(m.endings.map(e => e.id))
  dup('objetivo', m.objectives.map(o => o.id)); dup('slot', m.slots.map(s => s.id)); dup('variável', m.vars.map(v => v.id))
  dup('fase', m.phases.map(p => p.id)); dup('personagem', m.cast.map(c => c.char)); dup('final', m.endings.map(e => e.id)); dup('alvo', m.targets.map(t => t.id))
  if (!m.phases.length) errs.push('sem fases')
  if (!E.has(m.timeout)) errs.push(`final de tempo inexistente: ${m.timeout}`)
  if (m.maxTurns < 4) errs.push('maxTurns curto demais')
  if (m.targets.length < 2) errs.push('precisa de pelo menos 2 alvos para o diretor')

  const checkCond = (where: string, c: Cond) => {
    const r = condRefs(c)
    r.objs.forEach(o => { if (!O.has(o)) errs.push(`${where}: objetivo inexistente ${o}`) })
    r.vars.forEach(v => { if (!V.has(v)) errs.push(`${where}: variável inexistente ${v}`) })
  }
  m.objectives.forEach(o => {
    ;(o.requires || []).forEach(r => { if (!O.has(r)) errs.push(`objetivo ${o.id}: pré-requisito inexistente ${r}`) })
    if (o.slot && !S.has(o.slot)) errs.push(`objetivo ${o.id}: slot inexistente ${o.slot}`)
    if (o.exclusiveFrom && !S.has(o.exclusiveFrom)) errs.push(`objetivo ${o.id}: slot inexistente ${o.exclusiveFrom}`)
    if (o.mustMention && !S.has(o.mustMention)) errs.push(`objetivo ${o.id}: slot inexistente ${o.mustMention}`)
  })
  m.slots.forEach(s => { if (s.revealAfter && !O.has(s.revealAfter)) errs.push(`slot ${s.id}: objetivo inexistente ${s.revealAfter}`) })
  m.vars.forEach(v => { if (!(v.min <= v.start && v.start <= v.max) || v.maxStep <= 0) errs.push(`variável ${v.id}: faixa inválida`) })

  // cada objetivo pertence a exatamente uma fase
  const owner: Record<string, string> = {}
  m.phases.forEach(p => {
    p.objectives.forEach(o => { if (!O.has(o)) errs.push(`fase ${p.id}: objetivo inexistente ${o}`); else if (owner[o]) errs.push(`objetivo ${o} em duas fases`); else owner[o] = p.id })
    ;(p.cast || []).forEach(c => { if (!C.has(c)) errs.push(`fase ${p.id}: personagem inexistente ${c}`) })
    if (p.next && !P.has(p.next)) errs.push(`fase ${p.id}: próxima fase inexistente ${p.next}`)
    checkCond(`fase ${p.id}`, p.exit)
    // a saída precisa depender só de objetivos desta fase ou anteriores
  })
  m.objectives.forEach(o => { if (!owner[o.id]) errs.push(`objetivo ${o.id} fora de qualquer fase`) })
  m.endings.forEach(e => checkCond(`final ${e.id}`, e.when))

  // ciclos de pré-requisitos
  const seen: Record<string, 0 | 1 | 2> = {}
  const visit = (id: string, stack: string[]): void => {
    if (seen[id] === 2) return
    if (seen[id] === 1) { errs.push(`ciclo de pré-requisitos: ${[...stack, id].join(' → ')}`); return }
    seen[id] = 1
    ;(m.objectives.find(o => o.id === id)?.requires || []).forEach(r => visit(r, [...stack, id]))
    seen[id] = 2
  }
  m.objectives.forEach(o => visit(o.id, []))

  // pré-requisito não pode estar numa fase posterior
  const order = Object.fromEntries(m.phases.map((p, i) => [p.id, i]))
  m.objectives.forEach(o => (o.requires || []).forEach(r => { if (owner[r] && owner[o.id] && order[owner[r]] > order[owner[o.id]]) errs.push(`objetivo ${o.id} depende de ${r}, que está numa fase posterior`) }))
  // condição de saída de fase só pode exigir objetivos já alcançáveis até ela
  m.phases.forEach((p, i) => condRefs(p.exit).objs.forEach(o => { if (owner[o] && order[owner[o]] > i) errs.push(`fase ${p.id}: saída exige ${o}, de fase posterior`) }))

  if (!errs.length) errs.push(...pathProblems(m))
  return errs
}

/** Enumera o caminho de fases (como o scoring.js do H5P): toda fase precisa ser alcançável e o caminho precisa terminar. */
export function phasePath(m: MissionDef): string[] {
  const path: string[] = []
  let p: string | undefined = m.phases[0]?.id
  while (p && !path.includes(p)) { path.push(p); p = m.phases.find(x => x.id === p)!.next }
  return path
}
function pathProblems(m: MissionDef): string[] {
  const errs: string[] = []
  const path = phasePath(m)
  m.phases.forEach(p => { if (!path.includes(p.id)) errs.push(`fase inalcançável: ${p.id}`) })
  const last = m.phases.find(p => p.id === path[path.length - 1])
  if (last?.next) errs.push(`laço de fases em ${last.next}`)
  // existe final de sucesso alcançável se todos os objetivos forem cumpridos e o clima estiver no melhor ponto
  // (máximo; mínimo nas variáveis "ruins", como gasto ou distância entre as partes)
  const all = Object.fromEntries(m.objectives.map(o => [o.id, 1]))
  const best = Object.fromEntries(m.vars.map(v => [v.id, v.bad ? v.min : v.max]))
  const ok = m.endings.some(e => e.outcome === 'success' && condHolds(e.when, all, best, 3, m.maxTurns))
  if (!ok) errs.push('nenhum final de sucesso alcançável')
  return errs
}

export function condHolds(c: Cond, done: Record<string, number>, vars: Record<string, number>, rapport: number, turn: number): boolean {
  if (c.all && !c.all.every(o => done[o] != null)) return false
  if (c.any && !c.any.some(o => done[o] != null)) return false
  if (c.minTurn != null && turn < c.minTurn) return false
  if (c.rapport) { const [op, n] = c.rapport; if (op === '>=' ? rapport < n : rapport > n) return false }
  for (const [id, op, n] of c.vars || []) {
    const x = vars[id] ?? 0
    if (op === '>=' && x < n) return false
    if (op === '<=' && x > n) return false
    if (op === '==' && x !== n) return false
  }
  return true
}
