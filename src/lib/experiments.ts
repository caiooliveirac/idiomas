// Experimentos N-of-1 (W13): o Caio é o único sujeito, os itens são as unidades.
// Itens equivalentes (palavras novas do mesmo nível) são sorteados entre braços (modalidades de estudo),
// estudados no dia 0 e testados por evocação a 1, 7 e 30 dias. O resultado é por braço e por intervalo,
// com intervalo de confiança e o tempo gasto, para comparar competência por minuto (D-03).
// Não é afirmação de eficácia geral: vale para este aluno, este idioma e estes itens (ROADMAP W13).
// Dados: data/users/<uid>/l-<lang>/exp/<id> (um documento por experimento).

export type Arm = 'retrieval' | 'restudy' | 'output'
export const ARMS: Record<Arm, { pt: string; how: string; base: string }> = {
  retrieval: { pt: 'Recuperação', how: 'Vê o item uma vez e depois tenta lembrar duas vezes, digitando, com correção.', base: 'Efeito de teste (Roediger e Karpicke, 2006; Rowland, 2014)' },
  restudy: { pt: 'Releitura', how: 'Vê o item três vezes, sem tentar lembrar.', base: 'Controle clássico dos estudos de prática de recuperação' },
  output: { pt: 'Produção', how: 'Vê o item uma vez e escreve uma frase sua com ele.', base: 'Hipótese do output (Swain, 1985; 2005)' },
}
export const DELAYS = [1, 7, 30] as const
const DAY = 864e5

export interface ExpTest { delay: number; at: number; ok: boolean; ans: string; late: number; ms: number }
export interface ExpItem { id: string; w: string; pt: string; ex: string; exPt?: string; arm: Arm; studyMs: number; done: boolean; tests: ExpTest[]; out?: string }
export interface Experiment {
  id: string; lang: string; title: string; arms: Arm[]; delays: number[]; seed: number; v: 1
  created: number; studiedAt: number | null; items: ExpItem[]; notes?: string
  primary?: number   // desfecho principal pré-registrado (dias); padrão 7
  pos?: number       // passo do estudo do dia 0 já feito (retomar sem repetir exposições)
}

/** PRNG determinístico (mulberry32) para o sorteio ser reprodutível a partir da semente gravada. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/**
 * Sorteio balanceado: embaralha e distribui em rodízio, então os braços diferem em no máximo 1 item.
 * Os itens chegam ordenados por dificuldade (ex.: comprimento); o rodízio sobre blocos garante equilíbrio também nela.
 */
export function assign<T>(items: T[], arms: Arm[], seed: number): (T & { arm: Arm })[] {
  const r = rng(seed), k = arms.length, out: (T & { arm: Arm })[] = []
  for (let i = 0; i < items.length; i += k) {
    const block = items.slice(i, i + k), order = [...arms]
    for (let j = order.length - 1; j > 0; j--) { const x = Math.floor(r() * (j + 1)); [order[j], order[x]] = [order[x], order[j]] }
    block.forEach((it, j) => out.push({ ...it, arm: order[j] }))
  }
  return out
}

export function createExperiment(o: { lang: string; title: string; arms: Arm[]; items: { w: string; pt: string; ex: string; exPt?: string }[]; seed?: number; now?: number }): Experiment {
  const seed = o.seed ?? Math.floor(Math.random() * 2 ** 31), now = o.now ?? Date.now()
  const uniq = [...new Map(o.items.filter(x => x.w && x.pt).map(x => [x.w.trim().toLocaleLowerCase(), x])).values()]
  const sorted = uniq.sort((a, b) => [...a.w].length - [...b.w].length)
  const items = assign(sorted, o.arms, seed).map((x, i) => ({ id: 'i' + i, w: x.w.trim(), pt: x.pt.trim(), ex: x.ex.trim(), exPt: x.exPt, arm: x.arm, studyMs: 0, done: false, tests: [] as ExpTest[] }))
  return { id: 'x' + now.toString(36), lang: o.lang, title: o.title, arms: o.arms, delays: [...DELAYS], seed, v: 1, created: now, studiedAt: null, items }
}

/** Um teste fica aberto a partir do dia D e até a metade do intervalo seguinte (7 → até o dia 18), depois expira. */
export function testWindow(delay: number, delays: number[]): [number, number] {
  const i = delays.indexOf(delay), next = delays[i + 1]
  return [delay, next ? delay + Math.max(1, Math.floor((next - delay) / 2)) : delay * 1.5]
}

export function dueTests(e: Experiment, now = Date.now()): { delay: number; items: ExpItem[] } | null {
  if (!e.studiedAt) return null
  const age = (now - e.studiedAt) / DAY
  for (const d of e.delays) {
    const [a, b] = testWindow(d, e.delays)
    const todo = e.items.filter(it => it.done && !it.tests.some(t => t.delay === d))
    if (age >= a && age <= b && todo.length) return { delay: d, items: todo }
  }
  return null
}
export const nextTestAt = (e: Experiment, now = Date.now()): number | null => {
  if (!e.studiedAt) return null
  for (const d of e.delays) { const at = e.studiedAt + testWindow(d, e.delays)[0] * DAY; if (e.items.some(it => it.done && !it.tests.some(t => t.delay === d)) && at + (testWindow(d, e.delays)[1] - testWindow(d, e.delays)[0]) * DAY >= now) return at }
  return null
}
export const finished = (e: Experiment, now = Date.now()) => !!e.studiedAt && nextTestAt(e, now) == null

/** Normaliza para comparar respostas: minúsculas, sem pontuação, sem diacríticos latinos (acento esquecido não é esquecimento). */
export const fold = (s: string) => String(s).normalize('NFKC').toLocaleLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ً-ْـ]/g, '').replace(/[^\p{L}\p{N}]/gu, '')
export function lev(a: string, b: string) {
  const A = [...a], B = [...b], m = B.length
  let prev = Array.from({ length: m + 1 }, (_, j) => j)
  for (let i = 1; i <= A.length; i++) { const cur = [i]; for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1)); prev = cur }
  return prev[m]
}
/** Certo se igual após normalizar; com 6+ caracteres tolera um erro de digitação. Artigo opcional (der Hund = Hund). */
const ART = /^(der|die|das|den|dem|ein|eine|el|la|los|las|le|les|l'|il|lo|gli|un|una|une|een|het|de|en|ett|the|a|an)\s+/i
/** Certo se igual após normalizar; com 6+ caracteres tolera um erro de digitação. Artigo opcional dos dois lados (der Hund = Hund). */
export function checkAnswer(ans: string, target: string): boolean {
  const a = fold(ans), t = fold(target)
  if (!a) return false
  if (a === t) return true
  const a2 = fold(ans.trim().replace(ART, '')), t2 = fold(target.trim().replace(ART, ''))
  if (a2 && a2 === t2) return true
  return [...t2].length >= 6 && lev(a2, t2) <= 1
}

export function recordTest(e: Experiment, itemId: string, delay: number, ans: string, ms: number, now = Date.now(), override?: boolean): ExpTest {
  const it = e.items.find(x => x.id === itemId)!
  const t: ExpTest = { delay, at: now, ok: override ?? checkAnswer(ans, it.w), ans, late: e.studiedAt ? +((now - e.studiedAt) / DAY - delay).toFixed(2) : 0, ms }
  it.tests = [...it.tests.filter(x => x.delay !== delay), t]
  return t
}

/** Intervalo de Wilson 95 % para uma proporção. */
export function wilson(k: number, n: number, z = 1.96): [number, number] {
  if (!n) return [0, 1]
  const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
  return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)]
}

const lfact = (() => { const t = [0]; for (let i = 1; i <= 400; i++) t[i] = t[i - 1] + Math.log(i); return (n: number) => t[n] })()
/** Teste exato de Fisher bicaudal para 2×2 (acertos/erros × braço A/B). Com poucos itens é o certo; não é teste t. */
export function fisher(a: number, b: number, c: number, d: number): number {
  const n = a + b + c + d, r1 = a + b, c1 = a + c
  const p = (x: number) => Math.exp(lfact(r1) + lfact(n - r1) + lfact(c1) + lfact(n - c1) - lfact(n) - lfact(x) - lfact(r1 - x) - lfact(c1 - x) - lfact(n - r1 - c1 + x))
  const p0 = p(a); let s = 0
  for (let x = Math.max(0, c1 + r1 - n); x <= Math.min(r1, c1); x++) { const q = p(x); if (q <= p0 * (1 + 1e-7)) s += q }
  return Math.min(1, s)
}

export interface ArmResult { arm: Arm; n: number; studyMin: number; byDelay: { delay: number; k: number; n: number; p: number; ci: [number, number] }[]; perMin: number | null }
export interface ExpResult { arms: ArmResult[]; compare: { delay: number; a: Arm; b: Arm; diff: number; p: number }[]; verdict: string }

export function results(e: Experiment): ExpResult {
  const arms = e.arms.map(arm => {
    const its = e.items.filter(x => x.arm === arm && x.done)
    const studyMin = its.reduce((s, x) => s + x.studyMs, 0) / 6e4
    const byDelay = e.delays.map(delay => {
      const t = its.map(x => x.tests.find(y => y.delay === delay)).filter(Boolean) as ExpTest[]
      const k = t.filter(x => x.ok).length
      return { delay, k, n: t.length, p: t.length ? k / t.length : NaN, ci: wilson(k, t.length) }
    })
    const last = [...byDelay].reverse().find(x => x.n > 0)
    return { arm, n: its.length, studyMin, byDelay, perMin: last && studyMin > 0 ? last.k / studyMin : null }
  })
  const compare: ExpResult['compare'] = []
  for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) e.delays.forEach((delay, di) => {
    const A = arms[i].byDelay[di], B = arms[j].byDelay[di]
    if (A.n && B.n) compare.push({ delay, a: arms[i].arm, b: arms[j].arm, diff: A.p - B.p, p: fisher(A.k, A.n - A.k, B.k, B.n - B.k) })
  })
  // veredito só no desfecho principal pré-registrado (E01: 7 dias); 1 e 30 dias são secundários
  const prim = e.primary ?? (e.delays.includes(7) ? 7 : e.delays[e.delays.length - 1])
  const fin = compare.filter(c => c.delay === prim)
  const sig = fin.find(c => c.p < 0.05)
  const verdict = !compare.length ? 'Ainda sem testes suficientes.'
    : !fin.length ? `Aguardando o desfecho principal (teste de ${prim} dias). Os testes já feitos são secundários.`
    : sig ? `No desfecho principal (${prim} dias), ${ARMS[sig.diff > 0 ? sig.a : sig.b].pt} lembrou ${Math.round(Math.abs(sig.diff) * 100)} pontos a mais (p = ${sig.p.toFixed(3)}). Vale para você e para estes itens.`
      : `Sem diferença clara no desfecho principal (${prim} dias; p ≥ 0,05). Com ${e.items.length} itens, só diferenças grandes aparecem; repita o protocolo com itens novos antes de concluir.`
  return { arms, compare, verdict }
}

/** Relatório em Markdown para colar em docs/experiments/ (o protocolo fica junto do resultado). */
export function reportMd(e: Experiment, langName: string): string {
  const r = results(e), pc = (x: number) => Number.isNaN(x) ? '–' : Math.round(x * 100) + '%'
  const head = `| Braço | Itens | Estudo (min) | ${e.delays.map(d => `${d} d`).join(' | ')} | Retidos/min |\n|---|---|---|${e.delays.map(() => '---').join('|')}|---|`
  const rows = r.arms.map(a => `| ${ARMS[a.arm].pt} | ${a.n} | ${a.studyMin.toFixed(1)} | ${a.byDelay.map(b => `${pc(b.p)} (${b.k}/${b.n}; IC ${pc(b.ci[0])}–${pc(b.ci[1])})`).join(' | ')} | ${a.perMin == null ? '–' : a.perMin.toFixed(2)} |`).join('\n')
  return `# ${e.title}\n\nIdioma: ${langName} · criado em ${new Date(e.created).toISOString().slice(0, 10)} · semente ${e.seed} · ${e.items.length} itens\n\n## Protocolo\n${e.arms.map(a => `- **${ARMS[a].pt}**: ${ARMS[a].how} (${ARMS[a].base})`).join('\n')}\n- Teste: ver a tradução e a frase com lacuna, digitar a palavra. Acento esquecido não conta como erro; 1 erro de digitação tolerado em palavras de 6+ letras.\n- Intervalos: ${e.delays.join(', ')} dias após o estudo.\n\n## Resultado\n${head}\n${rows}\n\n${r.verdict}\n\n## Comparações (Fisher exato)\n${r.compare.map(c => `- ${c.delay} d: ${ARMS[c.a].pt} − ${ARMS[c.b].pt} = ${Math.round(c.diff * 100)} pontos, p = ${c.p.toFixed(3)}`).join('\n') || '- ainda sem dados'}\n`
}
