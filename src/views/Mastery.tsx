// W09 · Painel de domínio: grafo de construções (DAG) com o estado de cada uma, e misconceptions ativas.
// "Sem evidência" aparece neutro e tracejado; nunca vermelho (I-08).
import { L } from '../state'
import { byCode } from '../lib/languages'
import { today } from '../lib/text'
import { grammarGraph, layers, prereqsOf, secured, type Graph } from '../lib/mastery/prereq'
import { build, label, pNow, LABEL_PT, type Evidence, type Label, type Snapshot } from '../lib/mastery'
import { detect } from '../lib/mastery/misconceptions'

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
  const d = L(code); if (!d) return null
  const lang = byCode(code), now = Date.now(), g = grammarGraph(code)
  const snap = build(legacyEvidence(d.prof.gapEx || []))
  const st = (n: string) => constructionState(snap, n, now)
  const misc = detect(d.prof.gapEx || [], d.prof.interf, today(), snap, now, d.cards.map(c => ({ lemma: c.lemma, lapses: c.lapses, last: c.last }))).filter(m => m.state !== 'resolvida').slice(0, 4)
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
