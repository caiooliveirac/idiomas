// W15 · Ponte entre o snapshot de domínio (calculado na tela a partir do log, W09) e quem precisa dele fora das
// telas: a fila de cards (pré-requisitos), o resumo do agente (grafo) e o formato contrastivo. Sem React.
import { build, label, pNow, type Evidence, type Label, type Snapshot } from './index'

const snaps: Record<string, Snapshot> = {}
/** Guarda o último snapshot reconstruído do log para o idioma (chamado por useMastery). */
export const setSnap = (code: string, s: Snapshot) => { snaps[code] = s }
export const getSnap = (code: string): Snapshot | undefined => snaps[code]

/** Evidência de construções que já existe sem o log do W01: cada erro do recast é uma falha em produzir. */
export function legacyEvidence(gapEx: { cat: string; date: string }[]): Evidence[] {
  return gapEx.filter(e => e?.cat && e.date).map((e, i) => ({ t: Date.parse(e.date + 'T12:00:00') + i, item: 'c:' + e.cat, level: 'prd' as const, ok: false, w: 0.5, modality: 'produzir' }))
  // w = 0,5: o recast só registra erros, não acertos (viés de seleção). Até o `used` do recast (W01) trazer evidência positiva,
  // duas falhas dão "incerto" e só um padrão repetido vira "não sabe ainda".
}

/** Snapshot do idioma: o do log se já foi lido nesta sessão; senão só os erros do recast (gapEx). */
export const snapFor = (code: string, gapEx: { cat: string; date: string }[] = []): Snapshot => snaps[code] || build(legacyEvidence(gapEx))

export interface ConstructionState { label: Label; p: number; n: number }
export function constructionState(snap: Snapshot, cat: string, now: number): ConstructionState {
  const s = snap.items['c:' + cat]?.lv.prd
  return { label: label(s, 'prd', now), p: pNow(s, 'prd', now).p, n: s?.n || 0 }
}
