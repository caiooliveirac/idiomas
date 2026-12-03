import { useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { app, L, day, saveDay, saveListen, addCards, bump, saveEp, go, type Episode } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { LISTEN_TOPICS, listenPrompt } from '../lib/prompts'
import { speak, stopSpeaking, canSpeak, engineName } from '../lib/claude'
import { useAsk, useCaps, Panel, Empty } from '../ui'
import { today, sentences, tokenize, norm } from '../lib/text'
import { WordSheet, type Gloss } from './WordSheet'
import { HumanVoices } from './HumanVoices'
import { CorpusDictation } from './CorpusDictation'
import { logEvent, pctResult } from '../lib/events'

const TOPIC_PT: Record<string, string> = { ia: 'Podcast de IA e programação', medicina: 'Podcast médico', startup: 'Entrevista com fundador de healthtech', viagem: 'Conversa de viagem', noticias: 'Notícias de ciência e saúde' }

export default function Listen() {
  const code = app.global.current, d = L(code), lang = byCode(code), lv = d.prof.level
  const caps = useCaps(), ask = useAsk()
  const [topic, setTopic] = useState('ia')
  const [mins, setMins] = useState(isBeginner(lv) ? 2 : 4)
  const ep = d.ep || null
  const setEp = (e: Episode | null) => { d.ep = e; saveEp(code); bump() }
  const [sheet, setSheet] = useState<null | { w: string; s: string }>(null)
  const [playing, setPlaying] = useState(-1)
  const [rate, setRate] = useState(isBeginner(lv) ? 0.85 : 1)
  const [plays, setPlays] = useState(0)
  const [reveal, setReveal] = useState({ key: false, script: false })
  const [score, setScore] = useState<number | null>(null)
  const [ext, setExt] = useState({ title: '', min: 20 })
  const [cardsMade, setCardsMade] = useState(0)

  async function gen() {
    const j = await ask.run<Episode>(listenPrompt(code, lv, topic, mins))
    if (j?.lines?.length) { setEp({ ...j, id: 'e' + Date.now(), topic, minutes: mins, vocab: j.vocab || [] }); setPlays(0); setReveal({ key: false, script: false }); setScore(null); setCardsMade(0) }
  }
  async function play(from = 0, only = false) {
    if (!ep) return
    if (playing >= 0) { stopSpeaking(); setPlaying(-1); return }
    if (!only) setPlays(p => p + 1)
    const t0 = Date.now()
    const ls = ep.lines.map((l, i) => ({ text: l.t, voice: l.s === 'A' ? 'buttery' : 'glassy', id: 'l' + i })).slice(from, only ? from + 1 : undefined)
    setPlaying(from)
    await speak(ls, code, rate, id => setPlaying(+String(id).slice(1)))
    setPlaying(-1)
    const dd = day(); dd.listened++; dd.listenSec += Math.round((Date.now() - t0) / 1000); saveDay(); bump()
    logEvent({ kind: 'listen', modality: 'listen', result: 'done', item: ep.id, n: Math.round((Date.now() - t0) / 1000), src: 'ouvir', meta: { from, only: !!only } }, code)
  }
  function rate4(n: number) {
    setScore(n)
    const q = Math.max(1, ep!.questions.length)
    logEvent({ kind: 'listen', modality: 'listen', result: pctResult(n / q), item: ep!.id, src: 'ouvir', meta: { score: Math.round(n / q * 100) / 100, comprehension: true } }, code)
    saveListen({ id: 'g' + Date.now(), date: today(), title: ep!.title, kind: 'gerado', minutes: mins * plays, score: n / Math.max(1, ep!.questions.length) })
    bump()
  }
  function logExt() {
    if (!ext.title.trim() || ext.min <= 0) return
    saveListen({ id: 'x' + Date.now(), date: today(), title: ext.title.trim(), kind: 'externo', minutes: ext.min })
    const dd = day(); dd.listened++; dd.listenSec += ext.min * 60; saveDay()
    logEvent({ kind: 'listen', modality: 'listen', result: 'done', n: ext.min * 60, src: 'ouvir', meta: { external: true, title: ext.title.trim().slice(0, 80) } }, code)
    setExt({ title: '', min: 20 }); bump()
  }
  const toks = useMemo(() => (ep ? ep.lines.map(l => sentences(l.t, code).map(s => ({ s, ts: tokenize(s, code) }))) : []), [ep, code])
  const glossFor = (w: string): Gloss | undefined => { const k = norm(w); return ep?.vocab.find(v => norm(v.w) === k || (v.w.includes(' ') && v.w.split(/\s+/).some(x => norm(x) === k && k.length > 3))) }
  const findSent = (w: string) => toks.flat().find(x => x.s.includes(w))?.s || ''
  const weekMin = d.listen.filter(x => Date.now() - new Date(x.date).getTime() < 7 * 864e5).reduce((a, x) => a + x.minutes, 0)

  return (
    <div className="gut"><div className="wrap pt-7">
      <div className="flex flex-wrap justify-between items-end gap-4 mb-5">
        <div><h1 className="display text-[clamp(30px,4vw,44px)]">Ouvir sem legenda</h1><p className="text-muted">Primeiro só o áudio. Responda às perguntas, depois confira o texto.</p></div>
        <div className="text-right"><div className="display num text-[40px]">{Math.round(weekMin)}</div><div className="text-sm text-muted">min de escuta nesta semana</div></div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_340px] max-[900px]:grid-cols-1 gap-8 items-start">
        <div>
          <div className="panel flex flex-wrap items-end gap-3">
            <label className="field flex-[1_1_220px]">Programa<select className="input" value={topic} onChange={e => setTopic(e.target.value)}>{Object.keys(LISTEN_TOPICS).map(k => <option key={k} value={k}>{TOPIC_PT[k]}</option>)}</select></label>
            <label className="field flex-[0_1_130px]">Duração<select className="input" value={mins} onChange={e => setMins(+e.target.value)}>{[2, 4, 6, 8].map(n => <option key={n} value={n}>~{n} min</option>)}</select></label>
            <button className="btn y" disabled={ask.busy || !caps.ai} onClick={gen}>{ask.busy ? 'Gravando roteiro…' : 'Gerar episódio'}</button>
            <div className="w-full">{ask.node}</div>
          </div>
          {!ep ? <div className="mt-6"><Empty title="Nenhum episódio">Gere um episódio em {lang.pt.toLowerCase()} no nível {lv}. Duas vozes, ritmo de podcast, sobre os assuntos que você vai querer ouvir de verdade.</Empty></div> : (
            <div className="mt-6">
              <div className="relative overflow-hidden rounded-[14px] bg-ink text-bg p-6 flex flex-wrap items-center gap-5 shadow-[var(--pop)]">
                <button className="w-[72px] h-[72px] rounded-full bg-y text-yk text-2xl flex-none grid place-items-center transition-transform hover:scale-[1.04] active:scale-95 disabled:opacity-40" disabled={!canSpeak()} onClick={() => play()} aria-label={playing >= 0 ? 'Parar' : 'Tocar'}>{playing >= 0 ? '■' : '▶'}</button>
                <div className="flex-1">
                  <div className="text-sm opacity-70">{TOPIC_PT[topic]} · {Object.values(ep.speakers || {}).join(' e ')}</div>
                  <div className="display text-[24px]" style={{ fontFamily: lang.font }}>{ep.title}</div>
                  <div className="flex gap-1 mt-3 h-6 items-end" aria-hidden>{ep.lines.map((l, i) => <span key={i} className="flex-1 rounded-sm" style={{ height: `${30 + (l.t.length % 70)}%`, background: i === playing ? 'var(--y)' : i < playing ? 'color-mix(in srgb, var(--y) 55%, transparent)' : 'color-mix(in srgb, var(--bg) 30%, transparent)' }} />)}</div>
                </div>
                <select className="input !w-auto !min-h-9 !py-1 text-sm !bg-transparent !text-bg" value={rate} onChange={e => setRate(+e.target.value)}>{[0.7, 0.85, 1, 1.15].map(r => <option key={r} value={r} className="text-ink">{String(r).replace('.', ',')}×</option>)}</select>
              </div>
              <p className="text-sm text-muted mt-2">{canSpeak() ? `Áudio: ${engineName()}.` : 'Este aparelho não oferece voz para a página.'}</p>
              <Panel title="Perguntas" className="mt-5">
                <ol className="pl-5">{ep.questions.map((q, i) => <li key={i} className="mb-2">{q}{reveal.key && <div className="text-ok text-sm font-bold">{ep.key?.[i]}</div>}</li>)}</ol>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button className="btn sm ghost" onClick={() => setReveal(r => ({ ...r, key: !r.key }))}>{reveal.key ? 'Ocultar' : 'Ver'} respostas</button>
                  <button className="btn sm ghost" onClick={() => setReveal(r => ({ ...r, script: !r.script }))}>{reveal.script ? 'Ocultar' : 'Ver'} transcrição</button>
                </div>
                {reveal.key && <div className="mt-4"><div className="text-sm font-bold mb-1.5">Quantas você acertou só ouvindo?</div><div className="flex gap-1.5">{Array.from({ length: ep.questions.length + 1 }, (_, n) => <button key={n} className={'btn sm ' + (score === n ? '' : 'ghost')} onClick={() => rate4(n)}>{n}</button>)}</div></div>}
              </Panel>
              {reveal.script && <Panel title="Transcrição" className="mt-5">
                <p className="text-sm text-muted -mt-1 mb-3">Toque numa palavra para ouvir a palavra e a frase. Sublinhadas já têm explicação pronta; nas outras você pede só se precisar.</p>
                <div className="read font-read text-[18px]" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>{toks.map((ss, i) => (
                  <div key={i} className={'mb-3 rounded flex gap-2 items-start ' + (i === playing ? 'bg-ysoft' : '')}>
                    {canSpeak() && <button className="flex-none w-8 h-8 rounded-full border border-line text-sm font-sans" aria-label="Ouvir esta fala" onClick={() => play(i, true)}>▶</button>}
                    <p className="m-0"><b className="font-sans text-sm text-muted">{ep.speakers?.[ep.lines[i].s] || ep.lines[i].s}: </b>
                      {ss.map(({ s, ts }, si) => <span key={si}>{ts.map((t, k) => t.word
                        ? <span key={k} tabIndex={0} onClick={() => setSheet({ w: t.t, s })} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet({ w: t.t, s }) } }} className={'w' + (glossFor(t.t) ? ' g' : '')}>{t.t}</span>
                        : <span key={k}>{t.t}</span>)}{' '}</span>)}
                    </p>
                  </div>))}</div>
              </Panel>}
              {ep.vocab?.length > 0 && <Panel title="Vocabulário do episódio" className="mt-5">
                <div className="flex flex-wrap gap-1.5">{ep.vocab.map((v, i) => <button key={i} className="chip" style={{ fontFamily: lang.font }} onClick={() => setSheet({ w: v.w, s: findSent(v.w) })}>{v.lemma || v.w} · <span className="text-muted">{v.pt}</span></button>)}</div>
                <button className="btn sm mt-3" disabled={cardsMade > 0} onClick={() => setCardsMade(Math.max(1, addCards(ep.vocab.map(v => { const s = findSent(v.w); return { lemma: v.lemma || v.w, front: s ? s.replace(v.w, `**${v.w}**`) : `**${v.w}**`, de: v.gloss || '', pt: v.pt || '', translit: v.translit } }), 'ouvir', ep.title)))}>{cardsMade ? `${cardsMade} cards criados` : 'Transformar em cards'}</button>
              </Panel>}
            </div>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <CorpusDictation code={code} />
          <HumanVoices code={code} />
          <Panel title="Escuta real">
            <p className="text-sm text-muted mb-3">Registre vídeos e podcasts de verdade que você ouviu sem legenda. Isso entra no seu progresso.</p>
            <label className="field">O que você ouviu<input className="input" value={ext.title} onChange={e => setExt({ ...ext, title: e.target.value })} placeholder="ex.: episódio de podcast, vídeo do YouTube" /></label>
            <div className="flex items-end gap-2 mt-2"><label className="field w-28">Minutos<input className="input" type="number" min={1} value={ext.min} onChange={e => setExt({ ...ext, min: +e.target.value })} /></label><button className="btn" onClick={logExt}>Registrar</button></div>
            <p className="text-sm text-muted mt-4 pt-3 border-t border-line">Tem a legenda ou a transcrição? No Estúdio você estuda o vídeo frase a frase, vê quanto já entende e minera frases para os cards.</p>
            <button className="btn sm ghost mt-2" onClick={() => go('estudio')}>Abrir o Estúdio →</button>
          </Panel>
          <Panel title="Últimas escutas">
            {d.listen.slice(-6).reverse().map(x => <div key={x.id} className="flex justify-between gap-3 py-1.5 border-b border-line text-sm"><span className="truncate">{x.title}</span><span className="num text-muted">{Math.round(x.minutes)} min{x.score != null ? ` · ${Math.round(x.score * 100)}%` : ''}</span></div>)}
            {!d.listen.length && <p className="text-sm text-muted">Nada ainda.</p>}
          </Panel>
        </aside>
      </div>
      <AnimatePresence>{sheet && ep && <WordSheet key={sheet.w + sheet.s} w={sheet.w} s={sheet.s} gloss={glossFor(sheet.w)} host={ep} save={() => saveEp(code)} onClose={() => setSheet(null)}
        onGloss={g => { ep.vocab.push({ ...g, w: sheet.w }); saveEp(code); bump() }} />}</AnimatePresence>
      {sheet && <div className="h-[70vh]" />}
    </div></div>
  )
}
