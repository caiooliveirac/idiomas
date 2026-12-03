// I-103 · Frase de custo da retenção: "se quiser 90 % em vez de 85 %, +X % de revisões". Lê o resultado do simulador
// do W02 (schedule/simulate.ts), sem rodar nada de novo.
export interface LoadRow { ret: number; total7: number; total30: number; avgR: number }

const pc = (x: number) => Math.round(x * 100) + ' %'

/** Variação de carga em 30 dias entre duas retenções-alvo (null se faltar uma delas ou a base for zero). */
export function loadDelta(rows: LoadRow[], from: number, to: number) {
  const a = rows.find(r => Math.abs(r.ret - from) < 1e-9), b = rows.find(r => Math.abs(r.ret - to) < 1e-9)
  if (!a || !b || a.total30 <= 0) return null
  return { from, to, extra30: b.total30 - a.total30, pct30: (b.total30 - a.total30) / a.total30, perDay: (b.total30 - a.total30) / 30 }
}

/** Frases prontas para a tela, da retenção mais baixa para a mais alta, a partir da atual. */
export function loadSentences(rows: LoadRow[], current: number): string[] {
  const rets = [...rows].map(r => r.ret).sort((x, y) => x - y)
  const out: string[] = []
  for (let k = 1; k < rets.length; k++) {
    const d = loadDelta(rows, rets[k - 1], rets[k])
    if (!d) continue
    const sig = d.extra30 >= 0 ? '+' : '−'
    out.push(`Se quiser ${pc(d.to)} em vez de ${pc(d.from)}: ${sig}${Math.abs(Math.round(d.pct30 * 100))} % de revisões em 30 dias (${sig}${Math.abs(Math.round(d.perDay))} por dia).`)
  }
  const cur = rows.find(r => Math.abs(r.ret - current) < 1e-9)
  if (cur && Number.isFinite(cur.avgR)) out.push(`Com a meta atual (${pc(current)}), a lembrança prevista na hora da revisão é ${pc(cur.avgR)}.`)
  return out
}
