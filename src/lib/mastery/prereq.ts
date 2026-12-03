// W09 · Grafo de pré-requisitos em DAG (I-14, I-92 do Meta).
// [INSPIRADO EM: Armin, https://github.com/ansanabria/armin, MIT] — `packages/core/src/prereq-graph.ts` (índice de
// adjacência, recusa de aresta que cria ciclo) e `scheduler.ts:isPrereqSecured` (dependente travado até todo
// pré-requisito estar em revisão com estabilidade ≥ piso). [MELHORIA] o Armin só diz "criaria um ciclo"; aqui
// devolvemos o caminho do ciclo, e o desbloqueio aceita também maestria ≥ 0,8 do modelo de domínio do W09.
// Nós são construções (categorias de erro do recast) e funções comunicativas; não exige banco de grafos.

export interface Edge { pre: string; dep: string }
export interface Graph { nodes: string[]; edges: Edge[] }
export interface Index { adj: Map<string, string[]>; keys: Set<string> }

export const index = (edges: Edge[]): Index => {
  const ix: Index = { adj: new Map(), keys: new Set() }
  edges.forEach(e => addTo(ix, e))
  return ix
}
const addTo = (ix: Index, e: Edge) => { ix.keys.add(e.pre + '->' + e.dep); ix.adj.set(e.pre, [...(ix.adj.get(e.pre) || []), e.dep]) }

/** Caminho dep → … → pre já existente (então pre → dep fecharia um ciclo), ou null. */
export function pathBetween(ix: Index, from: string, to: string): string[] | null {
  const prev = new Map<string, string | null>([[from, null]]), queue = [from]
  while (queue.length) {
    const n = queue.shift()!
    if (n === to) { const p = [n]; let c = prev.get(n); while (c != null) { p.unshift(c); c = prev.get(c) } return p }
    for (const m of ix.adj.get(n) || []) if (!prev.has(m)) { prev.set(m, n); queue.push(m) }
  }
  return null
}

/** Tenta acrescentar a aresta; se criar ciclo, devolve o ciclo completo (ex.: ['a','b','c','a']). */
export function addEdge(g: Graph, e: Edge): { ok: true; g: Graph } | { ok: false; reason: string; cycle?: string[] } {
  if (e.pre === e.dep) return { ok: false, reason: `“${e.pre}” não pode ser pré-requisito de si mesmo.`, cycle: [e.pre, e.pre] }
  const ix = index(g.edges)
  if (ix.keys.has(e.pre + '->' + e.dep)) return { ok: true, g }
  const back = pathBetween(ix, e.dep, e.pre)
  if (back) return { ok: false, reason: `Criaria um ciclo: ${[...back, e.dep].join(' → ')}.`, cycle: [...back, e.dep] }
  return { ok: true, g: { nodes: [...new Set([...g.nodes, e.pre, e.dep])], edges: [...g.edges, e] } }
}

/** Valida o grafo inteiro: primeiro ciclo encontrado (com o caminho) ou ok. */
export function validate(g: Graph): { ok: true } | { ok: false; cycle: string[] } {
  const ix = index(g.edges), color = new Map<string, 0 | 1 | 2>(), stack: string[] = []
  let found: string[] | null = null
  const visit = (n: string): boolean => {
    color.set(n, 1); stack.push(n)
    for (const m of ix.adj.get(n) || []) {
      if (color.get(m) === 1) { found = [...stack.slice(stack.indexOf(m)), m]; return true }
      if (!color.get(m) && visit(m)) return true
    }
    stack.pop(); color.set(n, 2); return false
  }
  for (const n of [...new Set([...g.nodes, ...g.edges.flatMap(e => [e.pre, e.dep])])]) if (!color.get(n) && visit(n)) return { ok: false, cycle: found! }
  return { ok: true }
}

export const prereqsOf = (g: Graph, n: string) => g.edges.filter(e => e.dep === n).map(e => e.pre)

/** Camadas para o desenho: camada 0 = sem pré-requisito; cada nó fica uma camada abaixo do seu pré-requisito mais fundo. */
export function layers(g: Graph): string[][] {
  const depth = new Map<string, number>(), memo = (n: string, seen = new Set<string>()): number => {
    if (depth.has(n)) return depth.get(n)!
    if (seen.has(n)) return 0
    seen.add(n)
    const d = Math.max(-1, ...prereqsOf(g, n).map(p => memo(p, seen))) + 1
    depth.set(n, d); return d
  }
  g.nodes.forEach(n => memo(n))
  const out: string[][] = []
  g.nodes.forEach(n => { const d = depth.get(n)!; (out[d] ||= []).push(n) })
  return out.map(l => l || [])
}

/** Estado de um nó para o desbloqueio: maestria (0–1, do modelo de domínio) e/ou estabilidade FSRS em dias. */
export interface NodeState { mastery?: number; stability?: number; review?: boolean }
export const SECURE = { mastery: 0.8, stabilityDays: 7 }
export const secured = (s: NodeState | undefined) => !!s && ((s.mastery ?? 0) >= SECURE.mastery || (!!s.review && (s.stability ?? 0) >= SECURE.stabilityDays))

/** Nó liberado quando todos os pré-requisitos estão seguros. Devolve também quais faltam (para explicar na UI). */
export function unlocked(g: Graph, n: string, st: (n: string) => NodeState | undefined) {
  const missing = prereqsOf(g, n).filter(p => !secured(st(p)))
  return { ok: missing.length === 0, missing }
}

// ---------- grafo padrão de construções por idioma ----------
/** Traços gramaticais que existem em cada idioma do portfólio (para não pedir "caso" em japonês nem "gênero" em turco). */
const CASES = new Set(['de', 'ru', 'pl', 'cs', 'sr', 'fi', 'hu', 'el', 'tr', 'ar'])
const NO_GENDER = new Set(['ja', 'ko', 'zh', 'tr', 'fi', 'hu', 'vi', 'th', 'id', 'en'])
const NO_CONJ = new Set(['zh', 'vi', 'th', 'id'])
const NO_AGREE = new Set(['ja', 'ko', 'zh', 'vi', 'th', 'id'])

/** Grafo de construções (as categorias de erro do recast) adaptado ao idioma. Sem ciclos por construção (testado). */
export function grammarGraph(lang: string): Graph {
  let g: Graph = { nodes: ['Ordem das palavras', 'Escolha de palavra', 'Preposição/Partícula', 'Conectivo', 'Colocação', 'Registro', 'Ortografia/Escrita', 'Tempo/Aspecto'], edges: [] }
  const add = (pre: string, dep: string) => { const r = addEdge(g, { pre, dep }); if (r.ok) g = r.g }
  if (!NO_GENDER.has(lang)) { add('Gênero/Artigo', 'Concordância') }
  if (CASES.has(lang)) { add(NO_GENDER.has(lang) ? 'Escolha de palavra' : 'Gênero/Artigo', 'Caso/Declinação'); add('Caso/Declinação', 'Preposição/Partícula'); if (!NO_GENDER.has(lang)) add('Caso/Declinação', 'Concordância') }
  if (!NO_CONJ.has(lang)) { add('Conjugação', 'Tempo/Aspecto'); if (!NO_AGREE.has(lang)) add('Conjugação', 'Concordância') }
  add('Ordem das palavras', 'Conectivo')
  add('Escolha de palavra', 'Colocação')
  add('Colocação', 'Registro')
  return g
}

/** Ordena misconceptions de construção pela profundidade no grafo: a base primeiro (o diretor pega a primeira com n14 ≥ 3). */
export function byPrereq<T extends { id: string; n14: number }>(xs: T[], g: Graph): T[] {
  const depth = new Map<string, number>(); layers(g).forEach((l, i) => l.forEach(n => depth.set(n, i)))
  const d = (x: T) => { const cat = x.id.startsWith('gen:') ? x.id.slice(4) : null; return cat && depth.has(cat) ? depth.get(cat)! : 0 }   // confusão lexical e interferência não têm pré-requisito
  return [...xs].sort((a, b) => d(a) - d(b) || b.n14 - a.n14)
}
