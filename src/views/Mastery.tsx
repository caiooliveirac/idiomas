// W09 · Painel de domínio: grafo de construções (DAG) com o estado de cada uma, e misconceptions ativas.
// "Sem evidência" aparece neutro e tracejado; nunca vermelho (I-08).
import { L } from '../state'
import { byCode } from '../lib/languages'
import { today } from '../lib/text'
import { grammarGraph, layers, prereqsOf, secured, type Graph } from '../lib/mastery/prereq'
import { build, label, pNow, summary, LEVELS, LEVEL_PT, LABEL_PT, type Evidence, type Label, type Snapshot } from '../lib/mastery'
import { detect } from '../lib/mastery/misconceptions'
import { fromEvents, attempts, legacyCutoff, lastFailures } from '../lib/mastery/evidence'
import { firstTry } from '../lib/mastery/session'
import { readEvents, type LearningEvent } from '../lib/events'
import { useEffect, useState } from 'react'
import * as db from '../lib/store'
import { norm } from '../lib/text'

/** Snapshot de domínio de um idioma, reconstruído do log do W01 (D-04) e guardado em l-<lang>/meta/mastery como cache. */
interface Live { snap: Snapshot; evs: LearningEvent[]; at: number }
const cache: Record<string, Live> = {}
const loading: Record<string, Promise<Live> | undefined> = {}
export function computeMastery(code: string, evs: LearningEvent[]): Snapshot {
  const d = L(code), byId = new Map(d.cards.map(c => [c.id, c.lemma])), items = new Set(d.cards.map(c => 'w:' + norm(c.lemma)))
  const cut = legacyCutoff(evs)
  const legacy = legacyEvidence((d.prof.gapEx || []).filter(e => Date.parse(e.date + 'T12:00:00') < cut))
  return build([...legacy, ...fromEvents(evs, { lemmaOfCard: id => byId.get(id), isItem: i => items.has(i) })])
}
/** Cards para os vizinhos confundíveis: recência pela última falha no log; sem log, só conta quem está reaprendendo agora. */
export function cardsForNeighbors(cards: { id: string; lemma: string; lapses?: number; last?: number; state?: string }[], evs?: LearningEvent[]) {
  const lf = evs ? lastFailures(evs) : new Map<string, number>()
  return cards.map(c => ({ lemma: c.lemma, lapses: c.lapses, last: lf.get(c.id) ?? (c.state === 'relearning' ? c.last : undefined) }))
}
/** Hook: lê os eventos uma vez por minuto no máximo e devolve o snapshot (ou null enquanto carrega). */
export function useMastery(code: string): Live | null {
  const [, force] = useState(0)
  const fresh = cache[code] && Date.now() - cache[code].at < 60_000
  useEffect(() => {
    if (fresh || loading[code] || !L(code)) return
    loading[code] = readEvents(code).then(evs => {
      const live = { snap: computeMastery(code, evs), evs, at: Date.now() }
      cache[code] = live
      db.put(`l-${code}/meta/mastery`, { v: live.snap.v, upTo: live.snap.upTo, n: Object.keys(live.snap.items).length, items: live.snap.items }, 2000)
      return live
    }).catch(() => ({ snap: computeMastery(code, []), evs: [], at: Date.now() })).finally(() => { loading[code] = undefined; force(x => x + 1) }) as Promise<Live>
  }, [code, fresh])
  return cache[code] || null
}

const TONE: Record<Label, { fill: string; stroke: string; dash?: string; text: string }> = {
  sem_evidencia: { fill: 'transparent', stroke: 'var(--line2)', dash: '4 3', text: 'var(--muted)' },
  incerto: { fill: 'var(--c0)', stroke: 'var(--line2)', text: 'var(--ink)' },
  nao_sabe: { fill: 'color-mix(in srgb, var(--red) 12%, transparent)', stroke: 'var(--red)', text: 'var(--ink)' },
  aprendendo: { fill: 'var(--ysoft)', stroke: 'var(--y)', text: 'var(--ink)' },
  domina: { fill: 'color-mix(in srgb, var(--ok) 14%, transparent)', stroke: 'var(--ok)', text: 'var(--ink)' },
}

/** Evidência de construções que já existe sem o log do W01: cada erro do recast é uma falha em produzir. */
export function legacyEvidence(gapEx: { cat: string; date: string }[]): Evidence[] {
  return gapEx.filter(e => e?.cat && e.date).map((e, i) => ({ t: Date.parse(e.date + 'T12:00:00') + i, item: 'c:' + e.cat, level: 'prd' as const, ok: false, w: 0.5, modality: 'produzir' }))
  // w = 0,5: o recast só registra erros, não acertos (viés de seleção). Até o `used` do recast (W01) trazer evidência positiva,
  // duas falhas dão "incerto" e só um padrão repetido vira "não sabe ainda".
}

export function constructionState(snap: Snapshot, cat: string, now: number) {
  const s = snap.items['c:' + cat]?.lv.prd
  return { label: label(s, 'prd', now), p: pNow(s, 'prd', now).p, n: s?.n || 0 }
}

function GraphSvg({ g, st }: { g: Graph; st: (n: string) => ReturnType<typeof constructionState> }) {
  const ls = layers(g), W = 170, H = 46, gx = 22, gy = 40
  const cols = Math.max(...ls.map(l => l.length)), width = cols * (W + gx) - gx, height = ls.length * (H + gy) - gy
  const pos = new Map<string, { x: number; y: number }>()
  ls.forEach((l, r) => l.forEach((n, c) => pos.set(n, { x: c * (W + gx) + (width - (l.length * (W + gx) - gx)) / 2, y: r * (H + gy) })))
  return (
    <svg viewBox={`-2 -2 ${width + 4} ${height + 4}`} className="w-full h-auto" role="img" aria-label="Grafo de pré-requisitos das construções">
      <defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" fill="var(--line2)" /></marker></defs>
      {g.edges.map(e => { const a = pos.get(e.pre)!, b = pos.get(e.dep)!; return <line key={e.pre + e.dep} x1={a.x + W / 2} y1={a.y + H} x2={b.x + W / 2} y2={b.y - 2} stroke="var(--line2)" strokeWidth="1.3" markerEnd="url(#arr)" /> })}
      {g.nodes.map(n => { const p = pos.get(n)!, s = st(n), t = TONE[s.label]; return (
        <g key={n} transform={`translate(${p.x},${p.y})`}>
          <title>{`${n}: ${LABEL_PT[s.label]}${s.n ? ` (${s.n} evidências)` : ''}`}</title>
          <rect width={W} height={H} rx="9" fill={t.fill} stroke={t.stroke} strokeDasharray={t.dash} strokeWidth="1.4" />
          <text x={W / 2} y={19} textAnchor="middle" fontSize="12.5" fontWeight="600" fill={t.text}>{n}</text>
          <text x={W / 2} y={35} textAnchor="middle" fontSize="11" fill="var(--muted)">{LABEL_PT[s.label]}</text>
        </g>) })}
    </svg>
  )
}

export default function MasteryPanel({ code }: { code: string }) {
  const live = useMastery(code)
  const d = L(code); if (!d) return null
  const lang = byCode(code), now = Date.now(), g = grammarGraph(code)
  const snap = live?.snap || build(legacyEvidence(d.prof.gapEx || []))
  const words = summary(snap, now, i => i.startsWith('w:'))
  const ft = live ? firstTry(attempts(live.evs, id => d.cards.find(c => c.id === id)?.domain)) : {}
  const nWords = Object.keys(snap.items).filter(i => i.startsWith('w:')).length
  const st = (n: string) => constructionState(snap, n, now)
  const misc = detect(d.prof.gapEx || [], d.prof.interf, today(), snap, now, cardsForNeighbors(d.cards, live?.evs)).filter(m => m.state !== 'resolvida').slice(0, 4)
  // atacar primeiro: construção com erro cujo pré-requisito também está frágil
  const order = g.nodes.filter(n => st(n).n > 0).map(n => ({ n, weak: prereqsOf(g, n).filter(p => !secured({ mastery: st(p).p }) && st(p).n > 0) })).filter(x => x.weak.length)
  const anyEvidence = g.nodes.some(n => st(n).n > 0)
  return (
    <section className="mt-10" aria-labelledby="dom-h">
      <h2 id="dom-h" className="display text-[22px]">Domínio das construções</h2>
      <p className="text-sm text-muted mt-1 max-w-[75ch]">Cada caixa é uma construção de {lang.pt.toLowerCase()}; a seta aponta do pré-requisito para o que depende dele. Tracejado é <b className="font-semibold text-ink">sem evidência</b>, que não é o mesmo que não saber: só quer dizer que você ainda não produziu isso diante do app. Uma construção fica segura com maestria de 0,8 ou mais.</p>
      <div className="mt-4 max-[600px]:hidden"><GraphSvg g={g} st={st} /></div>
      <ol className="min-[601px]:hidden mt-4 list-none p-0 flex flex-col gap-3">
        {layers(g).map((l, i) => <li key={i}><div className="kicker mb-1">{i === 0 ? 'Base' : `Camada ${i + 1}`}</div><div className="flex flex-wrap gap-1.5">{l.map(n => { const s = st(n), t = TONE[s.label]; return <span key={n} className="chip" style={{ background: t.fill, border: '1px solid', borderColor: t.stroke, borderStyle: t.dash ? 'dashed' : 'solid', color: t.text }}>{n} · {LABEL_PT[s.label]}</span> })}</div></li>)}
      </ol>
      {!anyEvidence && <p className="text-sm text-muted mt-3">Ainda sem evidência de construções. Cada recast em Falar e escrever alimenta este grafo.</p>}
      {order.length > 0 && <p className="text-sm mt-3 border-l-2 border-y pl-3 py-1 max-w-[75ch]">Comece pela base: {order.slice(0, 2).map(o => `${o.n.toLowerCase()} depende de ${o.weak.map(w => w.toLowerCase()).join(' e ')}, que também está frágil`).join('; ')}.</p>}
      <div className="mt-8">
        <h3 className="font-semibold">Palavras por nível de evidência</h3>
        <p className="text-sm text-muted mt-1 max-w-[75ch]">Saber reconhecer não é saber produzir. Cada linha é um nível; a barra mostra{nWords ? ` quantas das ${nWords} palavras com histórico` : " as palavras com histórico"} em cada estado. Cinza tracejado é sem evidência naquele nível.</p>
        {nWords === 0 ? <p className="text-sm text-muted mt-2">{live ? 'Ainda sem revisões registradas no log. Elas aparecem aqui a partir da próxima sessão de cards.' : 'Lendo o histórico…'}</p> :
        <div className="mt-3 flex flex-col gap-2">{LEVELS.map(l => { const r = words[l], tot = Object.values(r).reduce((a, b) => a + b, 0) || 1; return (
          <div key={l} className="grid grid-cols-[11em_minmax(0,1fr)] max-[600px]:grid-cols-1 gap-x-3 gap-y-1 items-center text-sm">
            <span>{LEVEL_PT[l]}</span>
            <span className="flex h-4 rounded overflow-hidden border border-line" aria-label={(Object.keys(r) as Label[]).map(k => `${LABEL_PT[k]}: ${r[k]}`).join(', ')}>
              {(['domina', 'aprendendo', 'incerto', 'nao_sabe', 'sem_evidencia'] as Label[]).map(k => r[k] ? <i key={k} title={`${LABEL_PT[k]}: ${r[k]}`} style={{ width: `${r[k] / tot * 100}%`, background: k === 'sem_evidencia' ? 'repeating-linear-gradient(45deg, transparent 0 4px, var(--line) 4px 6px)' : TONE[k].stroke, opacity: k === 'incerto' ? .5 : .85 }} /> : null)}
            </span>
          </div>) })}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted mt-1">{(['domina', 'aprendendo', 'incerto', 'nao_sabe', 'sem_evidencia'] as Label[]).map(k => <span key={k} className="flex items-center gap-1.5"><i className="inline-block w-3 h-3 rounded-sm" style={{ background: k === 'sem_evidencia' ? 'repeating-linear-gradient(45deg, transparent 0 3px, var(--line2) 3px 5px)' : TONE[k].stroke, opacity: k === 'incerto' ? .5 : .85 }} />{LABEL_PT[k]}</span>)}</div>
        </div>}
        {Object.keys(ft).length > 0 && <div className="mt-5">
          <h3 className="font-semibold">Acerto na 1ª tentativa, por origem do card</h3>
          <p className="text-sm text-muted mt-1">Só a primeira resposta de cada card no dia, sem dica. É a medida mais honesta de domínio.</p>
          <div className="mt-2 flex flex-col">{Object.entries(ft).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => <div key={k} className="flex justify-between text-sm border-b border-line py-1.5"><span>{k}</span><span className="num">{Math.round(v.rate * 100)} % <span className="text-muted">de {v.n}</span></span></div>)}</div>
        </div>}
      </div>
      {misc.length > 0 && <div className="mt-6">
        <h3 className="font-semibold">Erros que se repetem</h3>
        <ul className="list-none p-0 mt-2 flex flex-col">{misc.map(m => (
          <li key={m.id} className="py-2.5 border-b border-line text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><b className="font-semibold font-read" style={{ fontFamily: lang.font }}>{m.title}</b><span className="tag">{m.state !== 'ativa' ? 'resolvendo' : m.n14 ? `${m.n14} em 14 dias` : `${m.n} no total`}</span></div>
            {m.examples[0] && !m.examples[0].fix && <div className="font-read mt-1" style={{ fontFamily: lang.font }}>{m.examples[0].orig}</div>}
            {m.examples[0]?.fix && <div className="font-read mt-1" style={{ fontFamily: lang.font }}><s className="text-red">{m.examples[0].orig}</s> → <b className="text-ok">{m.examples[0].fix}</b></div>}
            <p className="text-muted mt-1">{m.advice}</p>
          </li>))}</ul>
      </div>}
    </section>
  )
}
