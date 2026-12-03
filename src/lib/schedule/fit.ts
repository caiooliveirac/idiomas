// Aceitar e desfazer pesos do otimizador (W02), com escopo por idioma ou global. Puro: muta só os objetos recebidos.
// Revisão P4 do #62 (achado do Codex): aceitar um ajuste global sobrescrevia global.fsrs sem guardar o anterior
// e escondia o "voltar", porque o botão dependia do ajuste do idioma.
import type { FsrsFit } from '../fsrs'

/** O que havia antes do último ajuste aceito neste idioma. Ausente = não havia. */
/** `applied`: `at` do ajuste global aceito aqui; o desfazer só mexe no global se ele ainda for esse (outro idioma pode ter aceitado um mais novo). */
export interface FitUndo { scope: 'lang' | 'global'; lang?: FsrsFit; global?: FsrsFit; applied?: string }
export interface FitProf { fsrs?: FsrsFit; fsrsUndo?: FitUndo; fsrsPrev?: FsrsFit }
export interface FitGlobal { fsrs?: FsrsFit }

/** Aplica o ajuste aceito. Devolve se o global mudou (para gravar). */
export function acceptFit(p: FitProf, g: FitGlobal, f: FsrsFit): boolean {
  p.fsrsUndo = { scope: f.scope, ...(p.fsrs ? { lang: p.fsrs } : {}), ...(g.fsrs ? { global: g.fsrs } : {}), ...(f.scope === 'global' ? { applied: f.at } : {}) }
  delete p.fsrsPrev
  if (f.scope === 'global') { g.fsrs = f; delete p.fsrs; return true }
  p.fsrs = f
  return false
}

/** Há o que desfazer? (ajuste guardado, formato antigo `fsrsPrev`, ou pesos personalizados para voltar ao padrão) */
export const canUndoFit = (p: FitProf, g: FitGlobal) => !!(p.fsrsUndo || p.fsrsPrev || p.fsrs || g.fsrs)
export const undoRestoresPrevious = (p: FitProf) => !!(p.fsrsUndo || p.fsrsPrev)

/** Volta ao estado anterior ao último ajuste; sem registro, volta ao padrão. Devolve se o global mudou. */
export function undoFit(p: FitProf, g: FitGlobal): boolean {
  const u: FitUndo | null = p.fsrsUndo ?? (p.fsrsPrev ? { scope: 'lang', lang: p.fsrsPrev } : null)
  delete p.fsrsUndo; delete p.fsrsPrev
  if (u) {
    if (u.lang) p.fsrs = u.lang; else delete p.fsrs
    if (u.scope !== 'global') return false
    if (g.fsrs?.at !== u.applied) return false   // global já trocado por ajuste mais novo: não apagar o trabalho de outro idioma
    if (u.global) g.fsrs = u.global; else delete g.fsrs
    return true
  }
  if (p.fsrs) { delete p.fsrs; return false }
  if (g.fsrs) { delete g.fsrs; return true }
  return false
}
