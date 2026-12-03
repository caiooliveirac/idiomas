// Diretor pedagógico (determinístico e explicável). Escolhe as construções-alvo da sessão a partir das
// lacunas medidas pelo recast (prof.gaps) e do quanto cada alvo já foi usado em missões anteriores.
// O Claude só recebe o pedido de criar oportunidades naturais; quem escolhe é o código (D-02).
import { levelIdx, type Level } from '../languages'
import type { MissionDef, TargetDef } from './types'

export interface Pick { target: TargetDef; why: string; score: number }

export function pickTargets(m: MissionDef, level: Level, gaps: Record<string, number>, uses: Record<string, number>, n = 2): Pick[] {
  const ok = m.targets.filter(t => !t.minLevel || levelIdx(level) >= levelIdx(t.minLevel))
  const pool = ok.length >= n ? ok : m.targets
  return pool.map((t, i) => {
    const g = t.cats.reduce((a, c) => a + (gaps[c] || 0), 0)
    const u = uses[t.id] || 0
    const s = Math.log2(1 + g) * 2 + 1 / (1 + u) - i * 0.001
    const why = g ? `seus erros de ${t.cats.filter(c => gaps[c]).join(', ')} (${g})` : u ? `usado ${u}× antes` : 'ainda não treinado em missão'
    return { target: t, why, score: s }
  }).sort((a, b) => b.score - a.score).slice(0, n)
}
