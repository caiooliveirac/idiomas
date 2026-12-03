// W09 · Tipos do modelo de domínio. Spec: docs/specs/W09-dominio-diretor.md.

/** Níveis de evidência (GP §I-11): reconhece, recupera sem pista, compreende, produz, transfere, retém. */
export type Level = 'rec' | 'rcl' | 'cmp' | 'prd' | 'trf' | 'ret'
export const LEVELS: Level[] = ['rec', 'rcl', 'cmp', 'prd', 'trf', 'ret']
export const LEVEL_PT: Record<Level, string> = {
  rec: 'Reconhece', rcl: 'Recupera sem pista', cmp: 'Compreende em contexto', prd: 'Produz', trf: 'Transfere', ret: 'Retém',
}

/** Uma observação sobre um item num nível. `w` (0–1) é o peso: evidência fraca (ex.: palavra não marcada num texto) vale menos. */
export interface Evidence { t: number; item: string; level: Level; ok: boolean; w?: number; hints?: number; modality?: string }

/** Estado de um item num nível. p = P(sabe) pelo BKT; nEff = evidência efetiva com decaimento; cor/inc = somas decaídas do logitdec (LKT). */
export interface LevelState { p: number; n: number; nEff: number; last: number; cor: number; inc: number }

export interface ItemMastery { item: string; lv: Partial<Record<Level, LevelState>>; mods: string[] }

/** "Sem evidência" é diferente de "não sabe" (I-08). */
export type Label = 'sem_evidencia' | 'incerto' | 'nao_sabe' | 'aprendendo' | 'domina'
export const LABEL_PT: Record<Label, string> = {
  sem_evidencia: 'sem evidência', incerto: 'incerto', nao_sabe: 'não sabe ainda', aprendendo: 'aprendendo', domina: 'domina',
}

export interface BktParams { prior: number; learn: number; guess: number; slip: number; /** esquecimento por dia sem prática */ forgetDay: number }
