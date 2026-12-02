import { useState } from 'react'
import { app, L, day, saveDay, saveListen, addCards, bump } from '../state'
import { byCode, isBeginner } from '../lib/languages'
import { LISTEN_TOPICS, listenPrompt } from '../lib/prompts'
import { speak, stopSpeaking } from '../lib/claude'
import { useAsk, useCaps, Panel, Empty } from '../ui'
import { today } from '../lib/text'

const TOPIC_PT: Record<string, string> = { ia: 'Podcast de IA e programação', medicina: 'Podcast médico', startup: 'Entrevista com fundador de healthtech', viagem: 'Conversa de viagem', noticias: 'Notícias de ciência e saúde' }
interface Ep { title: string; speakers: Record<string, string>; lines: { s: string; t: string }[]; questions: string[]; key: string[]; vocab: { w: string; pt: string }[] }

export default function Listen() {
  const code = app.global.current, d = L(code), lang = byCode(code), lv = d.prof.level
  const caps = useCaps(), ask = useAsk()
  const [topic, setTopic] = useState('ia')
  const [mins, setMins] = useState(isBeginner(lv) ? 2 : 4)
  const [ep, setEp] = useState<Ep | null>(null)
  const [playing, setPlaying] = useState(-1)
  const [rate, setRate] = useState(isBeginner(lv) ? 0.85 : 1)
  const [plays, setPlays] = useState(0)
  const [reveal, setReveal] = useState({ key: false, script: false })
  const [score, setScore] = useState<number | null>(null)
  const [ext, setExt] = useState({ title: '', min: 20 })
  const [cardsMade, setCardsMade] = useState(0)

  async function gen() {
    const j = await ask.run<Ep>(listenPrompt(code, lv, topic, mins))
    if (j?.lines?.length) { setEp(j); setPlays(0); setReveal({ key: false, script: false }); setScore(null); setCardsMade(0) }
  }
  async function play() {
    if (!ep) return
    if (playing >= 0) { stopSpeaking(); setPlaying(-1); return }
    setPlays(p => p + 1); const t0 = Date.now()
    const un = caps.tts.onLine?.(({ id }: any) => setPlaying(+String(id).slice(1)))
    try {
      await speak(ep.lines.map((l, i) => ({ text: l.t, voice: l.s === 'A' ? 'buttery' : 'glassy', id: 'l' + i })), code, rate)
    } catch { /* parado */ }
    un?.(); setPlaying(-1)
    const dd = day(); dd.listened++; dd.listenSec += Math.round((Date.now() - t0) / 1000); saveDay(); bump()
  }
  function rate4(n: number) {
    setScore(n)
    saveListen({ id: 'g' + Date.now(), date: today(), title: ep!.title, kind: 'gerado', minutes: mins * plays, score: n / Math.max(1, ep!.questions.length) })
    bump()
  }
  function logExt() {
    if (!ext.title.trim() || ext.min <= 0) return
    saveListen({ id: 'x' + Date.now(), date: today(), title: ext.title.trim(), kind: 'externo', minutes: ext.min })
    const dd = day(); dd.listened++; dd.listenSec += ext.min * 60; saveDay(); setExt({ title: '', min: 20 }); bump()
  }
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
              <div className="rounded-2xl bg-ink text-bg p-6 flex flex-wrap items-center gap-5">
                <button className="w-20 h-20 rounded-full bg-y text-yk text-3xl font-bold flex-none" disabled={!caps.tts} onClick={play} aria-label={playing >= 0 ? 'Parar' : 'Tocar'}>{playing >= 0 ? '■' : '▶'}</button>
                <div className="flex-1">
                  <div className="text-sm opacity-70">{TOPIC_PT[topic]} · {Object.values(ep.speakers || {}).join(' e ')}</div>
                  <div className="display text-[24px]" style={{ fontFamily: lang.font }}>{ep.title}</div>
                  <div className="flex gap-1 mt-3 h-6 items-end" aria-hidden>{ep.lines.map((l, i) => <span key={i} className="flex-1 rounded-sm" style={{ height: `${30 + (l.t.length % 70)}%`, background: i === playing ? 'var(--y)' : i < playing ? 'color-mix(in srgb, var(--y) 55%, transparent)' : 'color-mix(in srgb, var(--bg) 30%, transparent)' }} />)}</div>
                </div>
                <select className="input !w-auto !min-h-9 !py-1 text-sm !bg-transparent !text-bg" value={rate} onChange={e => setRate(+e.target.value)}>{[0.7, 0.85, 1, 1.15].map(r => <option key={r} value={r} className="text-ink">{String(r).replace('.', ',')}×</option>)}</select>
              </div>
              {!caps.tts && <p className="text-sm text-muted mt-2">A voz só funciona com a página aberta no claude.ai.</p>}
              <Panel title="Perguntas" className="mt-5">
                <ol className="pl-5">{ep.questions.map((q, i) => <li key={i} className="mb-2">{q}{reveal.key && <div className="text-ok text-sm font-bold">{ep.key?.[i]}</div>}</li>)}</ol>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button className="btn sm ghost" onClick={() => setReveal(r => ({ ...r, key: !r.key }))}>{reveal.key ? 'Ocultar' : 'Ver'} respostas</button>
                  <button className="btn sm ghost" onClick={() => setReveal(r => ({ ...r, script: !r.script }))}>{reveal.script ? 'Ocultar' : 'Ver'} transcrição</button>
                </div>
                {reveal.key && <div className="mt-4"><div className="text-sm font-bold mb-1.5">Quantas você acertou só ouvindo?</div><div className="flex gap-1.5">{Array.from({ length: ep.questions.length + 1 }, (_, n) => <button key={n} className={'btn sm ' + (score === n ? '' : 'ghost')} onClick={() => rate4(n)}>{n}</button>)}</div></div>}
              </Panel>
              {reveal.script && <Panel title="Transcrição" className="mt-5"><div className="font-read text-[17px]" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>{ep.lines.map((l, i) => <p key={i} className={'mb-2 rounded ' + (i === playing ? 'bg-ysoft' : '')}><b className="font-sans text-sm text-muted">{ep.speakers?.[l.s] || l.s}: </b>{l.t}</p>)}</div></Panel>}
              {ep.vocab?.length > 0 && <Panel title="Vocabulário do episódio" className="mt-5">
                <div className="flex flex-wrap gap-1.5">{ep.vocab.map((v, i) => <span key={i} className="chip" style={{ fontFamily: lang.font }}>{v.w} · <span className="text-muted">{v.pt}</span></span>)}</div>
                <button className="btn sm mt-3" disabled={cardsMade > 0} onClick={() => setCardsMade(Math.max(1, addCards(ep.vocab.map(v => ({ lemma: v.w, front: `**${v.w}**`, pt: v.pt })), 'ouvir', ep.title)))}>{cardsMade ? `${cardsMade} cards criados` : 'Transformar em cards'}</button>
              </Panel>}
            </div>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <Panel title="Escuta real">
            <p className="text-sm text-muted mb-3">Registre vídeos e podcasts de verdade que você ouviu sem legenda. Isso entra no seu progresso.</p>
            <label className="field">O que você ouviu<input className="input" value={ext.title} onChange={e => setExt({ ...ext, title: e.target.value })} placeholder="ex.: episódio de podcast, vídeo do YouTube" /></label>
            <div className="flex items-end gap-2 mt-2"><label className="field w-28">Minutos<input className="input" type="number" min={1} value={ext.min} onChange={e => setExt({ ...ext, min: +e.target.value })} /></label><button className="btn" onClick={logExt}>Registrar</button></div>
          </Panel>
          <Panel title="Últimas escutas">
            {d.listen.slice(-6).reverse().map(x => <div key={x.id} className="flex justify-between gap-3 py-1.5 border-b border-line text-sm"><span className="truncate">{x.title}</span><span className="num text-muted">{Math.round(x.minutes)} min{x.score != null ? ` · ${Math.round(x.score * 100)}%` : ''}</span></div>)}
            {!d.listen.length && <p className="text-sm text-muted">Nada ainda.</p>}
          </Panel>
        </aside>
      </div>
    </div></div>
  )
}
