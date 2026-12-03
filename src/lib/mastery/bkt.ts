// W09 · BKT com esquecimento por nível de evidência, mais o estimador logitdec (LKT) como apoio.
// Base: pyBKT `fit/predict_onestep.py` (HMM de dois estados; chute e deslize por classe, variante multigs;
// esquecimento, opção `forgets`) e LKT `logitdec` (Pavlik et al.). Avaliação em ASSISTments: spec W09 §8.
import type { BktParams, Evidence, Label, Level, LevelState } from './types'

export const DAY = 864e5

/** Parâmetros por nível. Chute alto onde há opções (reconhecer), baixíssimo onde é preciso produzir. */
export const PARAMS: Record<Level, BktParams> = {
  rec: { prior: 0.3, learn: 0.2, guess: 0.25, slip: 0.1, forgetDay: 0.004 },
  rcl: { prior: 0.15, learn: 0.15, guess: 0.05, slip: 0.1, forgetDay: 0.008 },
  cmp: { prior: 0.25, learn: 0.15, guess: 0.15, slip: 0.1, forgetDay: 0.006 },
  prd: { prior: 0.1, learn: 0.12, guess: 0.02, slip: 0.15, forgetDay: 0.01 },
  trf: { prior: 0.05, learn: 0.1, guess: 0.01, slip: 0.15, forgetDay: 0.01 },
  ret: { prior: 0.1, learn: 0.1, guess: 0.05, slip: 0.1, forgetDay: 0.004 },
}

/** Decaimento do logitdec por observação (melhor valor na grade de ASSISTments) e meia-vida da evidência efetiva. */
export const LDEC = 0.8
const EVID_TAU_DAYS = 60

/** Probabilidade de saber depois de `days` sem prática: o esquecimento leva p em direção a zero. */
export const decay = (p: number, days: number, f: number) => (days > 0 ? p * Math.pow(1 - f, days) : p)

/** P(acerto) prevista antes da observação (emissão do HMM). */
export const pCorrect = (p: number, k: Pick<BktParams, 'guess' | 'slip'>) => p * (1 - k.slip) + (1 - p) * k.guess

/** Um passo do forward do BKT, idêntico ao do pyBKT quando f = 0 e w = 1: posterior pela observação, depois transição de aprendizagem. */
export function bktStep(p: number, ok: boolean, k: BktParams, w = 1) {
  const pc = pCorrect(p, k)
  const post = ok ? (p * (1 - k.slip)) / pc : (p * k.slip) / (1 - pc)
  const soft = p + w * (post - p)
  return soft + (1 - soft) * k.learn * w
}

/** logitdec do LKT: log((1 + Σ acertos·d^idade) / (1 + Σ erros·d^idade)). Positivo = histórico bom e recente. */
export const logitdec = (s: Pick<LevelState, 'cor' | 'inc'>) => Math.log(s.cor / s.inc)

/** Estado inicial sem evidência. */
export const fresh = (level: Level): LevelState => ({ p: PARAMS[level].prior, n: 0, nEff: 0, last: 0, cor: 1, inc: 1 })

/** Aplica uma evidência (função pura). Esquecimento conta o tempo desde a última observação. */
export function step(s: LevelState | undefined, ev: Evidence): LevelState {
  const k = PARAMS[ev.level], cur = s || fresh(ev.level), w = Math.max(0, Math.min(1, ev.w ?? 1))
  const days = cur.n ? Math.max(0, (ev.t - cur.last) / DAY) : 0
  const p0 = decay(cur.p, days, k.forgetDay)
  return {
    p: bktStep(p0, ev.ok, k, w),
    n: cur.n + 1,
    nEff: cur.nEff * Math.exp(-days / EVID_TAU_DAYS) + w,
    last: Math.max(cur.last, ev.t),
    cor: cur.cor * LDEC + (ev.ok ? w : 0),
    inc: cur.inc * LDEC + (ev.ok ? 0 : w),
  }
}

/** p e evidência efetiva "agora", com o esquecimento desde a última observação. */
export function now(s: LevelState | undefined, level: Level, t: number) {
  if (!s || !s.n) return { p: PARAMS[level].prior, nEff: 0 }
  const days = Math.max(0, (t - s.last) / DAY)
  return { p: decay(s.p, days, PARAMS[level].forgetDay), nEff: s.nEff * Math.exp(-days / EVID_TAU_DAYS) }
}

/** Rótulo honesto: sem evidência ≠ não sabe; pouca evidência = incerto; BKT e logitdec muito discordantes = incerto. */
export function label(s: LevelState | undefined, level: Level, t: number): Label {
  if (!s || !s.n) return 'sem_evidencia'
  const { p, nEff } = now(s, level, t)
  if (nEff < 1.5) return 'incerto'
  const lk = 1 / (1 + Math.exp(-(0.5 + 0.6 * logitdec(s))))   // estimador de apoio (parâmetros de ASSISTments)
  if (Math.abs(lk - p) > 0.45) return 'incerto'
  if (p < 0.35) return 'nao_sabe'
  if (p < 0.8) return 'aprendendo'
  return 'domina'
}
