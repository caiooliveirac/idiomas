import { useEffect, useMemo, useRef, useState } from 'react'
import { useSessionHold } from '../lib/sessionGuard'
import { motion } from 'motion/react'
import { app, L, bump, day, saveDay, saveProf, type VocabTest } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { vocabTestPrompt, vocabAssistPrompt } from '../lib/prompts'
import { loadPack, credit } from '../data/lang/pack'
import { buildVocabTest, packSelfSufficient, testItems } from '../data/lang/vocabtest'
import { sentences, tokenize, norm, wordDiff, today, countWords } from '../lib/text'
import { speak, stopSpeaking, canSpeak } from '../lib/claude'
import { useAsk, useCaps, Empty } from '../ui'
import { compare, type Report } from '../lib/speech/compare'
import { SpeechReport, SelfRate } from '../lib/speech/Report'
import { useListen } from '../lib/speech/useListen'
import { canRecord, recordBlocked, startRecording, type Rec } from '../lib/speech/recorder'
import { loadSpeech, saveSpeech } from '../lib/speech/history'
import { MODS, MOD_PT, keyOf, nextMod, pick, proven, record, summary, type Mod, type SpeechMeta, type Try } from '../lib/speech/cycle'
import { logEvent, pctResult } from '../lib/events'
import { speechEncounter } from '../lib/speech/events'

type Mode = 'ciclo' | 'ditado' | 'shadowing' | 'vocab'

/** Encontro das palavras da frase (adendo do Meta, I-88), além do evento da atividade que o W01 já grava. */
const meet = (t: string, code: string, mod: Mod, opts: Parameters<typeof speechEncounter>[3] = {}) => { const e = speechEncounter(t, code, mod, opts); if (e) logEvent(e, code) }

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
  // W01: com kind, além de contar o treino do dia, grava o evento
  const log = (kind?: 'dictation' | 'shadowing', pct = 0, meta: Record<string, string | number | boolean> = {}) => {
    const dd = day(); dd.drills = (dd.drills || 0) + 1; saveDay()
    if (kind && cur) logEvent({ kind, modality: kind === 'dictation' ? 'listen' : 'speak', result: pctResult(pct), item: cur.t.slice(0, 120), src: 'treino', meta: { score: Math.round(pct * 100) / 100, ...meta } }, code)
  }
  return { list, i, cur, next: () => setI(x => x + 1), log }
}

/** Toca a frase e mede quanto a voz do modelo levou (só quando toca até o fim), para comparar o ritmo do aluno. */
function PlayBar({ text, code, slow, setSlow, onPlayed, label = '▶ Ouvir a frase' }: { text: string; code: string; slow: boolean; setSlow: (b: boolean) => void; onPlayed?: (ms: number) => void; label?: string }) {
  const [on, setOn] = useState(false)
  const run = useRef(0) // cada toque em Parar (ou desmontagem) invalida a medida em curso
  useEffect(() => () => { run.current++ }, [])
  if (!canSpeak()) return <p className="text-sm text-muted">A voz só funciona com a página aberta no claude.ai.</p>
  return <div className="flex flex-wrap gap-2 items-center">
    <button className="btn y" onClick={async () => {
      if (on) { run.current++; stopSpeaking(); setOn(false); return }
      setOn(true); const t0 = performance.now(), me = ++run.current; let ok = true
      // speak() resolve também quando é interrompido ou falha (ele mesmo avisa o erro); só conta a reprodução que não foi cancelada.
      await speak([{ text }], code, slow ? 0.75 : 1).catch(() => { ok = false })
      if (me !== run.current) return
      setOn(false); const ms = performance.now() - t0
      if (ok && ms > 400) onPlayed?.(ms)
    }}>{on ? '■ Parar' : label}</button>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={slow} onChange={e => setSlow(e.target.checked)} /> devagar</label>
  </div>
}

/** Gravar a própria voz e ouvir em seguida (quando a moldura do Artifact deixa usar o microfone). */
function SelfRecorder() {
  const [rec, setRec] = useState<Rec | null>(null)
  const [url, setUrl] = useState('')
  const [blocked, setBlocked] = useState(recordBlocked())
  const live = useRef<{ rec: Rec | null; url: string }>({ rec: null, url: '' })
  live.current = { rec, url }
  // Ao trocar de modo ou sair, para o microfone e libera o áudio atuais (não os do primeiro render).
  useEffect(() => () => { live.current.rec?.cancel(); if (live.current.url) URL.revokeObjectURL(live.current.url) }, [])
  if (!canRecord()) return null
  if (blocked) return <p className="text-xs text-muted m-0" lang="pt">A gravação local está bloqueada nesta janela (o Artifact não libera o microfone para a página). O ditado continua funcionando.</p>
  return <div className="flex flex-wrap items-center gap-2 text-sm" lang="pt">
    <button className={'btn sm ' + (rec ? '' : 'ghost')} style={rec ? { background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' } : undefined} onClick={async () => {
      if (rec) { const r = await rec.stop(); setRec(null); if (r) { if (url) URL.revokeObjectURL(url); setUrl(r.url) } return }
      try { setRec(await startRecording()) } catch { setBlocked(true) }
    }}>{rec ? '■ Parar gravação' : '◉ Gravar para me ouvir'}</button>
    {url && <audio controls src={url} className="h-9 max-w-full" />}
    {rec && <span className="text-muted">gravando no aparelho; nada sai da página</span>}
  </div>
}

export function Dictation({ code }: { code: string }) {
  const lang = byCode(code), lv = L(code).prof.level
  const { list, i, cur, next, log } = useDrill(code)
  const [typed, setTyped] = useState('')
  const [res, setRes] = useState<null | Report>(null)
  const [slow, setSlow] = useState(isBeginner(lv))
  const [hist, setHist] = useState<number[]>([])
  useSessionHold('ditado', !!typed.trim() && !res)
  if (!cur) return <Empty title="Sem frases para o ditado">Abra uma leitura ou crie alguns cards: as frases vêm de lá, sempre no seu nível.</Empty>
  const check = () => {
    const r = compare(cur.t, typed, code); setRes(r); setHist(h => [...h, r.coverage]); log('dictation', r.coverage)
    loadSpeech(code).then(m => { record(m, cur.t, { m: 'digitar', s: r.coverage, d: today() }, cur.src); saveSpeech(code) })
    meet(cur.t, code, 'digitar', { report: r, src: 'treino' })
  }
  return <div className="flex flex-col gap-3" lang={code}>
    <div className="text-sm text-muted" lang="pt">Frase {i % list.length + 1} de {list.length} · {cur.src}{hist.length > 0 && ` · média ${Math.round(100 * hist.reduce((a, b) => a + b, 0) / hist.length)}%`}</div>
    <PlayBar text={cur.t} code={code} slow={slow} setSlow={setSlow} />
    <textarea className="input font-read text-[18px]" rows={3} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} value={typed} disabled={!!res} onChange={e => setTyped(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!res && typed.trim()) check() } }} placeholder="Escreva o que ouviu…" />
    {!res ? <div><button className="btn" disabled={!typed.trim()} onClick={check}>Conferir</button></div> : <>
      <SpeechReport r={res} what="ditado" code={code} font={lang.font} rtl={lang.rtl} />
      <p className="font-read text-[18px]" style={{ fontFamily: lang.font }} dir={lang.rtl ? 'rtl' : 'ltr'} lang={code}>{cur.t}</p>
      <div><button className="btn" onClick={() => { setTyped(''); setRes(null); next() }}>Próxima frase</button></div>
    </>}
  </div>
}

// Etapas de shadowing (Kadota 2019; Hamada 2016/2018): do ouvir passivo à repetição colada no áudio.
type Stage = 'murmurar' | 'paralela' | 'shadowing' | 'repetir'
const STAGES: [Stage, string, string][] = [
  ['murmurar', '1 · Murmurar', 'Ouça e murmure junto, baixinho, sem o texto. Só o som e o ritmo, sem se preocupar com as palavras.'],
  ['paralela', '2 · Leitura paralela', 'Leia em voz alta junto com o áudio, vendo o texto, colando na velocidade e na entonação.'],
  ['shadowing', '3 · Shadowing', 'Sem o texto, repita logo atrás do áudio (meio segundo de atraso), como uma sombra. Use fone para o microfone não pegar o áudio.'],
  ['repetir', '4 · Repetir e medir', 'Ouça a frase inteira, depois repita de memória. Esta é a etapa medida: o reconhecedor de voz não funciona com o áudio tocando ao mesmo tempo.'],
]

export function Shadowing({ code }: { code: string }) {
  const lang = byCode(code), lv = L(code).prof.level
  const { list, i, cur, next, log } = useDrill(code)
  const [slow, setSlow] = useState(isBeginner(lv))
  const [st, setSt] = useState<Stage>('murmurar')
  const [see, setSee] = useState(false)
  const [res, setRes] = useState<null | Report>(null)
  const [self, setSelf] = useState<number | undefined>()
  const [reps, setReps] = useState(0)
  const modelMs = useRef(0)
  const l = useListen(code, h => { const r = compare(cur.t, h.text, code, { durMs: h.ms, modelMs: modelMs.current }); setRes(r); log() })
  useEffect(() => { setSee(st === 'paralela'); setRes(null); setSelf(undefined) }, [st])
  // W22: microfone aberto ou fala ouvida ainda sem autoavaliação seguram a atualização
  useSessionHold('shadowing', l.on || (!!res && self == null))
  if (!cur) return <Empty title="Sem frases para repetir">Abra uma leitura ou crie alguns cards: as frases vêm de lá.</Empty>
  const saveTry = (k: number) => {
    setSelf(k)
    // Só a etapa medida (ou a fala sem ditado nenhum) entra no histórico do ciclo; murmurar e ler junto são aquecimento.
    logEvent({ kind: 'shadowing', modality: 'speak', result: pctResult(res ? res.coverage : [0.4, 0.75, 1][k]), item: cur.t.slice(0, 120), src: 'treino', meta: { stage: st, self: k, asr: !!res, ...(res ? { score: Math.round(res.coverage * 100) / 100 } : {}) } }, code)
    meet(cur.t, code, 'falar', { report: res || undefined, stage: st })
    if (st !== 'repetir') { log(); return }
    loadSpeech(code).then(m => { record(m, cur.t, { m: 'falar', s: res ? res.coverage : [0.4, 0.75, 1][k], self: k, asr: !!res, d: today() }, cur.src); saveSpeech(code) })
  }
  const nextOne = () => { setRes(null); setSelf(undefined); setReps(0); modelMs.current = 0; next() }
  const sInfo = STAGES.find(s => s[0] === st)!
  return <div className="flex flex-col gap-3">
    <div className="seg flex-wrap max-w-full" role="group" aria-label="Etapa">{STAGES.map(([k, t]) => <button key={k} aria-pressed={st === k} className="min-h-9" onClick={() => setSt(k)}>{t}</button>)}</div>
    <p className="text-sm m-0">{sInfo[2]}</p>
    <div className="text-sm text-muted">Frase {i % list.length + 1} de {list.length} · {cur.src}{reps > 0 && ` · ${reps}× ouvida`}</div>
    <div className="flex flex-wrap gap-2 items-center">
      <PlayBar text={cur.t} code={code} slow={slow} setSlow={setSlow} onPlayed={ms => { modelMs.current = ms; setReps(r => r + 1) }} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={see} onChange={e => setSee(e.target.checked)} /> ver o texto</label>
    </div>
    {see && <p className="font-read text-[21px]" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} lang={code}>{cur.t}</p>}
    {st === 'repetir' && (l.available ? <div className="flex flex-wrap gap-2 items-center">
      <button className={'btn ' + (l.on ? '' : 'ghost')} style={l.on ? { background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' } : undefined} disabled={!reps && !l.on} onClick={() => { setRes(null); setSelf(undefined); l.toggle() }}>{l.on ? '■ Terminei' : '● Repetir agora'}</button>
      {!reps && <span className="text-sm text-muted">Ouça a frase primeiro.</span>}
      {l.partial && <span className="font-read text-muted" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} lang={code}>{l.partial}</span>}
      {l.err && <span className="text-sm text-red">{l.err}</span>}
    </div> : <p className="text-sm text-muted m-0">Sem ditado nesta janela (ele existe no Chrome e no app desktop do Claude). Repita em voz alta e avalie você mesmo abaixo.</p>)}
    <SelfRecorder />
    {res && <SpeechReport r={res} what="fala" code={code} font={lang.font} rtl={lang.rtl} rate={slow ? 0.75 : 1} />}
    {(res || st !== 'repetir' || !l.available) && <SelfRate value={self} onPick={saveTry} />}
    {(res || self != null) && <div className="flex gap-2 flex-wrap">
      <button className="btn ghost" onClick={() => { setRes(null); setSelf(undefined) }}>Repetir esta</button>
      <button className="btn" onClick={nextOne}>Próxima frase</button>
    </div>}
  </div>
}

// ---------- Ciclo: o mesmo item ouvido, digitado e falado ----------
const UNDERSTOOD = ['Não entendi', 'Entendi parte', 'Entendi tudo'] as const

export function Cycle({ code }: { code: string }) {
  const lang = byCode(code), lv = L(code).prof.level
  const list = useMemo(() => pool(code), [code])
  const [meta, setMeta] = useState<SpeechMeta | null>(null)
  const [cur, setCur] = useState<null | { t: string; src: string; mod: Mod }>(null)
  const [slow, setSlow] = useState(isBeginner(lv))
  const [typed, setTyped] = useState('')
  const [res, setRes] = useState<null | Report>(null)
  const [heard, setHeard] = useState<number | null>(null)
  const [self, setSelf] = useState<number | undefined>()
  const [played, setPlayed] = useState(0)
  const [, force] = useState(0)
  const modelMs = useRef(0)
  useEffect(() => { let live = true; loadSpeech(code).then(m => { if (!live) return; setMeta(m); setCur(pick(list, m)) }); return () => { live = false } }, [code, list])
  const l = useListen(code, h => { if (!cur) return; const r = compare(cur.t, h.text, code, { durMs: h.ms, modelMs: modelMs.current }); setRes(r) })
  // W22: seguram a atualização o texto digitado sem conferir e, na fala, o microfone aberto ou a fala ouvida ainda sem autoavaliação
  useSessionHold('ciclo', (!!typed.trim() && !res) || (cur?.mod === 'falar' && self == null && (l.on || !!res)))
  if (!list.length) return <Empty title="Sem frases para o ciclo">Abra uma leitura ou crie alguns cards: as frases vêm de lá, sempre no seu nível.</Empty>
  if (!meta || !cur) return <p className="text-muted">Carregando…</p>
  const rec = meta.items[keyOf(cur.t)]
  const done = (s: number, extra: Partial<Try> = {}, report?: Report) => {
    record(meta, cur.t, { m: cur.mod, s, d: today(), ...extra }, cur.src); saveSpeech(code)
    meet(cur.t, code, cur.mod, { report })
    logEvent({ kind: cur.mod === 'ouvir' ? 'listen' : cur.mod === 'digitar' ? 'dictation' : 'shadowing', modality: cur.mod === 'ouvir' ? 'listen' : cur.mod === 'digitar' ? 'write' : 'speak', result: pctResult(s), item: cur.t.slice(0, 120), src: 'treino', meta: { cycle: true, score: Math.round(s * 100) / 100 } }, code)
    const dd = day(); dd.drills = (dd.drills || 0) + 1; saveDay(); force(x => x + 1) }
  const advance = () => {
    stopSpeaking(); setTyped(''); setRes(null); setHeard(null); setSelf(undefined); setPlayed(0); modelMs.current = 0
    const r = meta.items[keyOf(cur.t)], nm = nextMod(r)
    // Mesma frase na próxima modalidade se acabou de provar esta; senão, outra frase (espaçar, não martelar).
    setCur(nm && proven(r, cur.mod) && nm !== cur.mod ? { ...cur, mod: nm } : pick(list, meta, cur.t))
  }
  const sum = summary(meta)
  const showText = cur.mod === 'ouvir' ? heard != null : cur.mod === 'digitar' ? !!res : !!res || self != null
  const finished = cur.mod === 'ouvir' ? heard != null : cur.mod === 'digitar' ? !!res : self != null
  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-2 text-sm" lang="pt">
      {MODS.map(m => <span key={m} className={'rounded-full px-3 py-1 border ' + (m === cur.mod ? 'border-ink font-bold' : 'border-line')} style={proven(rec, m) ? { background: 'var(--ysoft)' } : undefined}>{proven(rec, m) ? '✓ ' : ''}{MOD_PT[m]}</span>)}
      <span className="text-muted ml-auto">{sum.done} de {sum.items} frases com o ciclo completo</span>
    </div>
    <p className="text-sm m-0" lang="pt">{cur.mod === 'ouvir' ? 'Ouça sem ver o texto. Entendeu?' : cur.mod === 'digitar' ? 'Ouça e escreva exatamente o que ouviu.' : 'Ouça e repita de memória, em voz alta.'} <span className="text-muted">· {cur.src}</span></p>
    <PlayBar text={cur.t} code={code} slow={slow} setSlow={setSlow} onPlayed={ms => { modelMs.current = ms; setPlayed(p => p + 1) }} />
    {cur.mod === 'ouvir' && heard == null && <div className="flex flex-wrap gap-2">{UNDERSTOOD.map((t, k) => <button key={t} className="btn ghost" disabled={!played} onClick={() => { setHeard(k); done([0, 0.5, 1][k]) }}>{t}</button>)}</div>}
    {cur.mod === 'digitar' && !res && <>
      <textarea className="input font-read text-[18px]" rows={2} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} lang={code} value={typed} onChange={e => setTyped(e.target.value)} placeholder="Escreva o que ouviu…"
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && typed.trim()) { e.preventDefault(); const r = compare(cur.t, typed, code); setRes(r); done(r.coverage, {}, r) } }} />
      <div><button className="btn" disabled={!typed.trim()} onClick={() => { const r = compare(cur.t, typed, code); setRes(r); done(r.coverage, {}, r) }}>Conferir</button></div>
    </>}
    {cur.mod === 'falar' && self == null && (l.available ? <div className="flex flex-wrap gap-2 items-center">
      <button className={'btn ' + (l.on ? '' : 'ghost')} style={l.on ? { background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' } : undefined} disabled={!played && !l.on} onClick={() => { setRes(null); l.toggle() }}>{l.on ? '■ Terminei' : '● Falar agora'}</button>
      {l.partial && <span className="font-read text-muted" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} lang={code}>{l.partial}</span>}
      {l.err && <span className="text-sm text-red">{l.err}</span>}
    </div> : <p className="text-sm text-muted m-0" lang="pt">Sem ditado nesta janela: fale em voz alta, veja o texto e avalie você mesmo.</p>)}
    {cur.mod === 'falar' && <SelfRecorder />}
    {res && <SpeechReport r={res} what={cur.mod === 'falar' ? 'fala' : 'ditado'} code={code} font={lang.font} rtl={lang.rtl} />}
    {cur.mod === 'falar' && (res || !l.available) && self == null && <SelfRate onPick={k => { setSelf(k); done(res ? res.coverage : [0.4, 0.75, 1][k], { self: k, asr: !!res }, res || undefined) }} />}
    {showText && <p className="font-read text-[20px] m-0" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} lang={code}>{cur.t}</p>}
    {finished && <div className="flex gap-2 flex-wrap" lang="pt">
      <button className="btn" onClick={advance}>{proven(meta.items[keyOf(cur.t)], cur.mod) && nextMod(meta.items[keyOf(cur.t)]) ? `Agora: ${MOD_PT[nextMod(meta.items[keyOf(cur.t)])!]} →` : 'Próxima frase →'}</button>
    </div>}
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
  // W10: o pacote de dados do idioma (lang/<code>.json) dá as faixas reais de frequência e as pseudopalavras.
  const [pack, setPack] = useState<{ self: boolean; credit?: string } | null>(null)
  useEffect(() => { loadPack(code).then(ix => setPack(ix ? { self: packSelfSufficient(ix, lang.script), credit: credit(ix.p) } : null)) }, [code])
  const [building, setBuilding] = useState(false)
  async function startTest() {
    setBuilding(true)
    const j = await buildVocabTest({ code, script: lang.script, nonLatin: lang.script !== 'latin', ai: caps.ai, seed: Date.now() % 100000, load: loadPack, ask: q => ask.run<any>(q), assistPrompt: vocabAssistPrompt, fullPrompt: vocabTestPrompt }).finally(() => setBuilding(false))
    if (!j) return
    yes.clear(); setT(j); setItems(testItems(j)); setK(0); setRes(null)
  }
  function answer(y: boolean) {
    if (y) yes.add(items[k].k)
    if (k + 1 < items.length) { setK(k + 1); return }
    const r = { ...scoreVocab(t, yes), src: t.src }; setRes(r); setT(null)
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
    <div><button className="btn y" disabled={building || ask.busy || !(caps.ai || pack?.self)} onClick={startTest}>{building || ask.busy ? 'Montando o teste…' : last ? 'Refazer o teste' : 'Começar o teste'}</button>{ask.node}</div>
    {pack ? <p className="text-xs text-muted">Faixas de frequência reais por lema e pseudopalavras conferidas contra o vocabulário do idioma. Dados: {pack.credit}.</p>
      : !caps.ai && <p className="text-sm text-muted">O teste é montado pelo Claude com a página aberta no claude.ai.</p>}
  </div>
}

const MODES: [Mode, string, string][] = [
  ['ciclo', 'Ouvir, digitar, falar', 'A mesma frase passa por três provas: entender de ouvido, escrever o que ouviu e dizer de memória. Só avança quando cada uma passa.'],
  ['ditado', 'Ditado', 'Ouça e escreva: treina a segmentação do som em palavras, o gargalo de quem lê bem e não entende de ouvido.'],
  ['shadowing', 'Shadowing', 'Ouça e repita logo em seguida: treina pronúncia, ritmo e a velocidade de processamento.'],
  ['vocab', 'Medidor de vocabulário', 'Estima quantas das 5.000 palavras mais frequentes você reconhece.'],
]

export default function Train() {
  const code = app.global.current, lang = byCode(code)
  const [m, setM] = useState<Mode>('ciclo')
  return (
    <div className="gut"><div className="wrap pt-7">
      <h1 className="display text-[clamp(30px,4.2vw,48px)] mb-5">Treinar ouvido e fala em {lang.pt.toLowerCase()}</h1>
      <div className="seg flex-wrap mb-2.5 max-w-full" role="group">{MODES.map(([k, t]) => <button key={k} aria-pressed={m === k} className="min-h-9" onClick={() => { stopSpeaking(); setM(k) }}>{t}</button>)}</div>
      <p className="text-sm text-muted mb-5">{MODES.find(x => x[0] === m)![2]}</p>
      <div className="panel max-w-[760px]" key={code + m}>{m === 'ciclo' ? <Cycle code={code} /> : m === 'ditado' ? <Dictation code={code} /> : m === 'shadowing' ? <Shadowing code={code} /> : <VocabMeter code={code} />}</div>
    </div></div>
  )
}

