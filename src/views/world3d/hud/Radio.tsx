// W23: o estúdio do rádio dentro do mundo. Primeiro só o áudio, depois as perguntas e a nota de compreensão.
// Toca e registra pelo mesmo listenCore da aba Ouvir (evento W01, dia, histórico de escuta).
import { useEffect, useState } from 'react'
import { app, L, useApp, bump, saveEp, type Episode } from '../../../state'
import { byCode, isBeginner } from '../../../lib/languages'
import { LISTEN_TOPICS, listenPrompt } from '../../../lib/prompts'
import { stopSpeaking, canSpeak, engineName } from '../../../lib/claude'
import { useAsk, useCaps } from '../../../ui'
import { playEpisode, scoreEpisode } from '../../listenCore'
import { speakSituation } from '../../../lib/speech/eleven'
import { TOPIC_PT } from '../../Listen'
import { TapText, openSheet, sheetOpen } from '../../WordSheet'
import { Icon } from './icons'

export function Radio({ code, place, onClose, onFull }: { code: string; place: string; onClose: () => void; onFull: () => void }) {
  useApp()
  /** O radialista comenta a nota com fala pronta (D-90), se a voz do mundo estiver ligada. */
  const react = (r: number) => {
    let on = true; try { on = localStorage.getItem('idiomas.mundo.voz') !== '0' } catch { /* */ }
    if (on) void speakSituation(code, 'Radialista', r >= 2 / 3 ? 'richtig' : 'falsch')
  }
  const d = L(code), lang = byCode(code), lv = d.prof.level
  const caps = useCaps(), ask = useAsk()
  const ep = d.ep || null
  const [topic, setTopic] = useState(ep?.topic || 'ia')
  const [playing, setPlaying] = useState(-1)
  const [plays, setPlays] = useState(0)
  const [rate, setRate] = useState(isBeginner(lv) ? 0.85 : 1)
  const [step, setStep] = useState<'ouvir' | 'perguntas' | 'conferir'>('ouvir')
  const [score, setScore] = useState<number | null>(null)
  const [script, setScript] = useState(false)
  const mins = isBeginner(lv) ? 2 : 4

  async function gen() {
    const j = await ask.run<Episode>(listenPrompt(code, lv, topic, mins))
    if (j?.lines?.length) { d.ep = { ...j, id: 'e' + Date.now(), topic, minutes: mins, vocab: j.vocab || [] }; saveEp(code); bump(); setPlays(0); setStep('ouvir'); setScore(null); setScript(false) }
  }
  async function play(from = 0, only = false) {
    if (!ep) return
    if (playing >= 0) { void stopSpeaking(); setPlaying(-1); return }
    if (!only) setPlays(p => p + 1)
    await playEpisode(code, ep, { from, only, rate, onLine: setPlaying, where: 'mundo' })
    if (!only && step === 'ouvir') setStep('perguntas')
  }
  const close = () => { if (playing >= 0) void stopSpeaking(); onClose() }
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement).matches?.('input,textarea,select')) { if (sheetOpen()) openSheet(null); else close() } }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })

  return (
    <div className="hud-enc" role="dialog" aria-modal="true" aria-label={`${place}: rádio`}>
      <header className="hud-enc-h">
        <span className="hud-win-ic dark"><Icon n="ear" size={20} /></span>
        <span className="min-w-0"><b className="display text-[19px] block truncate" style={{ fontFamily: lang.font }}>{place}</b><span className="text-[12px] opacity-75 block">No ar · primeiro só o áudio, sem texto</span></span>
        <span className="ml-auto flex gap-1.5 items-center">
          <button className="hud-roll" onClick={onFull} aria-label="Abrir a aba Ouvir completa" title="Aba completa (ditado, vozes humanas, escuta real)"><Icon n="fullscreen" size={16} /></button>
          <button className="hud-roll" onClick={close} aria-label="Voltar à praça (Esc)"><Icon n="close" size={16} /></button>
        </span>
      </header>

      <div className="hud-enc-stage">
        {!ep ? (
          <div className="hud-card flat">
            <div className="display text-[30px] italic">Estúdio em silêncio.</div>
            <p className="opacity-80">Peça um programa em {lang.pt.toLowerCase()} no nível {lv}: duas vozes, ritmo de podcast.</p>
            <div className="flex gap-2 justify-center flex-wrap mt-3">
              {Object.keys(LISTEN_TOPICS).map(k => <button key={k} className={'hud-key sm ' + (topic === k ? 'y' : '')} onClick={() => setTopic(k)}>{TOPIC_PT[k]}</button>)}
            </div>
            <button className="hud-key y wide mt-3" disabled={ask.busy || !caps.ai} onClick={gen}>{ask.busy ? 'Gravando o roteiro…' : 'Pôr no ar'}</button>
            <div className="text-[13px] opacity-80 mt-2">{ask.node}{!caps.ai && 'Aqui não dá para gerar episódio. A aba completa tem o ditado e as vozes humanas.'}</div>
          </div>
        ) : (
          <div className="hud-radio">
            <div className="hud-radio-deck">
              <button className="hud-play" disabled={!canSpeak()} onClick={() => play()} aria-label={playing >= 0 ? 'Parar' : 'Tocar o episódio'}><Icon n={playing >= 0 ? 'close' : 'play'} size={30} /></button>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] opacity-70 truncate">{TOPIC_PT[ep.topic || topic] || ep.topic} · {Object.values(ep.speakers || {}).join(' e ')}</div>
                <div className="display text-[clamp(18px,4vw,24px)] leading-tight" style={{ fontFamily: lang.font }}>{ep.title}</div>
                <div className="hud-wave" aria-hidden>{ep.lines.map((l, i) => <i key={i} style={{ height: `${30 + (l.t.length % 70)}%` }} data-s={i === playing ? 'on' : i < playing ? 'past' : ''} />)}</div>
              </div>
              <div className="grid gap-1 justify-items-end">
                <span className="seg dark" role="group" aria-label="Velocidade">{[0.85, 1, 1.15].map(r => <button key={r} aria-pressed={rate === r} onClick={() => setRate(r)}>{String(r).replace('.', ',')}×</button>)}</span>
                <span className="text-[11px] opacity-60">{plays ? `${plays}× ouvido` : canSpeak() ? engineName() : 'sem voz aqui'}</span>
              </div>
            </div>

            {step === 'ouvir' && <p className="text-center opacity-80 text-[14px] mt-4">Ouça uma vez inteira. As perguntas aparecem quando o programa acabar.<br /><button className="underline opacity-80 mt-1" onClick={() => setStep('perguntas')}>Já ouvi, mostrar as perguntas</button></p>}

            {step !== 'ouvir' && (
              <div className="hud-card flat text-left mt-4">
                <div className="kicker !text-current opacity-70 mb-2">Perguntas do locutor</div>
                <ol className="pl-5 grid gap-2">{ep.questions.map((q, i) => <li key={i}>{q}{step === 'conferir' && <div className="text-ok text-sm font-bold">{ep.key?.[i]}</div>}</li>)}</ol>
                {step === 'perguntas' ? (
                  <button className="hud-key y mt-3" onClick={() => setStep('conferir')}>Responder de cabeça e conferir</button>
                ) : (
                  <div className="mt-3">
                    <div className="text-sm font-bold mb-1.5">Quantas você acertou só ouvindo?</div>
                    <div className="flex gap-1.5 flex-wrap">{Array.from({ length: ep.questions.length + 1 }, (_, n) => <button key={n} className={'hud-key sm ' + (score === n ? 'y' : '')} onClick={() => { setScore(n); scoreEpisode(code, ep, n, mins * Math.max(1, plays), 'mundo'); react(n / Math.max(1, ep.questions.length)) }}>{n}</button>)}</div>
                    {score != null && <p className="text-[13px] opacity-75 mt-2">Anotado. É isso que conta como evidência de escuta, não o tempo ouvido.</p>}
                    <button className="underline text-[13px] opacity-80 mt-2" onClick={() => setScript(x => !x)}>{script ? 'Esconder' : 'Ver'} a transcrição</button>
                  </div>
                )}
              </div>
            )}

            {script && (
              <div className="hud-card flat text-left mt-3 font-read" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }}>
                {ep.lines.map((l, i) => (
                  <p key={i} className={'flex gap-2 items-start mb-2 rounded ' + (i === playing ? 'hud-line-on' : '')}>
                    {canSpeak() && <button className="hud-roll sm flex-none" onClick={() => play(i, true)} aria-label="Ouvir esta fala"><Icon n="play" size={12} /></button>}
                    <span><b className="font-sans text-[12.5px] opacity-70">{ep.speakers?.[l.s] || l.s}: </b>{code === app.global.current ? <TapText as="span" text={l.t} /> : l.t}</span>
                  </p>
                ))}
              </div>
            )}

            <div className="flex gap-2 justify-center mt-4 flex-wrap">
              <button className="hud-key sm" disabled={ask.busy || !caps.ai} onClick={gen}>{ask.busy ? 'Gravando…' : 'Outro programa'}</button>
            </div>
            <div className="text-[13px] opacity-80 text-center">{ask.node}</div>
          </div>
        )}
      </div>
    </div>
  )
}
