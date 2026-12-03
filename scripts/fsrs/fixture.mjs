// Gera src/lib/schedule/fsrs6.fixture.json a partir do ts-fsrs (referência oficial do FSRS-6).
// Uso (fora do app, não entra no bundle):
//   mkdir /tmp/fx && cd /tmp/fx && npm i ts-fsrs@5.4.2 && node <repo>/scripts/fsrs/fixture.mjs > <repo>/src/lib/schedule/fsrs6.fixture.json
// ts-fsrs 5.4.2 é a última versão cuja API raiz expõe FSRSAlgorithm com FSRS-6; o 6.x usa os mesmos pesos (models/fsrs-6).
import { createRequire } from 'node:module'
const require = createRequire(process.cwd() + '/')
const { FSRSAlgorithm, generatorParameters, default_w, computeDecayFactor } = require('ts-fsrs')
// Intervalo como no ts-fsrs 6 (models/fsrs-6 next_interval): s/factor·(ret^(1/decay)−1) sem o modificador arredondado do 5.x.
const ivl6 = (w, s, ret) => { const { decay, factor } = computeDecayFactor(w); return Math.max(Math.round((s / factor) * (Math.pow(ret, 1 / decay) - 1)), 1) }

const custom = [0.3, 1.1, 2.9, 10.5, 6.0, 0.7, 2.5, 0.02, 1.7, 0.2, 0.9, 1.6, 0.08, 0.3, 1.8, 0.5, 2.1, 0.4, 0.15, 0.1, 0.35]
// cada passo: [nota, dias desde a revisão anterior] (o primeiro t é ignorado)
const seqs = [
  [[3, 0], [3, 1], [3, 3], [3, 8], [3, 21], [3, 60]],
  [[1, 0], [1, 0], [3, 0], [3, 1], [2, 2], [3, 5], [4, 14]],
  [[4, 0], [3, 15], [1, 40], [3, 0], [3, 2], [3, 6]],
  [[2, 0], [2, 1], [1, 3], [2, 0], [3, 1], [3, 4], [3, 10], [1, 30], [3, 1]],
  [[3, 0], [4, 2], [4, 9], [4, 35], [2, 120], [3, 200]],
  [[1, 0], [3, 0], [3, 1], [3, 0], [3, 3], [1, 2], [1, 0], [3, 0], [3, 1]],
  [[3, 0], [3, 7], [3, 30], [3, 100], [3, 365], [3, 1000]],
  [[2, 0], [1, 0], [1, 0], [2, 0], [3, 0], [4, 1], [3, 50]],
]
const rets = [0.85, 0.9, 0.95]
const out = { source: 'ts-fsrs@5.4.2 FSRSAlgorithm (FSRS-6), enable_short_term=true', default_w: [...default_w], custom, cases: [] }
for (const [name, w] of [['default', [...default_w]], ['custom', custom]]) {
  const algo = new FSRSAlgorithm(generatorParameters({ w, enable_short_term: true, enable_fuzz: false }))
  seqs.forEach((seq, i) => {
    let st = null
    const steps = []
    seq.forEach(([g, t], k) => {
      const tt = k === 0 ? 0 : t
      const r = st ? algo.forgetting_curve(tt, st.stability) : null
      st = algo.next_state(st, tt, g)
      const ivl = {}
      for (const ret of rets) ivl[ret] = Math.min(36500, ivl6(w, st.stability, ret))
      steps.push({ g, t: tt, r, S: st.stability, D: st.difficulty, ivl })
    })
    out.cases.push({ name: `${name}-${i}`, w: name, steps })
  })
}
process.stdout.write(JSON.stringify(out, null, 1) + '\n')
