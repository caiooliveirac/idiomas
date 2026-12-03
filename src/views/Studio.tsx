// Estúdio: mídia real (vídeo, podcast, música) estudada frase a frase, no estilo asbplayer / Language Reactor.
// - Legenda .srt/.vtt, transcrição colada do YouTube ou texto puro; o arquivo de áudio/vídeo é opcional
//   (fica só neste aparelho; sem ele, as frases tocam na voz do Claude).
// - Cada palavra tem o estado do seu mapa (nova, aprendendo, conhecida): a cobertura sai antes de assistir.
// - Minerar: um toque leva a frase inteira para o FSRS, com a palavra-alvo em destaque.
// - Ao vivo: o ditado do app transcreve pelo microfone o que está tocando em outra aba (experimental).
// - Mineração 2.0 (W04): pré-ensino antes do play, seletor com motivo e limite diário, frase rica
//   (tradução, vizinhas, fonte, tempo, clipe do áudio original) e importação de EPUB.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { app, L, bump, day, saveDay, saveLex, saveListen, saveStudio, saveProf, saveCard, addCards, toast, type StudioSess } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { minePrompt, rateWordsPrompt } from '../lib/prompts'
import { tokenize, norm, sentences, today } from '../lib/text'
import { speak, stopSpeaking, canSpeak } from '../lib/claude'
import { parseSubs, cueAt, fmtT, hasTime, type Cue } from '../lib/subs'
import { profile, statusOf, tBands, tBandsLine, verdict, wordClass } from '../lib/words'
import { selectSentences, minedToday, errorWords, difficulty, type Candidate } from '../lib/mining/select'
import { preteach } from '../lib/mining/preteach'
import { buildCtx } from '../lib/mining/context'
import { canClip, recordClip, saveClip } from '../lib/mining/clip'
import { grabFrame, saveFrame } from '../lib/mining/frame'
import { parseEpub, type Book } from '../lib/mining/epub'
import { parsePdf } from '../lib/mining/pdf'
import type { Ratings } from '../lib/mining/types'
import { useAsk, useCaps, Panel, Empty, Mic } from '../ui'
import { score, Diff } from './Train'
import { WordSheet, type Gloss } from './WordSheet'
import { logEvent, pctResult, encounterEvent } from '../lib/events'
import { loadPack, bandOf, type PackIx } from '../data/lang/pack'

type Media = { url: string; name: string; video: boolean }
// o arquivo de mídia vive só nesta aba do navegador; guardado por idioma para sobreviver à troca de seção
const MEDIA: Record<string, Media | undefined> = {}

/** Soma segundos de escuta real no dia e na sessão. */
function addListen(code: string, s: StudioSess, sec: number) {
  if (!(sec > 0) || sec > 30) return
  s.sec = (s.sec || 0) + sec
  const dd = day(code); dd.listenSec += sec; saveDay(code); saveStudio(code, 4000)
}

type Pick = { i: number; form: string; why?: string[]; diff?: number }
const TOPICS: [string, string][] = [['ia', 'Tecnologia e IA'], ['medicina', 'Medicina'], ['outro', 'Outro']]
const capOf = (code: string) => L(code).prof.mineCap ?? 15

/** Frase minerada rica: card com lema, glosa, tradução da frase, vizinhas, fonte, tempo e (com mídia local) o clipe original. */
async function mine(code: string, s: StudioSess, picks: Pick[], run: ReturnType<typeof useAsk>['run'], ai: boolean) {
  const d = L(code), lv = d.prof.level
  // limite diário vale para toda entrada (lista, frase manual, pré-ensino, concluir)
  const left = Math.max(0, capOf(code) - minedToday(d.cards))
  if (picks.length > left) toast(left ? `Limite de hoje (${capOf(code)}): ${picks.length - left} ficaram de fora. Dá para mudar o limite em “Frases para minerar”.` : `Limite de hoje (${capOf(code)} frases) atingido. Dá para mudar em “Frases para minerar”.`)
  picks = picks.slice(0, left)
  if (!picks.length) return 0
  const items = picks.map(p => ({ ...p, s: s.cues[p.i].t, g: null as any }))
  if (ai && items.length) {
    const j = await run<any>(minePrompt(code, lv, items.map(x => ({ w: x.form, s: x.s }))), 'quick')
    ;(j?.items || []).forEach((g: any) => { const it = items.find(x => norm(x.form) === norm(g.w)); if (it) it.g = g })
  }
  const media = MEDIA[code], clips = !!media && hasTime(s.cues[0]) && canClip()
  const stamp = Date.now().toString(36)
  const recs = items.map((x, k) => {
    const r = s.rate?.[norm(x.form)]
    const nw = new Set(tokenize(x.s, code).filter(t => t.word && statusOf(d, t.t) === 'new').map(t => norm(t.t))).size || 1
    const ctx = buildCtx(s.cues, x.i, {
      sess: s.id, src: s.title, url: s.url, lic: s.lic, topic: s.topic, tr: x.g?.tr,
      diff: x.diff ?? difficulty(nw, tokenize(x.s, code).filter(t => t.word).length, 0),
      why: x.why, clip: clips ? 'k' + stamp + k : undefined,
    })
    return { word: norm(x.form), lemma: x.g?.lemma || r?.lemma || x.form, front: x.s.replace(x.form, `**${x.form}**`), de: x.g?.gloss || r?.gloss || '', pt: x.g?.pt || r?.pt || '', translit: x.g?.translit || r?.translit, why: 'Frase minerada de ' + s.title, ctx }
  })
  const n = addCards(recs, 'estudio', s.title, code)
  items.forEach(x => { if (!s.mined.includes(x.i)) s.mined.push(x.i) })
  items.forEach(x => logEvent({ kind: 'mine', modality: 'listen', result: 'done', item: norm(x.form), src: 'estudio', meta: { cue: x.i, title: s.title.slice(0, 80), ...(x.diff ? { diff: x.diff } : {}), ...(s.topic ? { topic: s.topic } : {}) } }, code))
  saveStudio(code); bump()
  if (clips) {
    const made = d.cards.filter(c => c.ctx?.clip && recs.some(r => r.ctx.clip === c.ctx!.clip))
    clipAll(code, media!.url, made)
  }
  // W16 (I-23): com vídeo local, a imagem do momento entra no card (quadro do meio da fala)
  if (media?.video && hasTime(s.cues[0])) {
    const made = d.cards.filter(c => c.ctx?.sess === s.id && typeof c.ctx.a === 'number' && !c.ctx.img && recs.some(r => r.ctx.a === c.ctx!.a && r.front === c.front))
    frameAll(code, media.url, made)
  }
  return n
}

/** Grava os clipes em fila, em segundo plano (tocam em silêncio, um de cada vez). */
let clipChain: Promise<unknown> = Promise.resolve()
function clipAll(code: string, url: string, cards: ReturnType<typeof L>['cards']) {
  cards.forEach(c => {
    clipChain = clipChain.then(async () => {
      const x = c.ctx!, blob = typeof x.a === 'number' && typeof x.b === 'number' ? await recordClip(url, x.a, x.b) : null
      const id = blob ? await saveClip(code, blob) : null
      if (id) x.clip = id; else delete x.clip
      saveCard(c, code)
    })
  })
  clipChain = clipChain.then(() => { if (cards.some(c => c.ctx?.clip)) toast('Áudio original guardado nos cards.') })
}

/** Quadros do vídeo, na mesma fila dos clipes (um <video> escondido de cada vez). */
function frameAll(code: string, url: string, cards: ReturnType<typeof L>['cards']) {
  if (!cards.length) return
  cards.forEach(c => {
    clipChain = clipChain.then(async () => {
      const x = c.ctx!, blob = typeof x.a === 'number' ? await grabFrame(url, x.a, typeof x.b === 'number' ? x.b : x.a) : null
      const id = blob ? await saveFrame(code, blob) : null
      if (id) { x.img = id; saveCard(c, code) }
    })
  })
  clipChain = clipChain.then(() => { if (cards.some(c => c.ctx?.img)) toast('Imagem do momento guardada nos cards.') })
}

// ---------------- início: trazer mídia ----------------
function Start() {
  const code = app.global.current, d = L(code), lang = byCode(code)
  const caps = useCaps()
  const [raw, setRaw] = useState('')
  const [title, setTitle] = useState('')
  const [err, setErr] = useState('')
  const [topic, setTopic] = useState('ia')
  const [url, setUrl] = useState('')
  const [lic, setLic] = useState('')
  const [book, setBook] = useState<Book | null>(null)
  const open = (cues: Cue[], kind: StudioSess['kind'], t: string) => {
    const link = /^https:\/\//.test(url.trim()) ? url.trim() : undefined
    d.studio = { id: 's' + Date.now(), title: t || 'Mídia real', kind, cues: cues.slice(0, 2500), marked: [], mined: [], pos: 0, sec: 0, created: Date.now(), media: MEDIA[code]?.name, topic, ...(link ? { url: link } : {}), ...(lic.trim() ? { lic: lic.trim().slice(0, 80) } : {}) }
    saveStudio(code, 0); bump()
  }
  function fromText() {
    const { cues, kind } = parseSubs(raw, code)
    if (cues.length < 2) { setErr('Não encontrei frases suficientes. Cole a legenda (.srt/.vtt), a transcrição do YouTube ou o texto.'); return }
    open(cues, kind, title.trim())
  }
  async function epub(f: File) {
    setErr('')
    try { const b = await parseEpub(await f.arrayBuffer()); if (!b.chapters.length) throw new Error('vazio'); setBook(b); if (!title) setTitle(b.title) }
    catch (x: any) { setBook(null); setErr(x?.message === 'drm' ? 'Este EPUB tem DRM: o app não consegue abrir. Use um livro sem proteção.' : 'Não consegui ler este EPUB (' + (x?.message || 'erro') + ').') }
  }
  async function pdf(f: File) {
    setErr('')
    try { const b = await parsePdf(await f.arrayBuffer(), f.name); if (!b.chapters.length) throw new Error('sem_texto'); setBook(b); if (!title) setTitle(b.title) }
    catch (x: any) {
      setBook(null)
      const m = x?.message
      setErr(m === 'encrypted' ? 'Este PDF é protegido por senha ou cifrado: o app não consegue abrir.'
        : m === 'sem_texto' ? 'Este PDF não tem texto selecionável (parece escaneado). Sem OCR no app: use um PDF de texto ou cole o texto.'
        : m === 'codificacao' ? 'As fontes deste PDF não dizem quais letras são (o texto sairia ilegível). Abra o PDF, selecione tudo e cole aqui.'
        : 'Não consegui ler este PDF (' + (m || 'erro') + '). Abra o arquivo, selecione tudo e cole aqui.')
    }
  }
  function openChapter(b: Book, k: number) {
    const ch = b.chapters[k]
    open(ch.paras.flatMap(p => sentences(p, code)).map(t => ({ a: -1, b: -1, t })), 'text', `${b.title} · ${ch.title}`)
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
            <label className="btn ghost cursor-pointer">Livro .epub<input type="file" accept=".epub,application/epub+zip" hidden onChange={e => { const f = e.target.files?.[0]; if (f) epub(f); e.target.value = '' }} /></label>
            <label className="btn ghost cursor-pointer">PDF<input type="file" accept=".pdf,application/pdf" hidden onChange={e => { const f = e.target.files?.[0]; if (f) pdf(f); e.target.value = '' }} /></label>
          </div>
          <div className="flex flex-wrap items-end gap-2 mt-3">
            <span className="field">Tema<div className="seg" role="group" aria-label="Tema">{TOPICS.map(([k, t]) => <button key={k} aria-pressed={topic === k} onClick={() => setTopic(k)}>{t}</button>)}</div></span>
            <label className="field flex-[1_1_200px]">Link da fonte (opcional)<input className="input" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…" inputMode="url" /></label>
            <label className="field flex-[0_1_160px]">Licença (opcional)<input className="input" value={lic} onChange={e => setLic(e.target.value)} placeholder="ex.: CC BY 4.0" /></label>
          </div>
          {book && <div className="mt-3 border-t border-line pt-3">
            <div className="text-sm"><b>{book.title}</b>{book.author ? ' · ' + book.author : ''} · {book.chapters.length} {book.chapters[0]?.title.startsWith('Página') ? 'partes' : 'capítulos'}. Escolha um: o app mostra quanto você já conhece em cada.</div>
            <div className="mt-2 max-h-[260px] overflow-auto">{book.chapters.map((ch, k) => {
              const txt = ch.paras.join('\n'), pr = profile(d, txt, code)
              return <button key={k} className="flex w-full justify-between gap-3 text-left text-sm py-1.5 border-b border-line" onClick={() => openChapter(book, k)}>
                <span className="truncate">{ch.title}</span><span className="text-muted num flex-none">{pr.total.toLocaleString('pt-BR')} palavras{d.lex.size + d.cards.length >= 300 ? ' · ' + Math.round(pr.cov * 1000) / 10 + '% conhecido' : ''}</span></button>
            })}</div>
          </div>}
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
            <li><b>Livro EPUB</b> (sem DRM): cada capítulo vira uma sessão, com a cobertura de cada um antes de abrir.</li>
            <li><b>PDF</b> de texto (artigo, apostila, livro): blocos de ~1.500 palavras viram sessões, como os capítulos do EPUB. PDF escaneado ou cifrado não abre: aí, selecione tudo, copie e cole aqui.</li>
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


/** Destaca as palavras-alvo dentro da frase. */
function hiTargets(sent: string, targets: string[], code: string) {
  const set = new Set(targets.map(norm))
  return tokenize(sent, code).map((t, k) => t.word && set.has(norm(t.t)) ? <b key={k} className="bg-[var(--mark)] text-[var(--markk)] rounded px-0.5">{t.t}</b> : <span key={k}>{t.t}</span>)
}

/** Antes do play: as palavras que mais sobem a cobertura desta mídia (pré-ensino, FINDINGS I-26). */
function PreTeachPanel({ code, s, pre, sents, busy, ai, onRate, onLearn, onKnow, onDone }: { code: string; s: StudioSess; pre: ReturnType<typeof preteach>; sents: string[]; busy: boolean; ai: boolean; onRate: () => void; onLearn: (k: string, w: string, i: number) => void; onKnow: (k: string) => void; onDone: () => void }) {
  const lang = byCode(code), d = L(code)
  const pct = (x: number) => (x * 100).toFixed(1).replace('.', ',') + '%'
  const small = d.lex.size + d.cards.length < 300
  return (
    <motion.section initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="panel mt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="display text-[20px]">Antes de dar play</h2>
        {!small && <span className="text-sm text-muted num">cobertura {pct(pre.covNow)} → {pct(pre.covAfter)} com estas {pre.words.length}</span>}</div>
      <p className="text-sm text-muted mt-1 mb-3">As palavras novas que mais se repetem nesta mídia. Conheça-as agora e a escuta fica mais perto dos 98%.</p>
      <div className="flex flex-col">
        {pre.words.map(x => {
          const r = s.rate?.[x.k], st = statusOf(d, x.w)
          return <div key={x.k} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2 border-b border-line last:border-0 items-center">
            <div className="min-w-0">
              <div><b className="font-read text-[18px]" style={{ fontFamily: lang.font }} lang={code}>{r?.lemma || x.w}</b>{r?.translit && <span className="text-sm text-muted"> · {r.translit}</span>}<span className="text-sm text-muted num"> · {x.n}×</span>{r?.pt && <span className="text-sm"> · {r.pt}</span>}</div>
              {r?.gloss && <div className="text-sm text-muted">{r.gloss}</div>}
              <div className="text-sm text-muted truncate font-read" style={{ fontFamily: lang.font }} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'}>{hiTargets(sents[x.first], [x.w], code)}</div>
            </div>
            {st === 'new' ? <div className="flex gap-1.5"><button className="btn sm" disabled={busy} onClick={() => onLearn(x.k, x.w, x.first)}>Aprender</button><button className="btn sm ghost" onClick={() => onKnow(x.k)}>Já sei</button></div>
              : <span className="text-sm text-ok">{st === 'learning' ? '✓ card' : '✓ conhecida'}</span>}
          </div>
        })}
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <button className="btn sm y" onClick={onDone}>Pronto, dar play</button>
        {ai && !pre.words.every(x => s.rate?.[x.k]) && <button className="btn sm ghost" disabled={busy} onClick={onRate}>{busy ? 'Perguntando…' : 'Ver significados (Claude)'}</button>}
      </div>
    </motion.section>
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
  const sents = useMemo(() => s.cues.map(c => c.t), [s.cues.length, s.id])
  const bands = useMemo(() => tBands(d, sents, code), [allText, d.lex.size, d.cards.length, code])
  const errs = useMemo(() => errorWords(d.prof.gapEx, code), [d.prof.gapEx.length, code])
  const [rv, setRv] = useState(0) // muda quando chegam avaliações do Claude
  const today0 = minedToday(d.cards)
  const [pack, setPack] = useState<PackIx | null>(null)
  useEffect(() => { let live = true; setPack(null); loadPack(code).then(ix => live && setPack(ix)); return () => { live = false } }, [code])
  const band = useMemo(() => pack ? (w: string) => bandOf(pack, w) : undefined, [pack])
  const ones: Candidate[] = useMemo(() => selectSentences(d, sents, code, { cap: capOf(code), minedToday: today0, mined: s.mined, errs, ratings: s.rate, times: s.cues, band }), [allText, d.lex.size, d.cards.length, s.mined.length, rv, today0, d.prof.mineCap, band])
  const pre = useMemo(() => preteach(d, sents, code, { ratings: s.rate }), [allText, d.lex.size, d.cards.length, rv])
  async function rateWords() {
    const base = selectSentences(d, sents, code, { mined: s.mined, errs, band }).slice(0, 30)
    const ws = new Map<string, { w: string; s: string }>()
    pre.words.forEach(x => ws.set(x.k, { w: x.w, s: sents[x.first] }))
    base.forEach(c => c.targets.forEach(w => { const k = norm(w); if (!ws.has(k) && ws.size < 40) ws.set(k, { w, s: c.s }) }))
    const todo = [...ws.values()].filter(x => !s.rate?.[norm(x.w)])
    if (!todo.length) return
    const j = await ask.run<any>(rateWordsPrompt(code, lv, todo, TOPICS.find(t => t[0] === s.topic)?.[1].toLowerCase()), 'quick')
    if (!j?.items) return
    const r: Ratings = { ...(s.rate || {}) }
    j.items.forEach((x: any) => { if (x?.w) r[norm(x.w)] = { lemma: x.lemma, f: +x.f || undefined, rel: +x.rel || 0, skip: !!x.skip, gloss: x.gloss, pt: x.pt, translit: x.translit } })
    s.rate = r; saveStudio(code); setRv(x => x + 1)
  }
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
    const cand = ones.find(x => x.i === i)
    const n = await mine(code, s, uniq.map(form => ({ i, form, why: cand?.why || ['escolhida por você'], diff: cand?.diff })), ask.run, !!caps.ai)
    toast(n ? `Frase minerada: ${n} ${n === 1 ? 'card novo' : 'cards novos'}.` : 'Essas palavras já tinham card.')
  }
  async function mineOnes() {
    const sel = ones.slice(0, 15)
    const n = await mine(code, s, sel.map(x => ({ i: x.i, form: x.target, why: x.why, diff: x.diff })), ask.run, !!caps.ai)
    toast(`${n} frases mineradas para o FSRS, com contexto e fonte.`)
  }
  async function learnPre(k: string, w: string, i: number) {
    const n = await mine(code, s, [{ i, form: w, why: ['pré-ensino: sobe a cobertura desta mídia'] }], ask.run, !!caps.ai)
    toast(n ? `“${w}” virou card com a frase.` : `“${w}” já tinha card.`)
  }
  function knowPre(k: string) { d.lex.add(k); saveLex(code); bump() }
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

        {s.kind !== 'live' && !s.pre && pre.words.length > 0 && <PreTeachPanel code={code} s={s} pre={pre} sents={sents} busy={ask.busy} ai={!!caps.ai} onRate={rateWords} onLearn={learnPre} onKnow={knowPre} onDone={() => { s.pre = true; saveStudio(code); bump() }} />}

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
          {bands.n > 0 && <p className="text-sm text-muted mt-2">{bands.t0} já suas · {bands.t1} com 1 nova · {bands.t2} com 2 · {bands.t3} com 3 ou mais</p>}
          {bands.n > 0 && <p className="text-sm">{tBandsLine(bands, d.lex.size + d.cards.length)}</p>}
          {prof.newTypes.length > 0 && <div className="flex flex-wrap gap-1.5 mt-3">{prof.newTypes.slice(0, 14).map(([w, n]) => <button key={w} className={'chip ' + (marked.has(w) ? 'mark' : '')} style={{ fontFamily: lang.font }} onClick={() => { const i = toks.findIndex(ts => ts.some(t => norm(t.t) === w)); if (i >= 0) { setCur(i); setShown(x => new Set(x).add(i)) } }}>{w}{n > 1 ? <span className="text-muted"> ×{n}</span> : null}</button>)}</div>}
        </Panel>
        <Panel title="Frases para minerar">
          <p className="text-sm text-muted mb-2">Primeiro as frases com uma palavra nova só; depois as que repetem nesta mídia, as do seu tema e as ligadas aos seus erros. Uma frase por palavra.</p>
          {ones.slice(0, 5).map(x => <button key={x.i} className="block w-full text-left py-2 border-b border-line" onClick={() => { setCur(x.i); setShown(z => new Set(z).add(x.i)) }}>
            <span className="block text-sm font-read" style={{ fontFamily: lang.font }} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'}>{hiTargets(x.s, x.targets, code)}</span>
            <span className="flex flex-wrap gap-1 mt-1">{x.why.slice(0, 3).map(w => <span key={w} className="tag">{w}</span>)}<span className="tag" title="dificuldade estimada">nível {x.diff}/5</span></span>
          </button>)}
          {ones.length ? <button className="btn sm mt-3" disabled={ask.busy || !caps.ai} onClick={mineOnes}>{ask.busy ? 'Minerando…' : `Minerar ${Math.min(15, ones.length)} para o FSRS`}</button>
            : <p className="text-sm text-muted">{today0 >= capOf(code) ? `Limite de hoje atingido (${capOf(code)} frases). Amanhã tem mais; o resto fica para a escuta.` : 'Nenhuma pendente.'}</p>}
          <label className="flex items-center gap-2 text-sm text-muted mt-3">Limite por dia
            <select className="input !w-auto !min-h-8 !py-0.5" value={capOf(code)} onChange={e => { d.prof.mineCap = +e.target.value; saveProf(code); bump() }}>{[5, 10, 15, 25, 40].map(n => <option key={n} value={n}>{n}</option>)}</select>
            <span className="num">· hoje {today0}</span></label>
          {caps.ai && <button className="btn sm ghost mt-2" disabled={ask.busy} onClick={rateWords}>{s.rate ? 'Reavaliar palavras com o Claude' : 'Avaliar frequência e tema com o Claude'}</button>}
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
  const lang = byCode(code), cap = useCaps()   // hook no topo: chamado dentro do ramo de 'repetir' ele mudava a ordem dos hooks (lint P4)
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
        : <div className="flex flex-wrap items-center gap-2"><Mic value={typed} onText={setTyped} />{typed && <span className="font-read text-muted" style={{ fontFamily: lang.font }}>{typed}</span>}{!cap.dict && <span className="text-sm text-muted" lang="pt">Sem microfone aqui: repita e compare lendo a frase.</span>}</div>}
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
