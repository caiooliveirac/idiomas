// W05 · Laboratório de minijogos. Prática extra sobre os cards: não mexe na agenda do FSRS,
// só acumula evidência por formato (que a rotação dos Cards usa) e grava eventos.
// Bases: LangTrainer (bars/pares, crossword, rajada = FlyLeitnerSession, voo = FlyGameModule, diálogo = DialogModule, bricks),
// h5p-crossword, Loopky (correção). Voo e diálogo entraram no W16 (I-31).
import { useEffect, useMemo, useRef, useState } from 'react'
import { app, L, day, saveDay, saveCard, bump, go, toast } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { isNew, type Card } from '../lib/fsrs'
import { judge, charDiff, type DiffTok, type Verdict } from '../lib/formats/answer'
import { shuffle, surface, bricks } from '../lib/formats/item'
import { recordFx, type Format } from '../lib/formats/rotation'
import { buildCrossword, cwCells, type Crossword } from '../lib/formats/crossword'
import { newRajada, nextItem, answer as rjAnswer, progress as rjProgress, type Rajada } from '../lib/formats/leitner'
import { logDrill } from '../lib/formats/log'
import { speak, canSpeak } from '../lib/claude'
import { flightMs, launch, position, tick, shoot, relaunch, ANSWER_SHOW_MS, type Fly } from '../lib/formats/fly'
import { nextHint, newDState, submitLine, finishedD, parseDialogue, dialogueFromCards, type Dialogue, type DState } from '../lib/formats/dialogue'
import { dialoguePrompt, THEMES } from '../lib/prompts'
import { Empty, useAsk, useCaps } from '../ui'
import DrillCard, { Diff, tip, ctxFor } from './DrillCard'

type Game = 'pairs' | 'crossword' | 'rajada' | 'voo' | 'bricks' | 'dialogo'
const GAMES: { k: Game; t: string; p: string }[] = [
  { k: 'pairs', t: 'Pares', p: 'Ligue cada palavra ao seu significado. Reconhecer rápido.' },
  { k: 'crossword', t: 'Cruzadas', p: 'Pequena grade com as suas palavras. Recuperar a grafia.' },
  { k: 'rajada', t: 'Rajada', p: 'Grupos de 7: cada palavra precisa sair certa 3 vezes seguidas. Erro volta ao começo.' },
  { k: 'voo', t: 'Voo', p: 'A palavra atravessa a tela: escreva antes que ela saia. Errou o tiro, ela continua voando.' },
  { k: 'bricks', t: 'Blocos', p: 'Cinco frases dos seus cards para montar na ordem certa.' },
  { k: 'dialogo', t: 'Diálogo', p: 'Faça um lado de um diálogo curto, digitando cada fala. Erro de digitação pequeno passa.' },
]

/** Cards para treinar: os mais frágeis já vistos primeiro (estabilidade baixa, lapsos), depois novos. */
function pool(cards: Card[], n: number, seed?: number): Card[] {
  const seen = cards.filter(c => !isNew(c)).sort((a, b) => (a.S || 0) - (b.S || 0) - ((b.lapses || 0) - (a.lapses || 0)))
  const fresh = cards.filter(isNew)
  const base = [...seen.slice(0, n * 2), ...fresh].slice(0, Math.max(n * 2, n))
  return shuffle(base, seed).slice(0, n)
}

/** Pares exigem significados distintos: "médico" e "médico (kana)" no mesmo tabuleiro seriam ambíguos. */
export function distinctMeanings<T extends { pt?: string }>(cards: T[]): T[] {
  const key = (s?: string) => (s || '').replace(/\([^)]*\)/g, '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim()
  const seen = new Set<string>()
  return cards.filter(c => { const k = key(c.pt); if (!k || seen.has(k)) return false; seen.add(k); return true })
}

function credit(code: string, c: Card, f: Format, v: Verdict, extra: { ms?: number; hints?: number } = {}) {
  c.fx = recordFx(c.fx, f, v === 'ok')
  saveCard(c, code)
  logDrill(f, c.id, v, code, extra)
}
function round(code: string, f: Format) {
  const dd = day(code); dd.drills = (dd.drills || 0) + 1; saveDay(code)
  logDrill(f, undefined, 'done', code)
  bump()
}

export default function Drills() {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const [game, setGame] = useState<Game | null>(null)
  const [seed, setSeed] = useState(1)
  const usable = d.cards.filter(c => c.lemma && c.pt)
  if (usable.length < 4) return (
    <div className="gut"><div className="wrap pt-7 max-w-[760px]">
      <h1 className="display text-[clamp(28px,3.4vw,38px)] mb-4">Jogos</h1>
      <Empty title="Poucos cards ainda.">Os jogos usam os seus cards de {lang.pt.toLowerCase()}. Com 4 ou mais, eles aparecem aqui.<div className="mt-4"><button className="btn y" onClick={() => go('cards')}>Ir para Cards</button></div></Empty>
    </div></div>
  )
  return (
    <div className="gut"><div className="wrap pt-7 max-w-[860px]" lang={code}>
      <div className="flex flex-wrap justify-between items-end gap-3 mb-2">
        <h1 className="display text-[clamp(28px,3.4vw,38px)]">Jogos · <span style={{ fontFamily: lang.font }}>{lang.native}</span></h1>
        <span className="text-sm text-muted">hoje: {day(code).drills || 0} rodadas</span>
      </div>
      <p className="text-muted max-w-[60ch] mb-5">Prática extra com os seus cards mais frágeis. Não muda quando eles voltam (isso é do FSRS), mas cada acerto conta como evidência e muda o formato em que o card aparece depois.</p>
      <div className="seg mb-6 flex flex-wrap" role="group" aria-label="Jogo">
        {GAMES.map(g => <button key={g.k} aria-pressed={game === g.k} onClick={() => { setGame(g.k); setSeed(s => s + 1) }}>{g.t}</button>)}
      </div>
      {!game && <div className="grid grid-cols-2 max-[620px]:grid-cols-1 gap-3">
        {GAMES.map(g => <button key={g.k} className="panel text-left hover:border-ink transition-colors" onClick={() => { setGame(g.k); setSeed(s => s + 1) }}><div className="display text-[22px]">{g.t}</div><p className="text-sm text-muted mt-1">{g.p}</p></button>)}
      </div>}
      {game === 'pairs' && <Pairs key={'p' + seed} code={code} cards={distinctMeanings(pool(usable, 12, seed)).slice(0, 6)} again={() => setSeed(s => s + 1)} />}
      {game === 'crossword' && <Cross key={'c' + seed} code={code} cards={pool(usable, 10, seed)} again={() => setSeed(s => s + 1)} />}
      {game === 'rajada' && <Burst key={'r' + seed} code={code} cards={pool(usable, 14, seed)} again={() => setSeed(s => s + 1)} />}
      {game === 'voo' && <FlyGame key={'v' + seed} code={code} cards={pool(usable, 14, seed)} again={() => setSeed(s => s + 1)} />}
      {game === 'dialogo' && <DialogueGame key={'d' + seed} code={code} cards={usable} again={() => setSeed(s => s + 1)} />}
      {game === 'bricks' && <BrickRun key={'b' + seed} code={code} cards={pool(usable.filter(c => bricks(c.front || '', code)), 5, seed)} again={() => setSeed(s => s + 1)} />}
    </div></div>
  )
}

const Done = ({ title, line, again }: { title: string; line: string; again: () => void }) => (
  <div className="panel text-center py-8"><div className="display text-[40px] italic">{title}</div><p className="text-muted mt-1 mb-4">{line}</p><button className="btn y" onClick={again}>Outra rodada</button></div>
)

// ---------- Pares ----------
function Pairs({ code, cards, again }: { code: string; cards: Card[]; again: () => void }) {
  const lang = byCode(code), font = { fontFamily: lang.font }
  const right = useMemo(() => shuffle(cards.map((_, i) => i)), [cards])
  const [sel, setSel] = useState<number | null>(null)
  const [done, setDone] = useState<Set<number>>(new Set())
  const [miss, setMiss] = useState<Set<number>>(new Set())
  const [shake, setShake] = useState<number | null>(null)
  const t0 = useRef(Date.now())
  const finished = done.size === cards.length
  function pickRight(j: number) {
    if (sel === null || done.has(j)) return
    if (sel === j) {
      const nd = new Set(done); nd.add(j); setDone(nd); setSel(null)
      credit(code, cards[j], 'pairs', miss.has(j) ? 'wrong' : 'ok')
      if (nd.size === cards.length) round(code, 'pairs')
    } else {
      const nm = new Set(miss); nm.add(sel); setMiss(nm); setShake(j); setTimeout(() => setShake(null), 350); setSel(null)
    }
  }
  if (finished) return <Done title={miss.size ? 'Feito.' : 'Limpo.'} line={`${cards.length} pares em ${Math.round((Date.now() - t0.current) / 1000)} s, ${miss.size} com erro.`} again={again} />
  const cell = 'min-h-12 w-full rounded-[10px] border px-3 py-2 text-left transition-colors disabled:opacity-30 '
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="flex flex-col gap-2" dir={lang.rtl ? 'rtl' : 'ltr'}>
        {cards.map((c, i) => <button key={i} disabled={done.has(i)} style={font} onClick={() => { setSel(i); if (canSpeak()) speak([{ text: c.lemma }], code, 0.9).catch(() => {}) }}
          className={cell + 'font-read text-[18px] ' + (sel === i ? 'border-ink bg-ysoft' : 'border-line2 bg-raise hover:border-ink')}>{c.lemma}</button>)}
      </div>
      <div className="flex flex-col gap-2">
        {right.map(j => <button key={j} disabled={done.has(j)} onClick={() => pickRight(j)}
          className={cell + (shake === j ? 'border-[var(--red)] ' : 'border-line2 bg-raise hover:border-ink ')}>{cards[j].pt}</button>)}
      </div>
    </div>
  )
}

// ---------- Cruzadas ----------
type CwGot = Record<string, { v: Verdict; n: number; shown?: boolean; diff?: DiffTok[] }>
function Cross({ code, cards, again }: { code: string; cards: Card[]; again: () => void }) {
  const lang = byCode(code), font = { fontFamily: lang.font }, beg = isBeginner(L(code).prof.level)
  const byId = useMemo(() => Object.fromEntries(cards.map(c => [c.id, c])), [cards])
  // uma palavra por entrada: o lema se não tem espaço ("der Arzt" não cabe), senão a forma usada na frase
  const cw = useMemo<Crossword | null>(() => buildCrossword(cards.map(c => {
    const w = [c.lemma.trim(), surface(c)].find(x => x && !/\s/.test(x)) || ''
    return { id: c.id, answer: w, clue: c.pt || '' }
  }).filter(x => x.answer), code), [cards])
  const [got, setGot] = useState<CwGot>({})
  const [cur, setCur] = useState<string | null>(null)
  const [val, setVal] = useState('')
  const [hint, setHint] = useState<Set<string>>(new Set())
  const inp = useRef<HTMLInputElement>(null)
  useEffect(() => { if (cw && !cur) setCur(cw.words[0].id) }, [cw])
  useEffect(() => { setVal(''); inp.current?.focus() }, [cur])
  if (!cw) return <Done title="Sem cruzamentos." line="Estas palavras não têm letras em comum suficientes. Tente outra rodada." again={again} />
  const solvedIn = (g: CwGot, id: string) => !!g[id] && (g[id].v !== 'wrong' || !!g[id].shown)
  const total = cw.words.length, solved = cw.words.filter(w => solvedIn(got, w.id)).length
  const finished = solved === total
  const word = cw.words.find(w => w.id === cur)
  const grid: { ch: string | null; n?: number; on: boolean; ok: boolean; shown?: boolean }[][] = Array.from({ length: cw.rows }, () => Array.from({ length: cw.cols }, () => ({ ch: null, on: false, ok: false })))
  for (const w of cw.words) w.cells.forEach((ch, i) => {
    const r = w.row + (w.across ? 0 : i), c = w.col + (w.across ? i : 0), g = grid[r][c]
    g.on = true
    if (solvedIn(got, w.id)) { g.ch = ch; g.ok = true; if (got[w.id].shown) g.shown = true }
    if (i === 0) g.n = w.n
  })
  const curCells = new Set(word ? word.cells.map((_, i) => `${word.row + (word.across ? 0 : i)}:${word.col + (word.across ? i : 0)}`) : [])
  /** 1ª tentativa errada libera a dica; 2ª errada (ou pedido) mostra a palavra na grade (D-35). */
  function submit(reveal = false) {
    if (!word || (!reveal && !val.trim())) return
    const c = byId[word.id], prev = got[word.id]
    const j = reveal ? null : judge(val, [word.answer, c.lemma], code)
    const n = (prev?.n || 0) + 1
    const v: Verdict = !j ? 'wrong' : j.verdict === 'ok' && (n > 1 || hint.has(word.id)) ? 'near' : j.verdict
    const shown = v === 'wrong' && (reveal || n >= 2)
    const ng: CwGot = { ...got, [word.id]: { v, n, shown, diff: v === 'wrong' && j ? charDiff(val, word.answer, code) : undefined } }
    setGot(ng)
    if (!prev) credit(code, c, 'crossword', v, { hints: hint.has(word.id) ? 1 : 0 })
    if (v !== 'wrong' || shown) {
      const next = cw!.words.find(w => w.id !== word.id && !solvedIn(ng, w.id))
      if (next) setCur(next.id)
      else round(code, 'crossword')
    } else { setVal(''); inp.current?.focus() }
  }
  const list = (across: boolean) => cw.words.filter(w => w.across === across)
  const cellPx = `min(40px, calc((100vw - 48px) / ${cw.cols}))`
  const g = word && got[word.id]
  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-x-auto"><div className="mx-auto grid w-max" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ gridTemplateColumns: `repeat(${cw.cols}, ${cellPx})` }}>
        {grid.flatMap((row, r) => row.map((cell, c) => (
          <div key={r + ':' + c} onClick={() => { const w = cw.words.find(w => w.cells.some((_, i) => w.row + (w.across ? 0 : i) === r && w.col + (w.across ? i : 0) === c)); if (w) setCur(w.id) }}
            className={'relative flex items-center justify-center font-read select-none ' + (cell.on ? 'border border-line2 cursor-pointer ' + (curCells.has(r + ':' + c) ? 'bg-ysoft' : cell.ok ? 'bg-raise' : 'bg-bg') : '') + (cell.shown ? ' text-red' : '')}
            style={{ width: cellPx, height: cellPx, fontSize: `calc(${cellPx} * .5)`, ...font }}>
            {cell.n && <span className="absolute top-0 start-0.5 text-[9px] text-muted leading-none" style={{ fontFamily: 'var(--font-ui)' }}>{cell.n}</span>}
            {cell.ch}
          </div>)))}
      </div></div>
      {finished ? <Done title="Grade completa." line={`${total} palavras: ${cw.words.filter(w => got[w.id]?.v === 'ok').length} de primeira, ${cw.words.filter(w => got[w.id]?.shown).length} mostradas.`} again={again} /> : word && (
        <div className="panel flex flex-col gap-2">
          <div className="text-sm text-muted">{word.n} {word.across ? (lang.rtl ? '← horizontal' : '→ horizontal') : '↓ vertical'} · {word.cells.length} letras</div>
          <div className="font-read text-[22px]">{word.clue}</div>
          {!beg && byId[word.id].de && <div className="text-sm text-muted" style={font}>{byId[word.id].de}</div>}
          <div className="flex gap-2">
            <input ref={inp} className="input font-read" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={font} value={val} onChange={e => setVal(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit() }} aria-label="Palavra" autoComplete="off" autoCapitalize="off" spellCheck={false} />
            <button className="btn" onClick={() => submit()}>OK</button>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {g?.v === 'wrong' && (hint.has(word.id) ? <span className="font-read text-lg" style={font}>{tip(cwCells(word.answer, code).join(''))}</span> : <button className="btn sm ghost" onClick={() => setHint(new Set(hint).add(word.id))}>Dica</button>)}
            {g?.v === 'wrong' && <span className="text-red">Ainda não: tente mais uma vez.</span>}
            <button className="btn sm ghost" onClick={() => submit(true)}>Mostrar</button>
            <span className="ml-auto text-muted">{solved}/{total}</span>
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 max-[620px]:grid-cols-1 gap-4 text-sm">
        {[true, false].map(a => <div key={String(a)}><div className="kicker mb-1">{a ? 'Horizontais' : 'Verticais'}</div>
          {list(a).map(w => <button key={w.id} onClick={() => setCur(w.id)} className={'block w-full text-left py-1 ' + (w.id === cur ? 'font-semibold' : solvedIn(got, w.id) ? 'text-muted line-through' : '')}>{w.n}. {w.clue}</button>)}
        </div>)}
      </div>
      {cw.left.length > 0 && <p className="text-xs text-muted">{cw.left.length} palavra(s) não couberam na grade desta vez.</p>}
    </div>
  )
}

// ---------- Rajada ----------
function Burst({ code, cards, again }: { code: string; cards: Card[]; again: () => void }) {
  const lang = byCode(code), font = { fontFamily: lang.font }
  const [s, setS] = useState<Rajada>(() => newRajada(cards.length))
  const [i, setI] = useState(() => nextItem(s))
  const [val, setVal] = useState('')
  const [retry, setRetry] = useState(false)
  const [fb, setFb] = useState<{ exp: string; diff?: DiffTok[]; near?: boolean } | null>(null)
  const credited = useRef(new Set<number>())
  const t0 = useRef(Date.now())
  const inp = useRef<HTMLInputElement>(null)
  useEffect(() => { inp.current?.focus() }, [i, fb, retry])
  const p = rjProgress(s)
  if (s.done) return <Done title="Rajada completa." line={`${p.total} palavras formadas em ${s.tries} tentativas (${s.misses} erros).`} again={again} />
  const c = cards[i]
  const go = (ns: Rajada) => { setFb(null); setRetry(false); setVal(''); setI(nextItem(ns, i)); t0.current = Date.now() }
  /** Erro: a caixa volta a 0 e libera a dica; segunda tentativa errada mostra a resposta (D-35). */
  function submit() {
    if (fb) return go(s)
    if (!val.trim()) return
    const j = judge(val, [c.lemma, surface(c)], code)
    if (!credited.current.has(i)) { credited.current.add(i); credit(code, c, 'rajada', j.verdict, { ms: Date.now() - t0.current }) }
    if (retry) {
      if (j.verdict !== 'wrong') return go(s)
      return setFb({ exp: j.expected, diff: charDiff(val, j.expected, code) })
    }
    const ok = j.verdict !== 'wrong'
    const ns = rjAnswer(s, i, ok)
    setS(ns)
    if (ns.done) round(code, 'rajada')
    if (j.verdict === 'ok') go(ns)
    else if (j.verdict === 'near') setFb({ exp: j.expected, diff: charDiff(val, j.expected, code), near: true })
    else { setRetry(true); setVal('') }
  }
  const box = s.active.find(x => x.i === i)?.box ?? 0
  return (
    <div className="panel flex flex-col gap-3 max-w-[560px] mx-auto">
      <div className="flex justify-between text-sm text-muted"><span>grupo {p.bucket}/{p.buckets}</span><span>{p.graduated}/{p.total} formadas</span></div>
      <div className="h-1.5 rounded-full bg-c0 overflow-hidden"><div className="h-full bg-y transition-all" style={{ width: `${(p.graduated / Math.max(1, p.total)) * 100}%` }} /></div>
      <div className="flex gap-1" aria-label={`caixa ${box + 1} de 3`}>{[0, 1, 2].map(k => <i key={k} className={'w-6 h-1.5 rounded-full ' + (k <= box ? 'bg-ink' : 'bg-c0')} />)}</div>
      <div className="font-read text-[clamp(22px,3vw,30px)]">{c.pt}</div>
      <input ref={inp} className="input font-read text-lg" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={font} value={val} readOnly={!!fb} onChange={e => setVal(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit() }} aria-label={`Em ${lang.pt}`} placeholder={lang.native} autoComplete="off" autoCapitalize="off" spellCheck={false} />
      {retry && !fb && <div className="text-sm"><span className="text-red">Ainda não (volta para a caixa 1). Dica: </span><span className="font-read text-lg" style={font}>{tip(c.lemma)}</span></div>}
      {fb && <div className={fb.near ? 'text-yk' : 'text-red'} role="status">{fb.near ? 'Quase (conta, mas corrija): ' : 'A resposta: '}<span className="font-read" style={font}><Diff toks={fb.diff || []} /></span> → <b className="font-read" style={font}>{fb.exp}</b></div>}
      <div className="flex gap-2"><button className="btn" onClick={submit}>{fb ? 'Continuar' : 'OK'}</button>{!fb && <button className="btn ghost ml-auto" onClick={() => { const exp = c.lemma; if (!retry) { const ns = rjAnswer(s, i, false); setS(ns) } if (!credited.current.has(i)) { credited.current.add(i); credit(code, c, 'rajada', 'wrong') } setFb({ exp }) }}>Mostrar</button>}</div>
    </div>
  )
}

// ---------- Blocos em série ----------
function BrickRun({ code, cards, again }: { code: string; cards: Card[]; again: () => void }) {
  const d = L(code)
  const [k, setK] = useState(0)
  const [res, setRes] = useState<Verdict | null>(null)
  const [hits, setHits] = useState(0)
  if (!cards.length) return <Done title="Sem frases." line="Nenhum card tem frase longa o bastante para blocos." again={again} />
  if (k >= cards.length) return <Done title="Frases montadas." line={`${hits} de ${cards.length} na primeira tentativa.`} again={again} />
  const c = cards[k]
  return (
    <div className="flex flex-col gap-3 max-w-[720px] mx-auto">
      <div className="panel">
        <DrillCard card={c} format="bricks" reason={`Frase ${k + 1} de ${cards.length}`} code={code} level={d.prof.level} ctx={ctxFor(code, d.prof.level, d.cards)} seed={k}
          onResult={r => { setRes(r.verdict); if (r.verdict === 'ok') setHits(h => h + 1); credit(code, c, 'bricks', r.verdict, { ms: r.ms, hints: r.hints }) }} />
      </div>
      {res && <div><button className="btn y" onClick={() => { setRes(null); const n = k + 1; setK(n); if (n >= cards.length) round(code, 'bricks') }}>{k + 1 < cards.length ? 'Próxima frase' : 'Terminar'}</button></div>}
    </div>
  )
}


// ---------- Voo (W16, I-31) ----------
function FlyGame({ code, cards, again }: { code: string; cards: Card[]; again: () => void }) {
  const lang = byCode(code), font = { fontFamily: lang.font }, slow = isBeginner(L(code).prof.level)
  const msOf = (i: number) => flightMs(cards[i]?.lemma || '', code, slow)
  const [f, setF] = useState<Fly>(() => { const r = newRajada(cards.length); const i = nextItem(r); return launch(r, i, Date.now(), msOf(i)) })
  const [now, setNow] = useState(Date.now())
  const [val, setVal] = useState('')
  const [miss, setMiss] = useState(false)
  const [paused, setPaused] = useState(false)
  const credited = useRef(new Set<number>())
  const inp = useRef<HTMLInputElement>(null)
  const finished = useRef(false)
  // relógio: 10 quadros por segundo bastam para a barra; pausa congela o voo
  useEffect(() => {
    if (paused || f.phase === 'done') return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [paused, f.phase])
  useEffect(() => {
    if (paused) return
    if (f.phase === 'flying') {
      const nf = tick(f, now)
      if (nf !== f) { if (!credited.current.has(f.i)) { credited.current.add(f.i); credit(code, cards[f.i], 'voo', 'wrong') } setF(nf); setVal('') }
    } else if (f.phase === 'shown' && now - f.launched >= ANSWER_SHOW_MS) setF(relaunch(f, now, msOf(f.i)))
  }, [now])
  useEffect(() => { inp.current?.focus() }, [f.i, f.phase])
  useEffect(() => { if (f.phase === 'done' && !finished.current) { finished.current = true; round(code, 'voo') } }, [f.phase])
  const p = rjProgress(f.r)
  if (f.phase === 'done') return <Done title="Céu limpo." line={`${p.total} palavras derrubadas: ${f.hits} acertos, ${f.r.misses} falhas, ${f.missed} escaparam.`} again={again} />
  const c = cards[f.i], pos = position(f, now)
  // pausar volta o relógio do voo para não punir a pausa
  const togglePause = () => { if (paused) { const d = Date.now() - now; setF(x => ({ ...x, launched: x.launched + d })); setNow(Date.now()) } setPaused(!paused) }
  function fire() {
    if (f.phase !== 'flying' || !val.trim()) return
    const j = judge(val, [c.lemma, surface(c)], code), ok = j.verdict !== 'wrong'
    if (!credited.current.has(f.i)) { credited.current.add(f.i); credit(code, c, 'voo', j.verdict, { ms: Date.now() - f.launched }) }
    const t = Date.now()
    setF(shoot(f, ok, t, msOf)); setNow(t); setVal(''); setMiss(!ok)
  }
  return (
    <div className="panel flex flex-col gap-3 max-w-[640px] mx-auto">
      <div className="flex justify-between text-sm text-muted"><span>grupo {p.bucket}/{p.buckets} · {p.graduated}/{p.total} derrubadas</span><button className="underline" onClick={togglePause}>{paused ? 'Continuar' : 'Pausar'}</button></div>
      <div className="relative h-28 rounded-[12px] bg-c0 overflow-hidden" aria-live="polite">
        {f.phase === 'flying' && <div className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap font-read text-[clamp(18px,2.6vw,24px)] px-3 py-1 rounded-full bg-bg shadow-[var(--pop)] transition-[left] duration-100 ease-linear" style={lang.rtl ? { right: `${pos * 100}%`, transform: `translate(${pos * 100}%, -50%)` } : { left: `${pos * 100}%`, transform: `translate(-${pos * 100}%, -50%)` }}>{c.pt}</div>}
        {f.phase === 'shown' && <div className="absolute inset-0 grid place-items-center text-center"><div><div className="text-sm text-red">Escapou. A resposta:</div><b className="font-read text-[26px]" style={font} lang={code}>{c.lemma}</b></div></div>}
        <div className="absolute bottom-0 left-0 h-1 bg-y" style={{ width: `${(1 - pos) * 100}%` }} aria-hidden />
      </div>
      <input ref={inp} className="input font-read text-lg" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={font} value={val} disabled={f.phase !== 'flying' || paused} onChange={e => { setVal(e.target.value); setMiss(false) }} onKeyDown={e => { if (e.key === 'Enter') fire() }} aria-label={`Em ${lang.pt}: ${c.pt}`} placeholder="Escreva e Enter para derrubar" autoComplete="off" autoCapitalize="off" spellCheck={false} />
      {miss && f.phase === 'flying' && <div className="text-sm"><span className="text-red">Tiro errado (a palavra volta para a caixa 1). Dica: </span><span className="font-read text-lg" style={font}>{tip(c.lemma)}</span></div>}
      <div className="flex gap-2"><button className="btn" onClick={fire} disabled={f.phase !== 'flying' || paused}>Derrubar</button>
        {canSpeak() && f.phase === 'shown' && <button className="btn ghost" onClick={() => speak([{ text: c.lemma }], code)}>Ouvir</button>}</div>
    </div>
  )
}

// ---------- Diálogo tolerante a erro (W16, I-31) ----------
const DLG_THEMES = ['marcar uma consulta por telefone', 'pedir informação na rua', 'conversa com colega no plantão', 'check-in no hotel', 'reunião rápida sobre um bug', 'na farmácia']
function DialogueGame({ code, cards, again }: { code: string; cards: Card[]; again: () => void }) {
  const lang = byCode(code), font = { fontFamily: lang.font }, d0 = L(code), caps = useCaps(), ask = useAsk()
  const [dlg, setDlg] = useState<Dialogue | null>(null)
  const [s, setS] = useState<DState | null>(null)
  const [val, setVal] = useState('')
  const [fb, setFb] = useState<{ kind: 'near' | 'shown' | 'retry'; exp: string } | null>(null)
  const [hint, setHint] = useState(false)
  const t0 = useRef(Date.now())
  const inp = useRef<HTMLInputElement>(null)
  useEffect(() => { inp.current?.focus() }, [s?.pos])
  async function make() {
    const words = pool(cards, 20).map(c => c.lemma)
    const theme = DLG_THEMES[Math.floor(Math.random() * DLG_THEMES.length)] + (isBeginner(d0.prof.level) ? '' : '; ' + THEMES.viagem.d)
    const j = caps.ai ? await ask.run<any>(dialoguePrompt(code, d0.prof.level, words, theme), 'quick') : null
    const d = (j && parseDialogue(j, code, 'd' + Date.now().toString(36))) || dialogueFromCards(cards, code)
    if (!d) { toast(caps.ai ? 'O diálogo veio incompleto; tente de novo.' : 'Sem o Claude, o diálogo usa frases mineradas com tradução, e ainda não há 3.'); return }
    setDlg(d); setS(newDState(d, 'b')); t0.current = Date.now()
  }
  useEffect(() => { make() }, [])
  if (!dlg || !s) return <div className="panel text-center py-8">{ask.busy ? 'Escrevendo um diálogo com as suas palavras…' : <button className="btn" onClick={make}>Criar diálogo</button>}{ask.node}</div>
  if (finishedD(dlg, s)) return <Done title="Diálogo feito." line={`${s.firstTry} de ${dlg.lines.filter(l => l.who === 'b').length} falas certas de primeira${s.near ? `, ${s.near} com erro de digitação` : ''}${s.shown ? `, ${s.shown} mostradas` : ''}.`} again={again} />
  const line = dlg.lines[s.pos]
  const play = (t: string) => canSpeak() && speak([{ text: t }], code)
  function submit(reveal = false) {
    if (fb && fb.kind !== 'retry') { setFb(null); setVal(''); setHint(false); t0.current = Date.now(); return }
    if (!reveal && !val.trim()) return
    const r = submitLine(dlg!, 'b', s!, val, reveal)
    const item = `dlg:${dlg!.id}:${s!.pos}`
    if (r.advanced) logDrill('dialogo', item, r.reveal ? 'wrong' : r.check.verdict, code, { ms: Date.now() - t0.current, hints: hint ? 1 : 0 })
    setS(r.s)
    if (r.reveal) setFb({ kind: 'shown', exp: r.check.expected })
    else if (r.check.verdict === 'near') setFb({ kind: 'near', exp: r.check.expected })
    else if (!r.advanced) { setFb({ kind: 'retry', exp: '' }); return }
    else { setVal(''); setHint(false); t0.current = Date.now() }
    if (finishedD(dlg!, r.s)) round(code, 'dialogo')
    // a fala seguinte do outro lado toca sozinha
    const nx = dlg!.lines[r.s.pos - 1]
    if (r.advanced && nx?.who === 'a') play(nx.t)
  }
  const h = hint ? nextHint(val, line.t, code) : null
  return (
    <div className="panel flex flex-col gap-3 max-w-[680px] mx-auto">
      <div className="flex justify-between text-sm text-muted"><span>{dlg.title}{dlg.src === 'cards' ? ' (sem o Claude)' : ''}</span><span>fala {dlg.lines.slice(0, s.pos + 1).filter(l => l.who === 'b').length} de {dlg.lines.filter(l => l.who === 'b').length}</span></div>
      <div className="flex flex-col gap-2" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'}>
        {dlg.lines.slice(0, s.pos).map((l, i) => <div key={i} className={'max-w-[85%] rounded-[12px] px-3 py-2 font-read ' + (l.who === 'a' ? 'bg-c0 self-start' : 'bg-ink text-bg self-end')} style={font}>
          {l.t}{l.who === 'a' && canSpeak() && <button className="ml-2 text-xs underline" onClick={() => play(l.t)} aria-label="Ouvir">▶</button>}</div>)}
      </div>
      <div className="text-sm"><span className="text-muted">Diga: </span><b>{line.pt}</b></div>
      <input ref={inp} className="input font-read text-lg" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={font} value={val} readOnly={!!fb && fb.kind !== 'retry'} onChange={e => { setVal(e.target.value); if (fb?.kind === 'retry') setFb(null) }} onKeyDown={e => { if (e.key === 'Enter') submit() }} aria-label={`Sua fala em ${lang.pt}`} placeholder={lang.native} autoComplete="off" autoCapitalize="off" spellCheck={false} />
      {fb?.kind === 'retry' && <div className="text-sm text-red">Ainda não. Tente de novo{h ? '' : ' ou peça a próxima letra'}.</div>}
      {h && h.next && <div className="text-sm"><span className="text-muted">{h.right} letras certas; a próxima é </span><b className="font-read text-lg" style={font}>{h.next}</b></div>}
      {fb && fb.kind !== 'retry' && <div className={fb.kind === 'near' ? 'text-yk' : 'text-red'} role="status">{fb.kind === 'near' ? 'Passou, com erro de digitação. Certo: ' : 'A fala: '}<b className="font-read" style={font}>{fb.exp}</b></div>}
      <div className="flex gap-2 flex-wrap"><button className="btn" onClick={() => submit()}>{fb && fb.kind !== 'retry' ? 'Continuar' : 'OK'}</button>
        {(!fb || fb.kind === 'retry') && s.tries >= 1 && !hint && <button className="btn ghost" onClick={() => setHint(true)}>Próxima letra</button>}
        {(!fb || fb.kind === 'retry') && <button className="btn ghost ml-auto" onClick={() => submit(true)}>Mostrar</button>}</div>
      {ask.node}
    </div>
  )
}
