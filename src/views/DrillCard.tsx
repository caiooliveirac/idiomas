// W05 · O mesmo card perguntado em formatos diferentes. Esta peça só pergunta e corrige, usando o tipo
// registrado no card engine (src/lib/formats/types/*); quem agenda é o FSRS em Cards.tsx (rate).
// Escada de dicas (D-35): dica só depois de 1 tentativa errada; resposta só depois de 2 ou se o aluno pedir.
import { useEffect, useMemo, useRef, useState } from 'react'
import { byCode, type Level } from '../lib/languages'
import { speak, canSpeak, caps } from '../lib/claude'
import { boldMarks, esc } from '../lib/text'
import { charDiff, suggestGrade, type Verdict, type DiffTok } from '../lib/formats/answer'
import { typeOf, type Ctx, type Format, type Graded } from '../lib/formats/engine'
import { confusersFrom, confusersFor, type ConfuserSrc } from '../lib/formats/confusers'
import '../lib/formats/types'
import { produceVerdict } from '../lib/formats/types/produce'
import { producePrompt } from '../lib/prompts'
import type { ItemLike } from '../lib/formats/item'
import { useAsk, Mic } from '../ui'

export interface DrillResult { verdict: Verdict; grade: 1 | 2 | 3 | 4; ms: number; hints: number; tries: number; why?: string }

/** Dica no estilo do LangTrainer: primeira e última letra, o meio em pontos ("K·········s"). */
export function tip(word: string) {
  const g = [...word]
  if (g.length <= 2) return g[0] + '…'
  return g[0] + g.slice(1, -1).map(ch => (/\s/.test(ch) ? ' ' : '·')).join('') + g[g.length - 1]
}

export { confusersFrom }

/**
 * Contexto dos formatos. Os distratores do contrastivo vêm das misconceptions ativas e dos vizinhos confundíveis
 * do W09 antes dos pares soltos do recast (W15, I-89).
 */
export const ctxFor = (code: string, level: string, deck: ItemLike[], gapEx?: { orig: string; fix: string }[], more: Omit<ConfuserSrc, 'gapEx'> = {}): Ctx =>
  ({ lang: code, tts: canSpeak(), ai: !!caps.ai, deck, level, confusers: confusersFor({ gapEx, cards: deck as ConfuserSrc['cards'], ...more }) })

const VERDICT_PT: Record<Verdict, string> = { ok: 'Certo', near: 'Quase', wrong: 'Ainda não' }

export function Diff({ toks }: { toks: DiffTok[] }) {
  return <span>{toks.map((t, i) => <span key={i} className={t.op === 'miss' ? 'underline decoration-2 decoration-[var(--red)] text-red' : t.op === 'extra' ? 'line-through opacity-60' : ''}>{t.t}</span>)}</span>
}

type Res = DrillResult & { diff?: DiffTok[]; expected?: string; fix?: string; note?: string }

export default function DrillCard({ card, format, reason, code, level, ctx, seed = 0, onResult, onBusy }: {
  card: ItemLike; format: Format; reason: string; code: string; level: Level; ctx: Ctx; seed?: number
  onResult: (r: DrillResult) => void
  /** W22: há resposta em andamento (texto, peças, tentativa ou dica) ainda sem resultado */
  onBusy?: (busy: boolean) => void
}) {
  const lang = byCode(code), font = { fontFamily: lang.font }, dir = lang.rtl ? 'rtl' : 'ltr'
  const T = typeOf(format)!
  const prep = useMemo(() => T.prepare(card, ctx, seed), [card.id, format, seed])
  const v: any = prep?.view, k: any = prep?.key
  const t0 = useRef(Date.now())
  const [val, setVal] = useState('')
  const [tries, setTries] = useState(0)
  const [hint, setHint] = useState(false)
  const [msg, setMsg] = useState('')
  const [res, setRes] = useState<Res | null>(null)
  const [order, setOrder] = useState<number[]>([])
  const ask = useAsk()
  const input = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  const say = (t: string, r = 0.9) => speak([{ text: t.replace(/\*\*/g, '') }], code, r).catch(() => {})

  useEffect(() => {
    t0.current = Date.now(); setVal(''); setTries(0); setHint(false); setMsg(''); setRes(null); setOrder([])
    if (v && format === 'choose') say(v.say, 0.85)
    if (v && (format === 'dictation' || format === 'audio-cloze')) say(v.say, v.rate)
    setTimeout(() => input.current?.focus(), 60)
  }, [card.id, format, seed])

  // W22: resposta começada e ainda sem resultado segura a atualização do app (o estado daqui some na recarga)
  const ocupado = !res && (!!val.trim() || tries > 0 || order.length > 0 || hint)
  const busyCb = useRef(onBusy)
  busyCb.current = onBusy
  useEffect(() => { busyCb.current?.(ocupado) }, [ocupado])
  useEffect(() => () => busyCb.current?.(false), [])

  if (!prep) return <p className="text-muted">Este card não serve para {T.pt}.</p>

  const answerText = (g?: Graded) => g?.expected || k?.answer || k?.answers?.[0] || k?.text || card.lemma
  function finish(verdict: Verdict, extra: Partial<Res> = {}) {
    const ms = Date.now() - t0.current, n = extra.tries ?? tries + 1
    const r: Res = { verdict, grade: suggestGrade(verdict, ms, hint ? 1 : 0), ms, hints: hint ? 1 : 0, tries: n, ...extra }
    setRes(r); setMsg(''); (input.current as HTMLElement | null)?.blur(); onResult(r)
  }
  /** Tentativa corrigida pelo tipo. 1ª errada: libera a dica; 2ª errada: mostra a resposta. */
  function attempt(answer: unknown, typed?: string) {
    if (res) return
    const g = T.grade(answer, v, k, code)
    if (!g) return
    if (g.verdict === 'retry') { setMsg(g.why || 'Quase lá: tente de novo.'); return }
    const n = tries + 1
    setTries(n)
    const diff = typed !== undefined && g.verdict !== 'ok' ? charDiff(typed, answerText(g), code) : undefined
    if (g.verdict === 'ok' && n > 1) return finish('near', { why: 'na segunda tentativa', tries: n })
    if (g.verdict !== 'wrong') return finish(g.verdict, { why: g.why, expected: answerText(g), diff, tries: n })
    if (T.input === 'choice' || n >= 2) return finish('wrong', { expected: answerText(g), diff, tries: n })
    setMsg('Ainda não. Tente mais uma vez: a dica está liberada.')
    if (T.input === 'bricks') setOrder([])
    setTimeout(() => input.current?.focus(), 30)
  }
  const giveUp = () => finish('wrong', { why: 'pediu a resposta', expected: answerText() })

  async function checkProduce() {
    if (res || !val.trim()) return
    const j = await ask.run<{ uses: boolean; errors: number; fix: string; note: string }>(producePrompt(code, level, card.lemma, card.front || card.lemma, val), 'quick')
    if (!j) return
    finish(produceVerdict(j), { why: !j.uses ? 'o item não apareceu (ou com outro sentido)' : j.errors ? `${j.errors} erro(s)` : undefined, fix: j.fix, note: j.note, tries: 1 })
  }

  function tapBrick(i: number) {
    if (res) return
    const o = [...order, i]
    setOrder(o)
    if (o.length === v.display.length) attempt(o)
  }

  const inputProps = {
    ref: input as any, lang: code, dir, style: font, value: val, disabled: !!res, autoComplete: 'off', autoCapitalize: 'off', spellCheck: false,
    onChange: (e: any) => { setVal(e.target.value); if (msg && !tries) setMsg('') },
    onKeyDown: (e: any) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); if (format === 'produce') checkProduce(); else if (val.trim()) attempt(val, val) } },
  }
  const hintWord: string = k?.answer || k?.answers?.[0] || ''
  const ladder = !res && (
    <div className="flex flex-wrap items-center gap-2">
      {T.input === 'text' && <button className="btn sm" onClick={() => attempt(val, val)} disabled={!val.trim()}>Conferir</button>}
      {tries >= 1 && T.input === 'text' && hintWord && (hint ? <span className="font-read text-lg" style={font} aria-label="Dica">{tip(hintWord)}</span> : <button className="btn sm ghost" onClick={() => setHint(true)}>Dica</button>)}
      {tries >= 1 && T.input === 'bricks' && canSpeak() && <button className="btn sm ghost" onClick={() => { setHint(true); say(k.text) }}>▶ Ouvir (dica)</button>}
      {T.input === 'bricks' && order.length > 0 && <button className="btn sm ghost" onClick={() => setOrder([])}>Recomeçar</button>}
      <button className="btn sm ghost ml-auto" onClick={giveUp}>Mostrar resposta</button>
    </div>
  )
  const cueNode = (cue: { kind: string; text: string } | null) => cue && (
    <p className="text-sm text-muted">{cue.kind === 'pt' ? 'Significa: ' : cue.kind === 'gloss' ? 'Definição: ' : 'Forma de dicionário (ajuste à frase): '}
      <span className="text-ink" style={cue.kind === 'pt' ? undefined : font}>{cue.text}</span></p>
  )

  return (
    <div className="flex flex-col gap-3.5" lang={code}>
      <p className="text-[13px] text-muted leading-snug"><span className="tag mr-1.5">{T.pt}</span>{reason}</p>

      {format === 'choose' && <>
        <p className="text-muted">Ouça e escolha o significado.</p>
        <div>{canSpeak() && <button className="btn sm ghost" onClick={() => say(v.say, 0.85)}>▶ Ouvir de novo</button>}</div>
        <div className="grid grid-cols-2 max-[520px]:grid-cols-1 gap-2">
          {v.options.map((o: string, i: number) => (
            <button key={i} disabled={!!res} onClick={() => attempt(i)}
              className={'min-h-12 rounded-[10px] border px-3 py-2 text-left transition-colors ' + (res && i === k.ok ? 'border-[var(--ok)] bg-[color-mix(in_oklab,var(--ok)_12%,var(--bg))]' : 'border-line2 bg-raise hover:border-ink')}>{o}</button>
          ))}
        </div>
      </>}

      {format === 'contrast' && <>
        <p className="text-muted">Qual destas completa a frase?</p>
        <div className="font-read text-[clamp(19px,2.3vw,24px)] leading-relaxed" dir={dir} style={font}>{v.before}<span className="inline-block min-w-[4ch] border-b-2 border-ink mx-1 text-center">{res ? k.answer : ' '}</span>{v.after}</div>
        <div className="flex flex-wrap gap-2" dir={dir} style={font}>
          {v.options.map((o: string, i: number) => <button key={i} disabled={!!res} onClick={() => attempt(i)} className={'btn ' + (res && o === k.answer ? 'y' : 'ghost')}>{o}</button>)}
        </div>
      </>}

      {(format === 'cloze' || format === 'audio-cloze') && <>
        {format === 'audio-cloze' && <><p className="text-muted">Ouça a frase e escreva a palavra que falta.</p>
          <div className="flex gap-2">{canSpeak() && <button className="btn sm ghost" onClick={() => say(v.say, v.rate)}>▶ De novo</button>}{canSpeak() && <button className="btn sm ghost" onClick={() => say(v.say, 0.7)}>Devagar</button>}</div></>}
        <div className="font-read text-[clamp(19px,2.3vw,24px)] leading-relaxed" dir={dir} style={font}>
          {v.before}<input {...inputProps} aria-label="Palavra que falta" className="input inline-block align-baseline !w-auto !min-h-0 !py-1 font-read text-[inherit]" size={Math.max(4, (v.size || 4) + 1)} />{v.after}
        </div>
        {cueNode(v.cue)}
      </>}

      {format === 'type' && <>
        <p className="text-muted">Escreva em {lang.pt.toLowerCase()}:</p>
        <div className="font-read text-[clamp(21px,2.6vw,28px)]">{v.cue}</div>
        <input {...inputProps} className="input font-read" aria-label={`Resposta em ${lang.pt}`} placeholder={lang.native} />
      </>}

      {format === 'dictation' && <>
        <p className="text-muted">Escreva o que ouvir. Pode ouvir de novo e mais devagar.</p>
        <div className="flex gap-2">{canSpeak() && <button className="btn sm ghost" onClick={() => say(v.say, v.rate)}>▶ De novo</button>}{canSpeak() && <button className="btn sm ghost" onClick={() => say(v.say, 0.7)}>Devagar</button>}</div>
        <textarea {...inputProps} rows={2} className="input font-read" aria-label="O que você ouviu" />
      </>}

      {format === 'bricks' && <>
        <p className="text-muted">Monte a frase tocando nos blocos.{card.pt && <> A palavra-chave significa <b>{card.pt}</b>.</>}</p>
        <div className="min-h-14 border-b border-line2 flex flex-wrap gap-1.5 items-end pb-2" dir={dir} style={font} aria-label="Sua frase">
          {order.map((idx, j) => <button key={j} disabled={!!res} className="btn sm" onClick={() => setOrder(order.filter((_, q) => q !== j))}>{v.display[idx]}</button>)}
          {v.suffix && <span className="font-read text-lg">{v.suffix}</span>}
        </div>
        <div className="flex flex-wrap gap-1.5" dir={dir} style={font}>
          {v.order.map((i: number) => <button key={i} className="btn sm ghost" disabled={!!res || order.includes(i)} style={order.includes(i) ? { visibility: 'hidden' } : undefined} onClick={() => tapBrick(i)}>{v.display[i]}</button>)}
        </div>
      </>}

      {format === 'produce' && <>
        <p className="text-muted">Escreva uma frase <b>sua</b>, sobre a sua vida ou o seu trabalho, usando:</p>
        <div className="font-read text-[clamp(21px,2.6vw,28px)]" style={font} dir={dir}>{card.lemma} <span className="text-base text-muted" style={{ fontFamily: 'var(--font-ui)' }}>· {card.pt}</span></div>
        <textarea {...inputProps} rows={3} className="input font-read" aria-label="Sua frase" />
        {!res && <div className="flex flex-wrap gap-2"><button className="btn sm" disabled={ask.busy || !val.trim()} onClick={checkProduce}>{ask.busy ? 'O Claude está lendo…' : 'Conferir com o Claude'}</button><Mic value={val} onText={setVal} /><button className="btn sm ghost ml-auto" onClick={() => finish('wrong', { why: 'não consegui', tries: 1 })}>Não consegui</button></div>}
        {ask.node}
      </>}

      {format !== 'produce' && ladder}
      {msg && !res && <p className="text-sm text-yk" role="status">{msg}</p>}

      {res && (
        <div className="border-t border-dashed border-line pt-3.5 flex flex-col gap-1.5" role="status">
          <div className={'font-semibold ' + (res.verdict === 'ok' ? 'text-[var(--ok)]' : res.verdict === 'near' ? 'text-yk' : 'text-red')}>{VERDICT_PT[res.verdict]}{res.why ? ` · ${res.why}` : ''}</div>
          {res.diff && <div className="font-read text-lg" dir={dir} style={font}><Diff toks={res.diff} /></div>}
          {res.fix && res.fix.trim() !== val.trim() && <div className="font-read text-lg" dir={dir} style={font}>{res.fix}</div>}
          {res.note && <p className="text-sm text-muted">{res.note}</p>}
          <div className="sent font-read text-[clamp(19px,2.3vw,24px)] leading-snug" dir={dir} style={font} dangerouslySetInnerHTML={{ __html: boldMarks(card.front || '**' + card.lemma + '**') }} />
          <div className="font-read text-[19px] font-semibold" style={font}>{card.lemma}</div>
          {card.translit && <div className="text-sm text-muted">{card.translit}</div>}
          {card.de && <p className="my-0.5" style={font} dangerouslySetInnerHTML={{ __html: esc(card.de) }} />}
          <p className="text-muted">PT: {card.pt}</p>
          <div>{canSpeak() && <button className="btn sm ghost" onClick={() => say(card.front || card.lemma)}>▶ Ouvir</button>}</div>
        </div>
      )}
    </div>
  )
}
