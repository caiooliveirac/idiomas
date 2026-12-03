import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { app, L, bump, day, saveDay, saveProf, type VocabTest } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { vocabTestPrompt } from '../lib/prompts'
import { sentences, tokenize, norm, wordDiff, today, countWords } from '../lib/text'
import { speak, stopSpeaking, canSpeak } from '../lib/claude'
import { useAsk, useCaps, Empty } from '../ui'

type Mode = 'ditado' | 'shadowing' | 'vocab'

/** Frases para treinar: da leitura aberta, das leituras recentes guardadas no cards e das frentes dos cards (mais frágeis primeiro). */
function pool(code: string) {
  const d = L(code), out: { t: string; src: string }[] = []
  const ok = (s: string) => { const n = countWords(s, code); return n >= 3 && n <= 22 }
  d.cur?.paragraphs.flatMap(p => sentences(p, code)).filter(ok).forEach(t => out.push({ t, src: d.cur!.title }))
  ;[...d.cards].sort((a, b) => (a.S || 0) - (b.S || 0)).slice(0, 40).forEach(c => { const t = String(c.front || '').replace(/\*\*/g, '').trim(); if (ok(t)) out.push({ t, src: 'card: ' + c.lemma }) })
  const seen = new Set<string>()
  return out.filter(x => !seen.has(x.t) && seen.add(x.t))
}

const words = (s: string, code: string) => tokenize(s, code).filter(t => t.word).map(t => norm(t.t)).filter(Boolean).join(' ')

export function score(target: string, got: string, code: string) {
  const diff = wordDiff(words(target, code), words(got, code))
  const n = diff.filter(x => x.op !== 'ins').length || 1
  return { diff, pct: diff.filter(x => x.op === 'eq').length / n }
}

export function Diff({ diff }: { diff: { t: string; op: string }[] }) {
  return <p className="font-read text-[19px] leading-[1.9]">{diff.map((x, i) => <span key={i} className={'mr-1.5 rounded px-0.5 ' + (x.op === 'del' ? 'bg-ysoft underline decoration-2 decoration-[var(--ok)]' : x.op === 'ins' ? 'line-through decoration-2 text-red' : '')} title={x.op === 'del' ? 'faltou ou estava diferente' : x.op === 'ins' ? 'não estava no áudio' : ''}>{x.t}</span>)}</p>
}

function useDrill(code: string) {
  const list = useMemo(() => pool(code), [code])
  const [i, setI] = useState(0)
  const cur = list[i % Math.max(1, list.length)]
  const log = () => { const dd = day(); dd.drills = (dd.drills || 0) + 1; saveDay() }
  return { list, i, cur, next: () => setI(x => x + 1), log }
}

function PlayBar({ text, code, slow, setSlow }: { text: string; code: string; slow: boolean; setSlow: (b: boolean) => void }) {
  const caps = useCaps()
  const [on, setOn] = useState(false)
  if (!canSpeak()) return <p className="text-sm text-muted">A voz só funciona com a página aberta no claude.ai.</p>
  return <div className="flex flex-wrap gap-2 items-center">
    <button className="btn y" onClick={async () => { if (on) { stopSpeaking(); setOn(false); return } setOn(true); await speak([{ text }], code, slow ? 0.75 : 1).catch(() => {}); setOn(false) }}>{on ? '■ Parar' : '▶ Ouvir a frase'}</button>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={slow} onChange={e => setSlow(e.target.checked)} /> devagar</label>
  </div>
}

function Dictation({ code }: { code: string }) {
  const lang = byCode(code), lv = L(code).prof.level
  const { list, i, cur, next, log } = useDrill(code)
  const [typed, setTyped] = useState('')
  const [res, setRes] = useState<null | ReturnType<typeof score>>(null)
  const [slow, setSlow] = useState(isBeginner(lv))
  const [hist, setHist] = useState<number[]>([])
  if (!cur) return <Empty title="Sem frases para o ditado">Abra uma leitura ou crie alguns cards: as frases vêm de lá, sempre no seu nível.</Empty>
  const check = () => { const r = score(cur.t, typed, code); setRes(r); setHist(h => [...h, r.pct]); log() }
  return <div className="flex flex-col gap-3" lang={code}>
    <div className="text-sm text-muted" lang="pt">Frase {i % list.length + 1} de {list.length} · {cur.src}{hist.length > 0 && ` · média ${Math.round(100 * hist.reduce((a, b) => a + b, 0) / hist.length)}%`}</div>
    <PlayBar text={cur.t} code={code} slow={slow} setSlow={setSlow} />
    <textarea className="input font-read text-[18px]" rows={3} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} value={typed} disabled={!!res} onChange={e => setTyped(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!res && typed.trim()) check() } }} placeholder="Escreva o que ouviu…" />
    {!res ? <div><button className="btn" disabled={!typed.trim()} onClick={check}>Conferir</button></div> : <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="panel !bg-bg" lang="pt">
      <div className="flex justify-between items-baseline gap-2"><b>Comparação palavra por palavra</b><span className="display num text-[32px]" style={{ color: res.pct >= .9 ? 'var(--ok)' : res.pct < .6 ? 'var(--red)' : undefined }}>{Math.round(res.pct * 100)}%</span></div>
      <Diff diff={res.diff} />
      <p className="text-sm text-muted">Sublinhado: palavra do áudio que faltou ou veio diferente. Riscado: palavra que não estava no áudio.</p>
      <p className="font-read text-[18px] mt-2" style={{ fontFamily: lang.font }} lang={code}>{cur.t}</p>
      <button className="btn mt-3" onClick={() => { setTyped(''); setRes(null); next() }}>Próxima frase</button>
    </motion.div>}
  </div>
}

function Shadowing({ code }: { code: string }) {
  const caps = useCaps(), lang = byCode(code), lv = L(code).prof.level
  const { list, i, cur, next, log } = useDrill(code)
  const [slow, setSlow] = useState(isBeginner(lv))
  const [see, setSee] = useState(true)
  const [rec, setRec] = useState(false)
  const [said, setSaid] = useState('')
  const [res, setRes] = useState<null | ReturnType<typeof score>>(null)
  const acc = useRef('')
  useEffect(() => {
    const dd = caps.dict; if (!dd || !rec) return
    const u1 = dd.onPartial?.(({ text }: any) => setSaid((acc.current + ' ' + text).trim()))
    const u2 = dd.onFinal?.(({ text }: any) => { acc.current = (acc.current + ' ' + text).trim(); setSaid(acc.current) })
    const u3 = dd.onState?.(({ state }: any) => { if (state === 'idle') { setRec(false); if (acc.current) { setRes(score(cur.t, acc.current, code)); log() } } })
    return () => { u1?.(); u2?.(); u3?.() }
  }, [caps.dict, rec, cur?.t])
  if (!cur) return <Empty title="Sem frases para repetir">Abra uma leitura ou crie alguns cards: as frases vêm de lá.</Empty>
  const start = () => { acc.current = ''; setSaid(''); setRes(null); setRec(true); caps.dict.start({ language: code }).catch(() => setRec(false)) }
  return <div className="flex flex-col gap-3">
    <div className="text-sm text-muted">Frase {i % list.length + 1} de {list.length} · {cur.src}</div>
    <p className="text-sm">Ouça, repita em voz alta logo em seguida imitando ritmo e entonação, e compare. Comece vendo o texto; quando ficar fácil, esconda.</p>
    <div className="flex flex-wrap gap-2 items-center"><PlayBar text={cur.t} code={code} slow={slow} setSlow={setSlow} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={see} onChange={e => setSee(e.target.checked)} /> ver o texto</label></div>
    {see && <p className="font-read text-[21px]" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} lang={code}>{cur.t}</p>}
    {caps.dict ? <div className="flex flex-wrap gap-2 items-center">
      <button className={'btn ' + (rec ? '' : 'ghost')} style={rec ? { background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' } : undefined} onClick={() => rec ? caps.dict.stop().catch(() => {}) : start()}>{rec ? '■ Terminei' : '● Repetir agora'}</button>
      {said && <span className="font-read text-muted" style={{ fontFamily: lang.font }} lang={code}>{said}</span>}
    </div> : <div className="flex flex-wrap gap-2">{['Travei', 'Quase', 'Saiu natural'].map((t, k) => <button key={t} className="btn ghost" onClick={() => { setRes({ diff: [], pct: [0.4, 0.75, 1][k] }); log() }}>{t}</button>)}<span className="text-sm text-muted self-center">Sem microfone aqui: avalie você mesmo.</span></div>}
    {res && <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="panel !bg-bg">
      <div className="flex justify-between items-baseline gap-2"><b>O reconhecimento de voz entendeu</b><span className="display num text-[32px]" style={{ color: res.pct >= .9 ? 'var(--ok)' : res.pct < .6 ? 'var(--red)' : undefined }}>{Math.round(res.pct * 100)}%</span></div>
      {res.diff.length > 0 && <Diff diff={res.diff} />}
      <p className="text-sm text-muted">Palavras sublinhadas não foram reconhecidas: costumam ser as de pronúncia mais distante do alvo. Ouça de novo só essa parte e repita.</p>
      <div className="flex gap-2 mt-3"><button className="btn ghost" onClick={() => setRes(null)}>Repetir esta</button><button className="btn" onClick={() => { setRes(null); setSaid(''); next() }}>Próxima frase</button></div>
    </motion.div>}
  </div>
}

/** Estimativa por faixa: acertos corrigidos pela taxa de falso alarme nas pseudopalavras, (h − f) / (1 − f). */
export function scoreVocab(t: { bands: { band: number; words: string[] }[]; pseudo: string[] }, yes: Set<string>): VocabTest {
  const fa = t.pseudo.filter(w => yes.has('p:' + w)).length / Math.max(1, t.pseudo.length)
  const bands = t.bands.map(b => { const hit = b.words.filter(w => yes.has(b.band + ':' + w)).length / Math.max(1, b.words.length); return { band: b.band, hit, adj: fa >= 1 ? 0 : Math.max(0, (hit - fa) / (1 - fa)) } })
  return { date: today(), fa, bands, est: Math.round(bands.reduce((s, b) => s + b.adj * 1000, 0) / 50) * 50 }
}

export function VocabBars({ t }: { t: VocabTest }) {
  return <div className="flex flex-col gap-2">
    {t.bands.map(b => <div key={b.band} className="grid grid-cols-[7.5em_minmax(0,1fr)_3em] items-center gap-2 text-sm">
      <span className="text-muted whitespace-nowrap">{b.band === 1000 ? '1–1.000' : `${(b.band - 999).toLocaleString('pt-BR')}–${b.band.toLocaleString('pt-BR')}`}</span>
      <div className="h-3 bg-c0 rounded-md overflow-hidden"><motion.div className="h-full rounded-md" style={{ background: b.adj >= .8 ? 'var(--ok)' : b.adj < .5 ? 'var(--red)' : 'var(--ink)' }} initial={{ width: 0 }} animate={{ width: `${Math.round(b.adj * 100)}%` }} /></div>
      <span className="num text-right">{Math.round(b.adj * 100)}%</span>
    </div>)}
  </div>
}

export const vocabNote = (est: number) => est < 1500 ? 'Base ainda estreita: priorize as 2.000 palavras mais frequentes, que cobrem cerca de 80% de qualquer texto.'
  : est < 3000 ? 'Faixa típica de A2 a B1. Com cerca de 3.000 famílias de palavras você entende ~95% do que se fala em séries e vídeos (Webb e Rodgers, 2009).'
  : est < 4500 ? 'Faixa de B1 a B2: já passa das ~3.000 famílias que cobrem 95% de séries e vídeos. Para 98% (escuta confortável sem legenda) a meta é 6.000 a 7.000 (Nation, 2006).'
  : 'Faixa de B2 a C1 nas 5.000 primeiras. O ganho agora vem do vocabulário técnico do seu domínio e de muita escuta extensa.'

function VocabMeter({ code }: { code: string }) {
  const caps = useCaps(), ask = useAsk(), lang = byCode(code), p = L(code).prof
  const [t, setT] = useState<any>(null)
  const [items, setItems] = useState<{ w: string; k: string }[]>([])
  const [k, setK] = useState(0)
  const [yes] = useState(() => new Set<string>())
  const [res, setRes] = useState<VocabTest | null>(null)
  async function startTest() {
    const j = await ask.run<any>(vocabTestPrompt(code, Date.now() % 997))
    if (!j?.bands?.length || !j?.pseudo?.length) return
    const it = [...j.bands.flatMap((b: any) => (b.words || []).map((w: string) => ({ w, k: b.band + ':' + w }))), ...j.pseudo.map((w: string) => ({ w, k: 'p:' + w }))]
    for (let i = it.length - 1; i > 0; i--) { const r = Math.floor(Math.random() * (i + 1)); [it[i], it[r]] = [it[r], it[i]] }
    yes.clear(); setT(j); setItems(it); setK(0); setRes(null)
  }
  function answer(y: boolean) {
    if (y) yes.add(items[k].k)
    if (k + 1 < items.length) { setK(k + 1); return }
    const r = scoreVocab(t, yes); setRes(r); setT(null)
    p.vocabTests = [...(p.vocabTests || []), r].slice(-20); saveProf(code); bump()
  }
  useEffect(() => {
    if (!t) return
    const h = (e: KeyboardEvent) => { if (e.key === 'ArrowRight' || e.key.toLowerCase() === 's') answer(true); else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'n') answer(false) }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })
  const last = res || p.vocabTests?.at(-1)
  if (t && items[k]) return <div className="flex flex-col items-center gap-5 py-4">
    <div className="w-full h-1.5 bg-c0 rounded"><div className="h-full bg-ink rounded" style={{ width: `${100 * k / items.length}%` }} /></div>
    <div className="text-sm text-muted">{k + 1} de {items.length}. Você conhece esta palavra, mesmo que só de reconhecer?</div>
    <motion.div key={k} initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }} className="font-read text-[40px] font-semibold text-center break-all" style={{ fontFamily: lang.font }} lang={code}>{items[k].w}</motion.div>
    {t.translit?.[items[k].w] && <div className="text-muted -mt-3">{t.translit[items[k].w]}</div>}
    <div className="flex gap-3"><button className="btn ghost min-w-[9em]" onClick={() => answer(false)}>← Não conheço</button><button className="btn y min-w-[9em]" onClick={() => answer(true)}>Conheço →</button></div>
    <p className="text-sm text-muted text-center max-w-[520px]">Algumas palavras são inventadas. Responder "conheço" para elas reduz a estimativa, então seja honesto.</p>
  </div>
  return <div className="flex flex-col gap-4">
    <p>Um teste rápido de sim ou não com 60 palavras reais das faixas de 1.000 a 5.000 mais frequentes e 15 pseudopalavras para descontar o chute (método X_Lex, de Paul Meara). Leva uns 3 minutos e mede o vocabulário de reconhecimento, o que mais pesa para entender vídeos e podcasts.</p>
    {last && <div className="panel !bg-bg">
      <div className="flex flex-wrap justify-between items-baseline gap-2"><b>{res ? 'Resultado' : `Último teste (${last.date})`}</b><span className="display num text-[40px]">≈ {last.est.toLocaleString('pt-BR')}</span></div>
      <p className="text-sm text-muted mb-3">palavras das 5.000 mais frequentes{last.fa > 0 ? ` · ${Math.round(last.fa * 100)}% de sim nas inventadas` : ''}</p>
      <VocabBars t={last} />
      {last.fa > 0.2 && <p className="text-sm text-red mt-2">Muitos "conheço" em palavras inventadas: o resultado fica pouco confiável. Refaça marcando só o que você realmente reconhece.</p>}
      <p className="text-sm mt-3">{vocabNote(last.est)}</p>
    </div>}
    <div><button className="btn y" disabled={ask.busy || !caps.ai} onClick={startTest}>{ask.busy ? 'Montando o teste…' : last ? 'Refazer o teste' : 'Começar o teste'}</button>{ask.node}</div>
    {!caps.ai && <p className="text-sm text-muted">O teste é montado pelo Claude com a página aberta no claude.ai.</p>}
  </div>
}

const MODES: [Mode, string, string][] = [
  ['ditado', 'Ditado', 'Ouça e escreva: treina a segmentação do som em palavras, o gargalo de quem lê bem e não entende de ouvido.'],
  ['shadowing', 'Shadowing', 'Ouça e repita logo em seguida: treina pronúncia, ritmo e a velocidade de processamento.'],
  ['vocab', 'Medidor de vocabulário', 'Estima quantas das 5.000 palavras mais frequentes você reconhece.'],
]

export default function Train() {
  const code = app.global.current, lang = byCode(code)
  const [m, setM] = useState<Mode>('ditado')
  return (
    <div className="gut"><div className="wrap pt-7">
      <h1 className="display text-[clamp(30px,4.2vw,48px)] mb-5">Treinar o ouvido em {lang.pt.toLowerCase()}</h1>
      <div className="seg flex-wrap mb-2.5 max-w-full" role="group">{MODES.map(([k, t]) => <button key={k} aria-pressed={m === k} className="min-h-9" onClick={() => { stopSpeaking(); setM(k) }}>{t}</button>)}</div>
      <p className="text-sm text-muted mb-5">{MODES.find(x => x[0] === m)![2]}</p>
      <div className="panel max-w-[760px]" key={code + m}>{m === 'ditado' ? <Dictation code={code} /> : m === 'shadowing' ? <Shadowing code={code} /> : <VocabMeter code={code} />}</div>
    </div></div>
  )
}

