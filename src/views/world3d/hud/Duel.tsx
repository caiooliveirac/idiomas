// W23: revisar cards sem sair do mundo. O arquivista põe a carta na mesa, você lembra, vira e dá a nota.
// A nota passa pelo mesmo rateCard da aba Cards (FSRS, evento W01, formato W05): a evidência e o XP são os mesmos.
// O combo e o golpe na fera são só retorno visual do acerto de primeira; nenhum número novo é criado (D-84).
import { useEffect, useMemo, useRef, useState } from 'react'
import { app, L, queueFor, useApp } from '../../../state'
import { byCode } from '../../../lib/languages'
import { preview, fmtNext, fmtInterval, isNew, type Grade } from '../../../lib/fsrs'
import { schedOpts } from '../../../lib/schedule/live'
import { boldMarks } from '../../../lib/text'
import { speak, canSpeak, stopSpeaking } from '../../../lib/claude'
import { THEMES } from '../../../lib/prompts'
import { pickFormat, type Format } from '../../../lib/formats/rotation'
import { getSnap } from '../../../lib/mastery/live'
import { wordInfo, infoLine } from '../../../data/lang/pack'
import { usePack } from '../../WordSheet'
import DrillCard, { ctxFor, type DrillResult } from '../../DrillCard'
import { MinedCtx } from '../../MinedCtx'
import { VisualCard } from '../../../lib/visual/Stage'
import { rateCard } from '../../reviewCore'
import { TapText, openSheet, sheetOpen } from '../../WordSheet'
import { speakSituation } from '../../../lib/speech/eleven'
import { loadHuman, playHuman, stopHuman, humanCredit, type HumanClip } from '../../../data/lang/human'
import { Icon } from './icons'
import type { HudData } from './Hud'

const GRADES: [Grade, string][] = [[1, 'Errei'], [2, 'Difícil'], [3, 'Bom'], [4, 'Fácil']]
const VOICE = 'idiomas.mundo.voz'

export function Duel({ code, place, hud, onClose, onFull }: { code: string; place: string; hud?: HudData; onClose: () => void; onFull: () => void }) {
  useApp()
  const d = L(code), lang = byCode(code), lv = d.prof.level
  const queue = queueFor(code), c = queue[0], now = Date.now()
  const [flip, setFlip] = useState(false)
  const [res, setRes] = useState<DrillResult | null>(null)
  const [voice, setVoiceS] = useState(() => { try { return localStorage.getItem(VOICE) !== '0' } catch { return true } })
  const setVoice = (b: boolean) => { setVoiceS(b); try { localStorage.setItem(VOICE, b ? '1' : '0') } catch { /* */ } }
  const [run, setRun] = useState({ done: 0, first: 0, combo: 0, best: 0 })
  const [hit, setHit] = useState<null | { good: boolean; text: string; k: number }>(null)
  const packIx = usePack(code)
  const fctx = useMemo(() => ctxFor(code, lv, d.cards, d.prof.gapEx, { interf: d.prof.interf, snap: getSnap(code) }), [code, lv, d.cards.length])
  const pick = useMemo(() => (c ? (!c.vis ? pickFormat(c, fctx) : { format: 'flip' as Format, reason: '' }) : null), [c?.id, c?.reps, fctx])
  const fmt: Format = pick?.format || 'flip'
  const shown = useRef({ id: '', t: 0 })
  if (c && shown.current.id !== c.id) shown.current = { id: c.id, t: Date.now() }
  const front = c ? (c.front || '**' + c.lemma + '**') : ''
  // frase real do Tatoeba com gravação humana publicada (D-77): toca a pessoa, não a voz sintética
  const [human, setHuman] = useState<Map<number, HumanClip> | null>(null)
  useEffect(() => { let live = true; loadHuman(code).then(m => live && setHuman(m)); return () => { live = false } }, [code])
  const tid = Number(/tatoeba\.org\/.*?(\d+)\/?$/.exec(c?.ctx && 'url' in c.ctx ? String((c.ctx as { url?: string }).url || '') : '')?.[1] || 0)
  const clip = tid && human ? human.get(tid) || null : null
  const say = (t: string) => {
    if (clip) { void playHuman(code, clip).then(ok => { if (!ok && canSpeak()) void speak([{ text: t.replace(/\*\*/g, '') }], code).catch(() => { /* sem voz */ }) }); return }
    if (canSpeak()) void speak([{ text: t.replace(/\*\*/g, '') }], code).catch(() => { /* sem voz */ })
  }

  // ao virar, a frase é lida em voz alta (o áudio entra no duelo)
  useEffect(() => { if (flip && voice && c && !c.vis) say(front) }, [flip])

  function rate(g: Grade) {
    if (!c) return
    const r = rateCard({ code, card: c, grade: g, format: fmt, res, flipped: flip, shownAt: shown.current.t, where: 'mundo' })
    const first = r.ok && g >= 3
    // a arquivista reage com fala pronta (D-90); sem clipe, fica em silêncio
    if (voice && (first || g === 1)) { stopHuman(); stopSpeaking(); void speakSituation(code, 'Arquivista', first ? 'richtig' : 'falsch') }
    setRun(x => { const combo = first ? x.combo + 1 : 0; return { done: x.done + 1, first: x.first + (first ? 1 : 0), combo, best: Math.max(x.best, combo) } })
    setHit({ good: first, k: Date.now(), text: first ? 'Acerto de primeira' : g === 1 ? `Escapou. Volta em ${fmtInterval(Math.max(60e3, (r.after.due || now) - Date.now()))}` : 'Lembrou com esforço' })
    setFlip(false); setRes(null); shown.current = { id: '', t: 0 }
  }
  useEffect(() => { if (!hit) return; const t = setTimeout(() => setHit(null), 1300); return () => clearTimeout(t) }, [hit?.k])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches?.('input,textarea,select')) return
      if (e.key === 'Escape') { e.preventDefault(); if (sheetOpen()) openSheet(null); else onClose(); return }
      if (!c || (fmt !== 'flip' && !flip)) return
      if (flip && res && e.key === 'Enter') { e.preventDefault(); rate(res.grade); return }
      if (!flip && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setFlip(true) }
      else if (flip && /^[1-4]$/.test(e.key)) { e.preventDefault(); rate(+e.key as Grade) }
    }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })

  const pv = c && flip ? preview(c, now, schedOpts(code)) : null
  const v = hud?.beast
  const next = d.cards.filter(x => !isNew(x)).sort((a, b) => (a.due || 0) - (b.due || 0))[0]
  const info = c && flip && packIx ? wordInfo(packIx, c.word) || wordInfo(packIx, c.lemma) : null

  return (
    <div className="hud-enc" role="dialog" aria-modal="true" aria-label={`${place}: duelo de memória`}>
      <header className="hud-enc-h">
        <span className="hud-win-ic dark"><Icon n="cards" size={20} /></span>
        <span className="min-w-0"><b className="display text-[19px] block truncate" style={{ fontFamily: lang.font }}>{place}</b><span className="text-[12px] opacity-75 block">Duelo de memória · {queue.length} na mesa{run.done ? ` · ${run.done} hoje aqui` : ''}</span></span>
        <span className="ml-auto flex gap-1.5 items-center">
          {run.combo >= 2 && <span className="hud-combo" key={run.combo}>{run.combo}× seguidas</span>}
          <button className="hud-roll" aria-pressed={voice} onClick={() => setVoice(!voice)} aria-label={voice ? 'Voz ligada ao virar' : 'Voz desligada'} title="Ler a frase ao virar"><Icon n="sound" size={17} />{!voice && <i className="hud-slash" />}</button>
          <button className="hud-roll" onClick={onFull} aria-label="Abrir a aba Cards completa" title="Aba completa (gerar palavras, baralho)"><Icon n="fullscreen" size={16} /></button>
          <button className="hud-roll" onClick={onClose} aria-label="Voltar à praça (Esc)"><Icon n="close" size={16} /></button>
        </span>
      </header>

      {v && (
        <div className={'hud-enc-beast ' + (hit?.good ? 'hurt' : '')} key={hit?.good ? hit.k : 'b'}>
          <Icon n="swords" size={14} /><span className="truncate">{v.def.name}</span>
          <div className="hud-bar flex-1" style={{ height: 5 }}><i style={{ width: `${v.hp ? v.left / v.hp * 100 : 0}%`, background: v.defeated ? 'var(--ok)' : '#e5484d' }} /></div>
          <span className="text-[11px] opacity-75 num">{v.defeated ? 'caiu' : `${Math.round(v.left)}/${Math.round(v.hp)} HP`}</span>
        </div>
      )}

      <div className="hud-enc-stage">
        {hit && <div className={'hud-hit ' + (hit.good ? 'good' : 'bad')} key={hit.k}>{hit.text}</div>}
        {!c ? (
          <div className="hud-card flat">
            <div className="display text-[40px] italic">{run.done ? 'Mesa limpa.' : d.cards.length ? 'Em dia.' : 'Arquivo vazio.'}</div>
            <p className="opacity-80 max-w-[34em] mx-auto">
              {run.done ? `${run.done} ${run.done === 1 ? 'card' : 'cards'} aqui, ${run.first} de primeira${run.best >= 3 ? `, melhor sequência ${run.best}` : ''}. ` : ''}
              {next ? `O próximo vence em ${fmtInterval(Math.max(0, (next.due || 0) - now))}.` : d.cards.length ? '' : 'Os cards nascem das palavras que você marca ao ler e dos episódios.'}
            </p>
            <div className="flex gap-2 justify-center mt-3 flex-wrap">
              <button className="hud-key y" onClick={onClose}>Voltar à praça</button>
              <button className="hud-key" onClick={onFull}>Palavras novas</button>
            </div>
          </div>
        ) : (
          <div className={'hud-flip ' + (flip && fmt === 'flip' ? 'on' : '')} key={c.id + (c.reps || 0)}>
            {fmt !== 'flip' ? (
              <div className="hud-card">
                <DrillCard card={c} format={fmt} reason={pick!.reason} code={code} level={lv} ctx={fctx} seed={(c.reps || 0) % 5} onResult={r => { setRes(r); setFlip(true) }} />
                {c.ctx && res && <MinedCtx c={c} code={code} />}
              </div>
            ) : (
              <button className="hud-card face" onClick={() => !flip && setFlip(true)} aria-label={flip ? 'Card virado' : 'Virar o card (espaço)'}>
                <span className="hud-card-top"><span>{THEMES[c.domain || '']?.pt || c.domain}</span><span>{isNew(c) ? 'novo' : c.state === 'review' ? `firmeza ${(c.S || 0).toFixed(0)} d` : 'aprendendo'}</span></span>
                {c.vis ? <span className="block"><VisualCard card={c} flip={flip} code={code} /></span>
                  : flip && code === app.global.current
                    // virado: cada palavra abre tradução e explicação (o painel do léxico), sem entregar a resposta antes
                    ? <TapText as="span" className="sent text-[clamp(21px,4.6vw,28px)] leading-snug block" text={front.replace(/\*\*/g, '')} />
                    : <span className="sent font-read text-[clamp(21px,4.6vw,28px)] leading-snug block" dir={lang.rtl ? 'rtl' : 'ltr'} style={{ fontFamily: lang.font }} dangerouslySetInnerHTML={{ __html: boldMarks(front) }} />}
                {c.vis ? (!flip && <span className="text-[13px] opacity-65 block mt-auto">Lembre antes de virar. Toque ou espaço.</span>) : flip ? (
                  <span className="hud-card-back">
                    <b className="font-read text-[22px] block" style={{ fontFamily: lang.font }}>{c.lemma}</b>
                    {info && <span className="text-sm opacity-70 font-read block" style={{ fontFamily: lang.font }}>{infoLine(info, code)}</span>}
                    {c.translit && <span className="text-sm opacity-70 block">{c.translit}</span>}
                    {c.de && <span className="block my-1">{c.de}</span>}
                    {c.pt && <span className="opacity-70 block">PT: {c.pt}</span>}
                    {c.why && <span className="text-sm opacity-70 block mt-1">{c.why}</span>}
                    {clip && <span className="text-[11.5px] opacity-60 block mt-1">Gravação humana do Tatoeba · {humanCredit(clip)}</span>}
                  </span>
                ) : <span className="text-[13px] opacity-65 block mt-auto">Lembre o que a palavra marcada significa. Toque ou espaço para virar.</span>}
              </button>
            )}
          </div>
        )}
      </div>

      {c && (
        <div className="hud-enc-foot">
          {(canSpeak() || clip) && (!c.vis || flip) && <button className="hud-key icon" onClick={() => say(front)} aria-label="Ouvir a frase"><Icon n="sound" size={20} /></button>}
          {!flip ? (fmt === 'flip' && <button className="hud-key y wide" onClick={() => setFlip(true)}>Virar <kbd>espaço</kbd></button>) : (
            <div className="hud-grades">
              {GRADES.map(([g, l]) => (
                <button key={g} className={'hud-key ' + (g === 1 ? 'red' : g === 3 ? 'y' : '') + (res?.grade === g ? ' sug' : '')} onClick={() => rate(g)}>
                  {l}<small className="num">{g} · {pv ? fmtNext(pv[g], now) : ''}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {flip && res && <p className="hud-enc-note">Nota sugerida pela correção: <b>{GRADES.find(x => x[0] === res.grade)?.[1]}</b> (Enter). A nota é sua.</p>}
    </div>
  )
}

export const duelOpen = () => queueFor(app.global.current).length
