// Estúdio: mídia real (vídeo, podcast, música) estudada frase a frase, no estilo asbplayer / Language Reactor.
// - Legenda .srt/.vtt, transcrição colada do YouTube ou texto puro; o arquivo de áudio/vídeo é opcional
//   (fica só neste aparelho; sem ele, as frases tocam na voz do Claude).
// - Cada palavra tem o estado do seu mapa (nova, aprendendo, conhecida): a cobertura sai antes de assistir.
// - Minerar: um toque leva a frase inteira para o FSRS, com a palavra-alvo em destaque.
// - Ao vivo: o ditado do app transcreve pelo microfone o que está tocando em outra aba (experimental).
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { app, L, bump, day, saveDay, saveLex, saveListen, saveStudio, addCards, toast, type StudioSess } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { glossPrompt } from '../lib/prompts'
import { tokenize, norm, sentences, today } from '../lib/text'
import { speak, stopSpeaking, canSpeak } from '../lib/claude'
import { parseSubs, cueAt, fmtT, hasTime, type Cue } from '../lib/subs'
import { profile, oneT, statusOf, verdict, wordClass } from '../lib/words'
import { useAsk, useCaps, Panel, Empty, Mic } from '../ui'
import { score, Diff } from './Train'
import { WordSheet, type Gloss } from './WordSheet'
import { logEvent, pctResult, encounterEvent } from '../lib/events'

type Media = { url: string; name: string; video: boolean }
// o arquivo de mídia vive só nesta aba do navegador; guardado por idioma para sobreviver à troca de seção
const MEDIA: Record<string, Media | undefined> = {}

/** Soma segundos de escuta real no dia e na sessão. */
function addListen(code: string, s: StudioSess, sec: number) {
  if (!(sec > 0) || sec > 30) return
  s.sec = (s.sec || 0) + sec
  const dd = day(code); dd.listenSec += sec; saveDay(code); saveStudio(code, 4000)
}

async function mine(code: string, s: StudioSess, picks: { i: number; form: string }[], run: ReturnType<typeof useAsk>['run'], ai: boolean) {
  const lv = L(code).prof.level
  const items = picks.map(p => ({ ...p, s: s.cues[p.i].t, g: null as any }))
  if (ai && items.length) {
    const j = await run<any>(glossPrompt(code, lv, items.map(x => ({ w: x.form, s: x.s }))), 'quick')
    ;(j?.items || []).forEach((g: any) => { const it = items.find(x => norm(x.form) === norm(g.w)); if (it) it.g = g })
  }
  const n = addCards(items.map(x => ({ word: norm(x.form), lemma: x.g?.lemma || x.form, front: x.s.replace(x.form, `**${x.form}**`), de: x.g?.gloss || '', pt: x.g?.pt || '', translit: x.g?.translit, why: 'Frase minerada de ' + s.title })), 'estudio', s.title, code)
  items.forEach(x => { if (!s.mined.includes(x.i)) s.mined.push(x.i) })
  items.forEach(x => logEvent({ kind: 'mine', modality: 'listen', result: 'done', item: norm(x.form), src: 'estudio', meta: { cue: x.i, title: s.title.slice(0, 80) } }, code))
  saveStudio(code); bump()
  return n
}

// ---------------- início: trazer mídia ----------------
function Start() {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const caps = useCaps()
  const [raw, setRaw] = useState('')
  const [title, setTitle] = useState('')
  const [err, setErr] = useState('')
  const open = (cues: Cue[], kind: StudioSess['kind'], t: string) => {
    d.studio = { id: 's' + Date.now(), title: t || 'Mídia real', kind, cues: cues.slice(0, 2500), marked: [], mined: [], pos: 0, sec: 0, created: Date.now(), media: MEDIA[code]?.name }
    saveStudio(code, 0); bump()
  }
  function fromText() {
    const { cues, kind } = parseSubs(raw, code)
    if (cues.length < 2) { setErr('Não encontrei frases suficientes. Cole a legenda (.srt/.vtt), a transcrição do YouTube ou o texto.'); return }
    open(cues, kind, title.trim())
  }
  function live() {
    const dc = caps.dict; if (!dc) return
    open([], 'live', title.trim() || 'Ao vivo ' + new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))
    dc.start({ language: code }).catch((x: any) => { toast(x?.code === 'not_granted' ? 'O microfone não foi liberado para esta página.' : 'Não consegui começar a ouvir (' + (x?.code || 'erro') + ').') })
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_340px] max-[900px]:grid-cols-1 gap-8 items-start">
      <div className="flex flex-col gap-5">
        <Panel title="Vídeo, podcast ou música de verdade">
          <p className="text-sm text-muted mb-3">Traga a legenda ou a transcrição. O app mostra quanto você já entende, toca frase a frase e transforma cada frase em card.</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="field flex-[1_1_220px]">Título<input className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="ex.: podcast sobre IA, episódio 12" /></label>
            <label className="btn ghost cursor-pointer">Legenda .srt / .vtt / .txt<input type="file" accept=".srt,.vtt,.txt,.md,text/plain" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; setRaw(await f.text()); if (!title) setTitle(f.name.replace(/\.[^.]+$/, '')); e.target.value = '' }} /></label>
          </div>
          <textarea className="input mt-3" rows={7} value={raw} onChange={e => { setRaw(e.target.value); setErr('') }} placeholder={`Cole aqui a legenda, a transcrição do YouTube (com os tempos) ou a letra da música em ${lang.pt.toLowerCase()}…`} />
          <MediaPicker code={code} />
          <div className="flex flex-wrap gap-2 mt-3">
            <button className="btn y" disabled={raw.trim().length < 20} onClick={fromText}>Abrir no Estúdio</button>
            {d.ep && <button className="btn ghost" onClick={() => open(d.ep!.lines.map(l => ({ a: -1, b: -1, t: l.t })), 'text', d.ep!.title)}>Usar o episódio gerado</button>}
            {d.cur && <button className="btn ghost" onClick={() => open(d.cur!.paragraphs.flatMap(p => sentences(p, code)).map(t => ({ a: -1, b: -1, t })), 'text', d.cur!.title)}>Usar a leitura aberta</button>}
          </div>
          {err && <p className="status bad mt-2">{err}</p>}
        </Panel>
        <Panel title="Ouvir junto, ao vivo">
          <p className="text-sm text-muted mb-3">Toque um podcast ou vídeo em outra aba ou no alto-falante. O ditado do app escreve o que ouve, já marcando as palavras novas para você; depois, a transcrição vira uma sessão normal do Estúdio. É experimental: com áudio de alto-falante a transcrição erra mais que com a sua voz, e não funciona no celular nem no Safari.</p>
          {caps.dict ? <button className="btn" onClick={live}>● Começar a ouvir</button> : <p className="text-sm text-muted">O ditado só existe no Chrome (ou no app desktop do Claude) com a página aberta no claude.ai.</p>}
        </Panel>
      </div>
      <aside className="flex flex-col gap-4">
        <Panel title="Como pegar a legenda">
          <ol className="text-sm pl-4 flex flex-col gap-2 list-decimal">
            <li><b>YouTube:</b> abaixo do vídeo, “…mais” › <i>Mostrar transcrição</i>. Selecione tudo e cole aqui; os tempos vêm junto.</li>
            <li><b>Arquivo .srt ou .vtt:</b> de filmes, séries e cursos. Com o vídeo ou o áudio no aparelho, abra os dois e tudo sincroniza.</li>
            <li><b>Música:</b> cole a letra; cada verso vira uma frase.</li>
            <li><b>Podcast sem transcrição:</b> use “Ouvir junto, ao vivo”.</li>
          </ol>
        </Panel>
        <Panel title="Por que funciona">
          <p className="text-sm text-muted">Frases tiradas do que você realmente quer entender, com uma palavra nova por vez (frases i+1), e revistas no FSRS: é a mineração de frases de quem aprende com séries e podcasts (subs2srs, asbplayer). O Estúdio só sugere o que está perto da sua cobertura de 98%.</p>
        </Panel>
      </aside>
    </div>
  )
}

function MediaPicker({ code, onPick }: { code: string; onPick?: () => void }) {
  const [, set] = useState(0)
  const m = MEDIA[code]
  return (
    <div className="flex flex-wrap items-center gap-2 mt-3 text-sm">
      <label className="btn sm ghost cursor-pointer">{m ? 'Trocar áudio/vídeo' : 'Áudio ou vídeo do aparelho (opcional)'}<input type="file" accept="audio/*,video/*" hidden onChange={e => {
        const f = e.target.files?.[0]; if (!f) return
        if (m) URL.revokeObjectURL(m.url)
        MEDIA[code] = { url: URL.createObjectURL(f), name: f.name, video: f.type.startsWith('video') }
        const s = L(code).studio; if (s) { s.media = f.name; saveStudio(code) }
        e.target.value = ''; set(x => x + 1); onPick?.(); bump()
      }} /></label>
      {m ? <span className="text-muted truncate max-w-[40ch]">{m.name}</span> : <span className="text-muted">Sem arquivo, as frases tocam na voz do Claude.</span>}
    </div>
  )
}


// ---------------- sessão ----------------
function Session({ s }: { s: StudioSess }) {
  const code = app.global.current, d = L(code), lang = byCode(code), lv = d.prof.level
  const caps = useCaps(), ask = useAsk()
  const media = MEDIA[code]
  const timed = !!media && hasTime(s.cues[0])
  const vref = useRef<HTMLVideoElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [cur, setCurRaw] = useState(Math.min(s.pos || 0, Math.max(0, s.cues.length - 1)))
  const setCur = (i: number) => { setCurRaw(i); if (s.pos !== i) { s.pos = i; saveStudio(code, 5000) } }
  const [playing, setPlaying] = useState(false)
  const [subs, setSubs] = useState<'oculta' | 'depois' | 'sempre'>(isBeginner(lv) ? 'sempre' : 'depois')
  const [each, setEach] = useState(false)
  const [loop, setLoop] = useState(false)
  const [hl, setHl] = useState(d.lex.size + d.cards.length >= 300)
  const [rate, setRate] = useState(1)
  const [shown, setShown] = useState<Set<number>>(new Set())
  const [sheet, setSheet] = useState<null | { w: string; s: string }>(null)
  const [drill, setDrill] = useState<null | 'ditado' | 'repetir'>(null)
  const [partial, setPartial] = useState('')
  const [listening, setListening] = useState(false)
  const [sure, setSure] = useState(false)
  const [glosses, setGlosses] = useState<Record<string, Gloss>>({})
  const only = useRef(-1), lastT = useRef(-1)
  const marked = useMemo(() => new Set(s.marked), [s.marked.length, s.id])
  const toks = useMemo(() => s.cues.map(c => tokenize(c.t, code)), [s.cues.length, s.id, code])
  const allText = useMemo(() => s.cues.map(c => c.t).join('\n'), [s.cues.length, s.id])
  const prof = useMemo(() => profile(d, allText, code), [allText, d.lex.size, d.cards.length])
  const ones = useMemo(() => oneT(d, s.cues.map(c => c.t), code).filter(x => !s.mined.includes(x.i)), [allText, d.lex.size, d.cards.length, s.mined.length])
  const v = verdict(prof.cov, prof.total, d.lex.size + d.cards.length)
  const c = s.cues[cur]

  // --- ao vivo: ditado contínuo (até 60 min por sessão) ---
  useEffect(() => {
    const dc = caps.dict; if (!dc || s.kind !== 'live') return
    const t0 = { v: Date.now() }
    const u1 = dc.onPartial?.(({ text }: any) => setPartial(text))
    const u2 = dc.onFinal?.(({ text }: any) => {
      const t = String(text || '').trim(); if (!t) return
      sentences(t, code).forEach(x => s.cues.push({ a: -1, b: -1, t: x }))
      setPartial(''); setCurRaw(s.cues.length - 1); saveStudio(code, 3000); bump()
    })
    const u3 = dc.onState?.(({ state, reason }: any) => {
      setListening(state === 'listening' || state === 'starting')
      if (state === 'listening') t0.v = Date.now()
      if (state === 'idle') { if (reason && !['stopped', 'viewer_stopped'].includes(reason)) toast(reason === 'hidden' ? 'O ditado parou porque a página saiu da tela. Toque em Continuar.' : 'O ditado parou (' + reason + ').') }
    })
    setListening(!!dc.active?.())
    const tick = setInterval(() => { if (dc.active?.()) addListen(code, s, 5) }, 5000)
    return () => { u1?.(); u2?.(); u3?.(); clearInterval(tick) }
  }, [caps.dict, s.id])

  // --- rolagem da transcrição até a fala atual ---
  useEffect(() => {
    const box = listRef.current, el = box?.querySelector<HTMLElement>(`[data-c="${cur}"]`)
    if (box && el) box.scrollTo({ top: el.offsetTop - box.clientHeight / 3, behavior: 'smooth' })
  }, [cur])
  useEffect(() => () => { stopSpeaking() }, [])
  useEffect(() => { if (vref.current) vref.current.playbackRate = rate }, [rate, media?.url])

  // --- tocar ---
  async function playFrom(i: number, single = false) {
    if (i < 0 || i >= s.cues.length) return
    setCur(i); setShown(x => { const n = new Set(x); n.delete(i); return n })
    if (timed) {
      const el = vref.current!; only.current = single ? i : -1
      el.currentTime = s.cues[i].a; el.play().catch(() => {})
      return
    }
    if (!canSpeak()) { toast('Sem voz disponível aqui. Abra um arquivo de áudio ou leia a transcrição.'); return }
    stopSpeaking(); setPlaying(true)
    const end = single || each ? i + 1 : s.cues.length
    let last = Date.now()
    await speak(s.cues.slice(i, end).map((x, k) => ({ text: x.t, id: 'c' + (i + k) })), code, rate, id => { setCur(+String(id).slice(1)); const n = Date.now(); addListen(code, s, (n - last) / 1000); last = n })
    addListen(code, s, (Date.now() - last) / 1000)
    setPlaying(false)
    if (loop && single) return
    if (each && !single && i + 1 < s.cues.length) setCur(i + 1)
  }
  function toggle() {
    if (timed) { const el = vref.current!; if (el.paused) { only.current = -1; el.play().catch(() => {}) } else el.pause(); return }
    if (playing) { stopSpeaking(); setPlaying(false); return }
    playFrom(cur)
  }
  function onTime() {
    const el = vref.current!; const t = el.currentTime
    if (lastT.current >= 0 && !el.paused) addListen(code, s, t - lastT.current)
    lastT.current = t
    const a = s.cues[cur]
    if (a && hasTime(a) && t >= a.b - 0.05 && t < a.b + 0.6) {
      if (loop) { el.currentTime = a.a; return }
      if (each || only.current === cur) { el.pause(); only.current = -1; return }
    }
    const i = cueAt(s.cues, t)
    if (i >= 0 && i !== cur) setCur(i)
  }

  // --- teclado (estilo asbplayer): espaço, ←/→, R repete, S mostra a frase ---
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input,textarea,select') || sheet) return
      if (e.key === ' ') { e.preventDefault(); toggle() }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); playFrom(Math.max(0, cur - 1), each) }
      else if (e.key === 'ArrowRight') { e.preventDefault(); playFrom(Math.min(s.cues.length - 1, cur + 1), each) }
      else if (e.key.toLowerCase() === 'r') playFrom(cur, true)
      else if (e.key.toLowerCase() === 's') setShown(x => new Set(x).add(cur))
    }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })

  const visible = (i: number) => subs === 'sempre' || shown.has(i) || (subs === 'depois' && (i < cur || (i === cur && !playing && (timed ? vref.current?.paused !== false : true))))
  function tap(w: string, i: number) {
    const k = norm(w); if (!k) return
    if (!visible(i)) { setShown(x => new Set(x).add(i)); return }
    if (marked.has(k)) { s.marked = s.marked.filter(x => x !== k); setSheet(null) } else { s.marked = [...s.marked, k]; setSheet({ w, s: s.cues[i].t }) }
    saveStudio(code); bump()
  }
  async function mineCue(i: number) {
    const tk = toks[i].filter(t => t.word)
    let picks = tk.filter(t => marked.has(norm(t.t)))
    if (!picks.length) picks = tk.filter(t => statusOf(d, t.t) === 'new')
    if (!picks.length) { toast('Toque primeiro na palavra que você quer aprender nesta frase.'); return }
    const uniq = [...new Map(picks.map(t => [norm(t.t), t.t])).values()].slice(0, 3)
    const n = await mine(code, s, uniq.map(form => ({ i, form })), ask.run, !!caps.ai)
    toast(n ? `Frase minerada: ${n} ${n === 1 ? 'card novo' : 'cards novos'}.` : 'Essas palavras já tinham card.')
  }
  async function mineOnes() {
    const sel = ones.slice(0, 15)
    const n = await mine(code, s, sel.map(x => ({ i: x.i, form: x.w })), ask.run, !!caps.ai)
    toast(`${n} frases i+1 mineradas para o FSRS.`)
  }
  async function finish() {
    if (s.kind === 'live' && caps.dict?.active?.()) await caps.dict.stop().catch(() => {})
    stopSpeaking(); vref.current?.pause()
    // palavras vistas e não marcadas entram no mapa como conhecidas; marcadas viram cards com a frase
    let words = 0
    toks.forEach(ts => ts.forEach(t => { if (!t.word) return; words++; const k = norm(t.t); if (k.length > 1 && !marked.has(k)) d.lex.add(k) }))
    const have = new Set(d.cards.map(x => x.word))
    const picks = s.marked.filter(m => !have.has(m)).map(m => { const i = toks.findIndex(ts => ts.some(t => norm(t.t) === m)); const form = i >= 0 ? toks[i].find(t => norm(t.t) === m)!.t : m; return { i, form } }).filter(p => p.i >= 0)
    const n = picks.length ? await mine(code, s, picks, ask.run, !!caps.ai) : 0
    saveListen({ id: 'x' + Date.now(), date: today(), title: s.title, kind: 'externo', minutes: Math.round((s.sec || 0) / 6) / 10 }, code)
    const dd = day(code); dd.listened++; dd.words += words; saveDay(code); saveLex(code)
    const enc = encounterEvent(toks.flatMap(ts => ts.filter(t => t.word).map(t => norm(t.t))), { item: s.id, modality: 'listen', src: 'estudio' }); if (enc) logEvent(enc, code)
    logEvent({ kind: 'listen', modality: 'listen', result: 'done', item: s.id, n: Math.round(s.sec || 0), src: 'estudio', meta: { words, marked: s.marked.length, kind: s.kind, title: s.title.slice(0, 80) } }, code)
    d.studio = null; saveStudio(code); setDrill(null)
    toast(`Sessão concluída: ${Math.round((s.sec || 0) / 60)} min de escuta, ${words} palavras, ${n + s.mined.length} frases no FSRS.`)
    bump()
  }

  const pct = (x: number) => (x * 100).toFixed(1).replace('.', ',') + '%'
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_330px] max-[900px]:grid-cols-1 gap-8 items-start">
      <div className="min-w-0">
        <div className="flex flex-wrap justify-between items-baseline gap-2 mb-3">
          <div className="min-w-0"><h2 className="display text-[26px] truncate" style={{ fontFamily: lang.font }}>{s.title}</h2>
            <div className="text-sm text-muted">{s.kind === 'live' ? 'Ao vivo pelo microfone' : s.kind === 'text' ? 'Texto sem tempos' : 'Legenda com tempos'} · {s.cues.length} frases · {Math.round((s.sec || 0) / 60)} min ouvidos</div></div>
          <div className="flex gap-2"><button className="btn sm y" disabled={ask.busy} onClick={finish}>Concluir</button><button className={'btn sm ' + (sure ? '' : 'ghost')} style={sure ? { background: 'var(--red)', borderColor: 'var(--red)' } : undefined} onClick={() => { if (!sure) { setSure(true); setTimeout(() => setSure(false), 4000); return } if (caps.dict?.active?.()) caps.dict.stop().catch(() => {}); stopSpeaking(); d.studio = null; saveStudio(code); bump() }}>{sure ? 'Descartar mesmo?' : 'Descartar'}</button></div>
        </div>
        {s.kind !== 'live' && hasTime(s.cues[0]) && <MediaPicker code={code} />}
        {s.kind !== 'live' && hasTime(s.cues[0]) && !media && s.media && <p className="text-sm text-muted mt-1">Para sincronizar, abra de novo “{s.media}”: o arquivo não sai do seu aparelho.</p>}
        {media && hasTime(s.cues[0]) && <video ref={vref} src={media.url} className={media.video ? 'w-full mt-3 rounded-[10px] bg-ink max-h-[48vh]' : 'hidden'} playsInline
          onPlay={() => { setPlaying(true); lastT.current = vref.current!.currentTime }} onPause={() => { setPlaying(false); lastT.current = -1 }} onTimeUpdate={onTime} />}

        {s.kind === 'live' && <div className="panel mt-3 flex flex-wrap items-center gap-3">
          {listening ? <button className="btn" style={{ background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' }} onClick={() => { caps.dict?.stop().catch(() => {}) }}>■ Parar de ouvir</button>
            : caps.dict ? <button className="btn" onClick={() => { caps.dict.start({ language: code }).catch((x: any) => toast('Não consegui ouvir (' + (x?.code || 'erro') + ').')) }}>● {s.cues.length ? 'Continuar' : 'Começar'} a ouvir</button> : null}
          <span className="text-sm text-muted flex-1 min-w-[14em]">{listening ? (partial ? <span className="font-read text-ink" style={{ fontFamily: lang.font }} lang={code}>{partial}</span> : 'Ouvindo… toque o áudio perto do microfone.') : 'Parado. A transcrição abaixo já pode ser estudada.'}</span>
        </div>}

        {/* fala atual em destaque */}
        {c ? <div className="mt-4 rounded-[14px] bg-ink text-bg p-5 shadow-[var(--pop)]">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <button className="btn sm ghost !text-bg !border-[color-mix(in_oklab,var(--bg)_35%,transparent)]" aria-label="Frase anterior" onClick={() => playFrom(Math.max(0, cur - 1), each)}>‹</button>
            <button className="w-12 h-12 rounded-full bg-y text-yk text-lg grid place-items-center disabled:opacity-40" aria-label={playing ? 'Pausar' : 'Tocar'} disabled={!timed && !canSpeak()} onClick={toggle}>{playing ? '❚❚' : '▶'}</button>
            <button className="btn sm ghost !text-bg !border-[color-mix(in_oklab,var(--bg)_35%,transparent)]" aria-label="Próxima frase" onClick={() => playFrom(Math.min(s.cues.length - 1, cur + 1), each)}>›</button>
            <button className="btn sm ghost !text-bg !border-[color-mix(in_oklab,var(--bg)_35%,transparent)]" onClick={() => playFrom(cur, true)}>↻ Repetir frase</button>
            <select className="input !w-auto !min-h-9 !py-1 text-sm !bg-transparent !text-bg ml-auto" value={rate} onChange={e => setRate(+e.target.value)} aria-label="Velocidade">{[0.7, 0.85, 1, 1.15, 1.3].map(r => <option key={r} value={r} className="text-ink">{String(r).replace('.', ',')}×</option>)}</select>
          </div>
          <div className="text-sm opacity-60 num mb-1">{cur + 1}/{s.cues.length}{hasTime(c) ? ' · ' + fmtT(c.a) : ''}</div>
          <p className={'font-read text-[clamp(20px,2.6vw,26px)] leading-snug transition-[filter] ' + (hl ? 'lxon ' : '') + (visible(cur) ? '' : 'blur-[7px] select-none cursor-pointer')} style={{ fontFamily: lang.font }} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'}
            onClick={() => { if (!visible(cur)) setShown(x => new Set(x).add(cur)) }}>
            {toks[cur]?.map((t, k) => t.word ? <span key={k} tabIndex={0} onClick={e => { e.stopPropagation(); tap(t.t, cur) }} className={'w' + (hl ? wordClass(d, t.t) : '') + (marked.has(norm(t.t)) ? ' on' : '')}>{t.t}</span> : <span key={k}>{t.t}</span>)}
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            {!visible(cur) && <button className="btn sm y" onClick={() => setShown(x => new Set(x).add(cur))}>Mostrar (S)</button>}
            <button className="btn sm y" disabled={ask.busy} onClick={() => mineCue(cur)}>{s.mined.includes(cur) ? '✓ Minerada' : '⛏ Minerar frase'}</button>
            <button className={'btn sm ' + (drill === 'ditado' ? '' : 'ghost !text-bg !border-[color-mix(in_oklab,var(--bg)_35%,transparent)]')} onClick={() => setDrill(x => x === 'ditado' ? null : 'ditado')}>Ditado</button>
            <button className={'btn sm ' + (drill === 'repetir' ? '' : 'ghost !text-bg !border-[color-mix(in_oklab,var(--bg)_35%,transparent)]')} onClick={() => setDrill(x => x === 'repetir' ? null : 'repetir')}>Repetir em voz alta</button>
          </div>
          {ask.node}
        </div> : <div className="mt-4"><Empty title="Nada transcrito ainda">Comece a ouvir: as frases aparecem aqui conforme o ditado entende.</Empty></div>}

        {c && drill && <CueDrill key={cur + drill} code={code} text={c.t} mode={drill} onPlay={() => playFrom(cur, true)} />}

        {/* controles de legenda */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-5 text-sm">
          <span className="flex items-center gap-2"><span className="text-muted">Legenda</span><div className="seg" role="group" aria-label="Legenda">{([['oculta', 'Oculta'], ['depois', 'Depois da frase'], ['sempre', 'Sempre']] as const).map(([k, t]) => <button key={k} aria-pressed={subs === k} onClick={() => setSubs(k)}>{t}</button>)}</div></span>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={each} onChange={e => setEach(e.target.checked)} /> pausar a cada frase</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={loop} onChange={e => setLoop(e.target.checked)} /> repetir em loop</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={hl} onChange={e => setHl(e.target.checked)} /> cores do léxico (azul nova, sublinhado aprendendo)</label>
        </div>

        {/* transcrição */}
        <div ref={listRef} className="relative mt-4 max-h-[62vh] overflow-auto border-y border-line" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'}>
          {s.cues.map((x, i) => (
            <div key={i} data-c={i} className={'flex gap-3 py-2.5 px-1 border-b border-line last:border-0 ' + (i === cur ? 'bg-ysoft' : '')}>
              <button className="flex-none w-12 text-left text-[12px] text-muted num font-sans pt-1" dir="ltr" onClick={() => playFrom(i, true)} aria-label={`Tocar frase ${i + 1}`}>{hasTime(x) ? fmtT(x.a) : i + 1} ▸</button>
              <p className={'m-0 flex-1 font-read text-[18px] leading-relaxed ' + (hl ? 'lxon ' : '') + (visible(i) ? '' : 'blur-[5px] select-none cursor-pointer')} style={{ fontFamily: lang.font }} onClick={() => { if (!visible(i)) setShown(z => new Set(z).add(i)) }}>
                {toks[i].map((t, k) => t.word ? <span key={k} onClick={e => { e.stopPropagation(); tap(t.t, i) }} className={'w' + (hl ? wordClass(d, t.t) : '') + (marked.has(norm(t.t)) ? ' on' : '')}>{t.t}</span> : <span key={k}>{t.t}</span>)}
              </p>
              {s.mined.includes(i) && <span className="flex-none text-ok text-sm pt-1" title="frase minerada" dir="ltr">✓</span>}
            </div>
          ))}
        </div>
        <p className="text-sm text-muted mt-2">Atalhos: espaço toca e pausa, ← → mudam de frase, R repete, S mostra a frase. Toque numa palavra para marcar como desconhecida.</p>
      </div>

      <aside className="flex flex-col gap-4 sticky max-[900px]:static" style={{ top: 'calc(env(safe-area-inset-top,0px) + 80px)' }}>
        <Panel title="Você já entende?">
          <div className="display num text-[44px]" style={{ color: v.tone === 'ok' ? 'var(--ok)' : v.tone === 'red' ? 'var(--red)' : undefined }}>{prof.total && d.lex.size + d.cards.length >= 300 ? pct(prof.cov) : '–'}</div>
          <div className="h-2 rounded-full bg-c0 overflow-hidden mt-2 relative"><i className="absolute inset-y-0 left-0 bg-ink" style={{ width: `${Math.max(0, (prof.cov - 0.85) / 0.15) * 100}%` }} /><i className="absolute inset-y-0 w-0.5 bg-red" style={{ left: `${(0.98 - 0.85) / 0.15 * 100}%` }} /></div>
          <div className="flex justify-between text-[12px] text-muted mt-1"><span>85%</span><span>98%</span><span>100%</span></div>
          <p className="font-semibold mt-3">{v.t}</p><p className="text-sm text-muted">{v.p}</p>
          <p className="text-sm mt-2 num">{prof.total.toLocaleString('pt-BR')} palavras · {prof.fresh} novas · {prof.learning} em aprendizado</p>
          {prof.newTypes.length > 0 && <div className="flex flex-wrap gap-1.5 mt-3">{prof.newTypes.slice(0, 14).map(([w, n]) => <button key={w} className={'chip ' + (marked.has(w) ? 'mark' : '')} style={{ fontFamily: lang.font }} onClick={() => { const i = toks.findIndex(ts => ts.some(t => norm(t.t) === w)); if (i >= 0) { setCur(i); setShown(x => new Set(x).add(i)) } }}>{w}{n > 1 ? <span className="text-muted"> ×{n}</span> : null}</button>)}</div>}
        </Panel>
        <Panel title="Frases i+1">
          <p className="text-sm text-muted mb-2">Frases com uma única palavra nova: as mais fáceis de fixar. Minere estas antes de assistir sem legenda.</p>
          {ones.slice(0, 5).map(x => <button key={x.i} className="block w-full text-left text-sm py-1.5 border-b border-line font-read" style={{ fontFamily: lang.font }} lang={code} onClick={() => { setCur(x.i); setShown(z => new Set(z).add(x.i)) }}>{x.s.split(x.w).map((p, k, a) => <span key={k}>{p}{k < a.length - 1 && <b className="bg-[var(--mark)] text-[var(--markk)] rounded px-0.5">{x.w}</b>}</span>)}</button>)}
          {ones.length ? <button className="btn sm mt-3" disabled={ask.busy || !caps.ai} onClick={mineOnes}>{ask.busy ? 'Minerando…' : `Minerar ${Math.min(15, ones.length)} para o FSRS`}</button> : <p className="text-sm text-muted">Nenhuma pendente.</p>}
        </Panel>
        <Panel title="Nesta sessão">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="display num text-[26px]">{Math.round((s.sec || 0) / 60)}</div><div className="text-[12px] text-muted">min</div></div>
            <div><div className="display num text-[26px]">{s.marked.length}</div><div className="text-[12px] text-muted">marcadas</div></div>
            <div><div className="display num text-[26px]">{s.mined.length}</div><div className="text-[12px] text-muted">mineradas</div></div>
          </div>
          <p className="text-sm text-muted mt-3">Ao concluir, as palavras que você não marcou entram no seu mapa como conhecidas, e as marcadas viram cards com a frase.</p>
        </Panel>
      </aside>
      <AnimatePresence>{sheet && <WordSheet key={sheet.w + sheet.s} w={sheet.w} s={sheet.s} gloss={glosses[norm(sheet.w)]} host={s} save={() => saveStudio(code)} onClose={() => setSheet(null)} onGloss={g => setGlosses(x => ({ ...x, [norm(sheet.w)]: g }))} />}</AnimatePresence>
      {sheet && <div className="h-[70vh]" />}
    </div>
  )
}

/** Ditado ou repetição da frase atual, com comparação palavra por palavra. */
function CueDrill({ code, text, mode, onPlay }: { code: string; text: string; mode: 'ditado' | 'repetir'; onPlay: () => void }) {
  const lang = byCode(code)
  const [typed, setTyped] = useState('')
  const [res, setRes] = useState<null | ReturnType<typeof score>>(null)
  const check = () => {
    const r = score(text, typed, code); setRes(r); const dd = day(code); dd.drills = (dd.drills || 0) + 1; saveDay(code)
    logEvent({ kind: mode === 'ditado' ? 'dictation' : 'shadowing', modality: mode === 'ditado' ? 'listen' : 'speak', result: pctResult(r.pct), item: text.slice(0, 120), src: 'estudio', meta: { score: Math.round(r.pct * 100) / 100 } }, code)
  }
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="panel mt-4" lang={code}>
      <div className="flex flex-wrap items-center gap-2 mb-2" lang="pt"><b>{mode === 'ditado' ? 'Escreva o que ouviu' : 'Ouça e repita em voz alta'}</b><button className="btn sm ghost ml-auto" onClick={onPlay}>▶ Ouvir de novo</button></div>
      {mode === 'ditado'
        ? <textarea className="input font-read text-[18px]" rows={2} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} value={typed} disabled={!!res} onChange={e => setTyped(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (typed.trim() && !res) check() } }} placeholder="…" />
        : <div className="flex flex-wrap items-center gap-2"><Mic value={typed} onText={setTyped} />{typed && <span className="font-read text-muted" style={{ fontFamily: lang.font }}>{typed}</span>}{!useCaps().dict && <span className="text-sm text-muted" lang="pt">Sem microfone aqui: repita e compare lendo a frase.</span>}</div>}
      {!res ? <button className="btn sm mt-2" disabled={!typed.trim()} onClick={check} lang="pt">Comparar</button> : <div className="mt-3" lang="pt">
        <div className="flex justify-between items-baseline"><span className="text-sm text-muted">Sublinhado: faltou ou veio diferente. Riscado: não estava no áudio.</span><span className="display num text-[28px]" style={{ color: res.pct >= .9 ? 'var(--ok)' : res.pct < .6 ? 'var(--red)' : undefined }}>{Math.round(res.pct * 100)}%</span></div>
        <Diff diff={res.diff} />
        <button className="btn sm ghost" onClick={() => { setRes(null); setTyped('') }}>De novo</button>
      </div>}
    </motion.div>
  )
}

export default function Studio() {
  useCaps()
  const code = app.global.current, d = L(code), lang = byCode(code)
  return (
    <div className="gut"><div className="wrap pt-7">
      <div className="mb-5"><h1 className="display text-[clamp(30px,4vw,44px)]">Estúdio de escuta</h1>
        <p className="text-muted max-w-[70ch]">Vídeos, podcasts e músicas reais em {lang.pt.toLowerCase()}, frase a frase, até entender sem legenda.</p></div>
      {d.studio ? <Session key={d.studio.id} s={d.studio} /> : <Start />}
    </div></div>
  )
}
