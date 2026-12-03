// W09 · Domínio por item a partir de evidências. Estado derivado e reconstruível do log (D-04).
import { label, step } from './bkt'
import { LEVELS, type Evidence, type ItemMastery, type Label, type Level } from './types'

export * from './types'
export { label, step, now as pNow } from './bkt'

/** Versão do snapshot: mudar quando a regra de cálculo mudar, para forçar recálculo a partir do log. */
export const SNAP_V = 1
export interface Snapshot { v: number; upTo: number; items: Record<string, ItemMastery> }

/** Acerto num nível alto é evidência fraca dos níveis abaixo (quem produz também recupera e reconhece). Erro não propaga. */
const IMPLIES: Partial<Record<Level, Level[]>> = { rcl: ['rec'], prd: ['rcl', 'rec'], trf: ['prd', 'rcl', 'rec'], ret: ['rcl'] }
const IMPLIED_W = 0.5

/** upTo = -1: nada aplicado ainda (evidências com t = 0 também contam). Evidências do mesmo evento compartilham t e chegam juntas. */
export const emptySnap = (): Snapshot => ({ v: SNAP_V, upTo: -1, items: {} })

function apply(s: Snapshot, e: Evidence) {
  const it = s.items[e.item] || (s.items[e.item] = { item: e.item, lv: {}, mods: [] })
  it.lv[e.level] = step(it.lv[e.level], e)
  if (e.ok) {
    for (const l of IMPLIES[e.level] || []) it.lv[l] = step(it.lv[l], { ...e, level: l, w: (e.w ?? 1) * IMPLIED_W })
    if (e.modality && !it.mods.includes(e.modality)) it.mods.push(e.modality)
  }
  s.upTo = Math.max(s.upTo, e.t)
}

/**
 * Constrói (ou atualiza) o snapshot. Pura e incremental: só aplica evidências com t > prev.upTo,
 * então build(todas) == build(depois, build(antes)) quando as evidências chegam em ordem de tempo.
 */
export function build(evs: Evidence[], prev?: Snapshot): Snapshot {
  const s: Snapshot = prev && prev.v === SNAP_V ? structuredClone(prev) : emptySnap()
  const from = s.upTo
  ;[...evs].filter(e => e.t > from).sort((a, b) => a.t - b.t || a.item.localeCompare(b.item)).forEach(e => apply(s, e))
  return s
}

/** Nível mais alto em que o item está dominado, ou null. */
export function topLevel(it: ItemMastery, t: number): Level | null {
  let best: Level | null = null
  for (const l of LEVELS) if (label(it.lv[l], l, t) === 'domina') best = l
  return best
}

/** Contagem por nível e rótulo, para o painel. Itens sem nenhuma observação num nível contam como "sem evidência" nele. */
export function summary(s: Snapshot, t: number, filter: (item: string) => boolean = () => true) {
  const out = Object.fromEntries(LEVELS.map(l => [l, { sem_evidencia: 0, incerto: 0, nao_sabe: 0, aprendendo: 0, domina: 0 } as Record<Label, number>])) as Record<Level, Record<Label, number>>
  for (const it of Object.values(s.items)) if (filter(it.item)) for (const l of LEVELS) out[l][label(it.lv[l], l, t)]++
  return out
}

/** Itens mais incertos num nível (para sondagem): muita dúvida primeiro, depois os mais antigos. */
export function uncertain(s: Snapshot, level: Level, t: number, n = 10) {
  return Object.values(s.items).filter(it => it.lv[level]?.n && label(it.lv[level], level, t) === 'incerto')
    .sort((a, b) => (a.lv[level]!.nEff - b.lv[level]!.nEff) || (a.lv[level]!.last - b.lv[level]!.last)).slice(0, n).map(it => it.item)
}
