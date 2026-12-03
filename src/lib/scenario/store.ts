// Persistência das missões no db do Artifact, sempre por idioma:
//   l-<lang>/scn/runs/<id>    sessão (MissionRun)
//   l-<lang>/scn/active       { runId } da sessão em andamento (retomada)
//   l-<lang>/scn/chars/<char> personagem persistente (nome, traços, relação, memória narrativa)
//   l-<lang>/scn/stats        usos de cada alvo e resultado por missão (diretor)
//   l-<lang>/scn/drafts/<id>  missão proposta por agente (W12, scenario.draft); só entra na biblioteca depois de aprovada
import * as db from '../store'
import type { CharacterState, MissionDef, MissionRun } from './types'
import { validateMission } from './validate'
import { MISSIONS } from '../../data/missions'

export interface ScnStats { uses: Record<string, number>; missions: Record<string, { n: number; best?: string; last?: string; lastAt?: number }> }
export interface Draft { id: string; mission: MissionDef; needsReview: boolean; created: number; from?: string }
export interface ScnData { drafts: Draft[]; active: MissionRun | null; chars: Record<string, CharacterState>; stats: ScnStats; runs: MissionRun[]; loaded: boolean }

const cache: Record<string, ScnData> = {}
const lp = (c: string, n: string) => `l-${c}/scn/${n}`
const RANK: Record<string, number> = { fail: 0, partial: 1, success: 2 }

export async function loadScn(code: string): Promise<ScnData> {
  if (cache[code]?.loaded) return cache[code]
  const [act, chars, stats, runs, drafts] = await Promise.all([
    db.get<{ runId: string }>(lp(code, 'active')), db.list<CharacterState>(lp(code, 'chars')),
    db.get<ScnStats>(lp(code, 'stats')), db.list<MissionRun>(lp(code, 'runs')),
    db.list<Draft>(lp(code, 'drafts')),
  ])
  const all = (runs || []).sort((a, b) => b.updated - a.updated)
  const d: ScnData = {
    active: act?.runId ? all.find(r => r.id === act.runId && r.status === 'active') || null : null,
    chars: Object.fromEntries((chars || []).map(c => [c.id, c])),
    stats: { uses: {}, missions: {}, ...(stats || {}) },
    runs: all.slice(0, 30), loaded: true,
    // revalida ao carregar: um rascunho que deixou de passar no validador (motor mudou) não aparece
    drafts: (drafts || []).filter(d => d?.mission && !MISSIONS.some(m => m.id === d.mission.id) && !validateMission(d.mission).length).sort((a, b) => b.created - a.created),
  }
  cache[code] = d
  return d
}
export const scn = (code: string) => cache[code]

export function saveRun(code: string, r: MissionRun, delay = 300) {
  const d = cache[code]; if (!d) return
  d.runs = [r, ...d.runs.filter(x => x.id !== r.id)].slice(0, 30)
  if (r.status === 'active') { d.active = r; db.put(lp(code, 'active'), { runId: r.id }) }
  else if (d.active?.id === r.id) { d.active = null; db.del(lp(code, 'active')) }
  db.put(lp(code, 'runs/' + r.id), r, delay)
}
export function saveChar(code: string, c: CharacterState) { const d = cache[code]; if (!d) return; d.chars[c.id] = c; db.put(lp(code, 'chars/' + c.id), c) }  // sem atraso: um turno por vez, e fechar o app logo depois não pode perder o personagem

/** Registra o fim da sessão nas estatísticas (usos de alvos e melhor resultado por missão). */
export function recordEnd(code: string, r: MissionRun, now = Date.now()) {
  const d = cache[code]; if (!d) return
  const s = d.stats
  Object.entries(r.targetUses).forEach(([t, q]) => { s.uses[t] = (s.uses[t] || 0) + q.length })
  const m = s.missions[r.mission] || (s.missions[r.mission] = { n: 0 })
  m.n++; m.last = r.ending; m.lastAt = now
  if (r.outcome && (m.best == null || RANK[r.outcome] > RANK[m.best])) m.best = r.outcome
  db.put(lp(code, 'stats'), s, 400)
}

/** Biblioteca do idioma: missões do app + rascunhos de agentes já aprovados. */
export const library = (code: string): MissionDef[] => [...MISSIONS, ...(cache[code]?.drafts || []).filter(d => !d.needsReview).map(d => d.mission)]
export const findMission = (code: string, id: string) => library(code).find(m => m.id === id)

export function approveDraft(code: string, id: string) {
  const d = cache[code]?.drafts.find(x => x.id === id); if (!d) return
  d.needsReview = false; db.put(lp(code, 'drafts/' + id), d)
}
export function deleteDraft(code: string, id: string) {
  const c = cache[code]; if (!c) return
  c.drafts = c.drafts.filter(x => x.id !== id); db.del(lp(code, 'drafts/' + id))
}
