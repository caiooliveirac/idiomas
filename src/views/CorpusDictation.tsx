// W20 (Corpus Engine): ditado com gravação humana do corpus (FLEURS na primeira fatia).
// A frase vem de /api/corpus/sentences no servidor do site; no Artifact a busca volta vazia e o painel some.
// Cada tentativa vira evento `dictation` (W01): é a evidência de que o conteúdo ensinou, não só que foi baixado.
import { useEffect, useRef, useState } from 'react'
import { byCode } from '../lib/languages'
import { L } from '../state'
import { logEvent, pctResult } from '../lib/events'
import { dictationScore, searchCorpus } from '../lib/corpus/client'
import { attribution } from '../lib/corpus/sources'
import type { CorpusSentence } from '../lib/corpus/types'
import { Panel } from '../ui'

const SIZE: Record<string, number | undefined> = { curtas: 12, medias: 20, todas: undefined }

export function CorpusDictation({ code }: { code: string }) {
  const lang = byCode(code)
  const [size, setSize] = useState<'curtas' | 'medias' | 'todas'>('curtas')
  const [queue, setQueue] = useState<CorpusSentence[] | null>(null)
  const [typed, setTyped] = useState('')
  const [res, setRes] = useState<ReturnType<typeof dictationScore> | null>(null)
  const [miss, setMiss] = useState(false)
  const seen = useRef<string[]>([])
  const plays = useRef(0)
  const t0 = useRef(Date.now())
  const audio = useRef<HTMLAudioElement | null>(null)

  async function load(sz = size) {
    const items = await searchCorpus({ lang: code, audio: true, maxWords: SIZE[sz], exclude: seen.current, limit: 6 })
    setQueue(items)
  }
  useEffect(() => { seen.current = []; setQueue(null); setRes(null); setTyped(''); void load() }, [code])
  useEffect(() => () => audio.current?.pause(), [])

  const s = queue?.[0]
  if (!queue || (!s && size === 'todas')) return null // sem servidor (Artifact) ou corpus vazio
  const rec = s?.recordings[plays.current % Math.max(1, s.recordings.length)]
  const tr = s?.translations.find(t => t.lang === 'pt') || s?.translations.find(t => t.lang === 'en')

  async function play(rate = 1) {
    if (!s || !s.recordings.length) return
    const r = s.recordings[plays.current % s.recordings.length]
    plays.current++
    audio.current?.pause()
    audio.current = new Audio(r.src)
    audio.current.playbackRate = rate
    try { await audio.current.play(); setMiss(false) } catch { setMiss(true) }
  }
  function check() {
    if (!s) return
    const r = dictationScore(s.text, typed)
    setRes(r)
    logEvent({
      kind: 'dictation', modality: 'listen', result: pctResult(r.score), item: s.id, src: 'ouvir', ms: Date.now() - t0.current,
      n: s.n_words, cefr: L(code).prof.level,
      meta: { corpus: s.provenance[0]?.source || 'corpus', score: Math.round(r.score * 100) / 100, plays: plays.current, est: s.cefr || '' },
    }, code)
  }
  function next() {
    if (s) seen.current = [...seen.current, s.id].slice(-40)
    setRes(null); setTyped(''); plays.current = 0; t0.current = Date.now()
    const rest = queue!.slice(1)
    if (rest.length) setQueue(rest)
    else void load()
  }
  const missed = new Set(res?.missed || [])

  return (
    <Panel title="Ditado com voz humana">
      <p className="text-sm text-muted mb-2">Frases lidas por falantes nativos (corpus aberto). Ouça, escreva o que entendeu e confira. Conta como evidência de escuta.</p>
      <div className="seg mb-2" role="group" aria-label="Tamanho da frase">
        {(['curtas', 'medias', 'todas'] as const).map(k => (
          <button key={k} aria-pressed={size === k} onClick={() => { setSize(k); seen.current = []; setRes(null); setTyped(''); void load(k) }}>
            {k === 'curtas' ? 'Curtas' : k === 'medias' ? 'Médias' : 'Todas'}
          </button>
        ))}
      </div>
      {!s ? <p className="text-sm text-muted">Nenhuma frase desse tamanho com áudio ainda. Tente "Todas".</p> : <>
        <div className="flex flex-wrap gap-1.5 mb-2">
          <button className="btn sm" onClick={() => play()}>▶ Ouvir</button>
          <button className="btn sm ghost" onClick={() => play(0.75)}>▶ Devagar</button>
          {s.recordings.length > 1 && <span className="text-xs text-muted self-center">{s.recordings.length} vozes: cada toque alterna</span>}
        </div>
        <textarea className="input w-full font-read" rows={2} lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}
          value={typed} onChange={e => setTyped(e.target.value)} placeholder="Escreva o que ouviu" disabled={!!res} />
        <div className="flex gap-1.5 mt-2">
          {!res ? <button className="btn sm" onClick={check} disabled={!typed.trim()}>Conferir</button>
            : <button className="btn sm" onClick={next}>Próxima →</button>}
          {!res && <button className="btn sm ghost" onClick={next}>Pular</button>}
        </div>
        {res && <div className="mt-2 text-sm">
          <p className="m-0"><b>{Math.round(res.score * 100)}%</b> das palavras{res.missed.length ? `; faltaram ${res.missed.length}` : ''}.</p>
          <p className="m-0 font-read mt-1" lang={code} dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>
            {s.text.split(/(\s+)/).map((w, i) => {
              const k = w.normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}'’-]/gu, '')
              return k && missed.has(k) ? <mark key={i}>{w}</mark> : <span key={i}>{w}</span>
            })}
          </p>
          {tr && <p className="m-0 text-muted">{tr.lang === 'pt' ? 'PT' : 'EN'}: {tr.text}</p>}
          <p className="m-0 text-xs text-muted mt-1">
            {s.cefr ? `nível estimado ${s.cefr} · ` : ''}{s.grammar.length ? `${s.grammar.join(', ')} · ` : ''}
            texto: {s.provenance.map(attribution).join('; ')}{rec ? ` · voz: ${rec.author || 'falante do FLEURS'} (${rec.license})` : ''}
          </p>
        </div>}
        {miss && <p className="text-sm text-muted mt-2">O áudio não carregou.</p>}
      </>}
    </Panel>
  )
}
