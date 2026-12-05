// D-93: janela de conversa livre com um NPC âncora (voz ou texto), por cima do mundo.
// Ajuda em degraus: tocar na palavra (glosa), frases prontas para destravar, legenda em português até A2,
// repetir a última fala com a voz do NPC. Ajuda usada fica registrada; não vira evidência de fala espontânea.
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../hud/icons'
import { TapText } from '../../WordSheet'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { askJSON, caps, speak } from '../../../lib/claude'
import { logEvent } from '../../../lib/events'
import { HELP_PHRASES, startTalk, talkStatus, type Talk as TalkApi, type TalkLine, type TalkPhase } from '../../../lib/speech/convai'
import { QUESTIONS, aiPrompt, answer, freeAnswer, openGuided, type Guided, type Kind } from '../../../lib/speech/guided'

// Motivo legível. Crédito da ElevenLabs no fim: a guiada continua (2026-12-05, cota acabou no meio de um lote).
function whyOf(e: unknown): string {
  const m = String((e as any)?.message || e || '')
  if (/Permission|NotAllowed|getUserMedia|microphone/i.test(m)) return 'Sem acesso ao microfone. Dá para conversar por texto ou na conversa guiada.'
  if (/quota|credit|limit|401|402|429/i.test(m)) { void talkStatus(true); return 'A voz da conversa está sem crédito agora. A conversa guiada continua funcionando.' }
  return m
}

export function Talk(p: { code: string; npc: string; name: string; voice?: boolean; level?: string; ctx?: { cena?: string; missao?: string }; font?: string; tap: boolean; onClose: () => void }) {
  const [lines, setLines] = useState<TalkLine[]>([])
  const [phase, setPhase] = useState<TalkPhase | 'idle'>('idle')
  const [why, setWhy] = useState('')
  const [pt, setPt] = useState<Record<number, string>>({})
  const [showPt, setShowPt] = useState(false)
  const [muted, setMuted] = useState(false)
  const [draft, setDraft] = useState('')
  const [left, setLeft] = useState(0)
  const api = useRef<TalkApi | null>(null)
  const closed = useRef(false)
  const help = useRef(0)
  const t0 = useRef(0)
  const lastNpc = useRef(0)
  const box = useRef<HTMLDivElement | null>(null)
  const low = !p.level || /^A/i.test(p.level)
  // conversa guiada (sem ElevenLabs): persona + perguntas tocadas; texto livre vai para a IA da página quando há
  const [guided, setGuided] = useState<Guided | null>(null)
  const [busy, setBusy] = useState(false)
  const typed = useRef(0)
  const nid = useRef(0)
  const npcSay = (text: string, pt?: string, rate = 1) => {
    const id = ++nid.current + 100000
    lastNpc.current = id
    setLines(x => [...x, { id, role: 'npc', text }])
    if (pt) setPt(x => ({ ...x, [id]: pt }))
    void speak([{ text, voice: `npc:${p.npc}` }], p.code, rate).catch(() => { /* sem voz: o texto está aí */ })
  }
  const beginGuided = () => {
    // sessão de voz que deu erro continua ligada no SDK: encerra antes, para não ficar com microfone nem timer (Codex #288)
    const old = api.current
    api.current = null
    if (old) void old.end()
    closed.current = false
    const o = openGuided(p.code, p.npc, { level: p.level, seed: `${p.npc}:${new Date().toDateString()}` })
    if (!o) { setPhase('error'); setWhy('Esta pessoa ainda não tem conversa.'); return }
    setGuided(o.state); t0.current = Date.now(); setPhase('listening')
    npcSay(o.reply.text)
  }
  const ask = (kind: Kind, text: string) => {
    if (!guided) return
    if (kind === 'devagar') help.current++
    setLines(x => [...x, { id: ++nid.current + 100000, role: 'me', text, help: kind === 'devagar' }])
    const r = answer(guided, kind, p.level, String(Date.now()))
    setGuided(r.state)
    npcSay(r.reply.text, kind === 'devagar' ? pt[lastNpc.current] : r.reply.pt, kind === 'devagar' ? 0.75 : 1)
    if (r.reply.end) { setPhase('ended'); setWhy('') }
  }
  const typeGuided = async (text: string) => {
    const t = text.trim()
    if (!t || !guided || busy) return
    typed.current++
    setDraft('')
    const hist = lines.map(l => ({ role: l.role, text: l.text }))
    setLines(x => [...x, { id: ++nid.current + 100000, role: 'me', text: t }])
    if (caps.ai) {
      setBusy(true)
      try {
        const j = await askJSON<{ fala?: string; pt?: string }>(aiPrompt(p.code, p.npc, p.level, hist, t), { tier: 'quick' })
        if (closed.current) return // fechou enquanto a IA pensava (Codex #288)
        const fala = String(j?.fala || '').replace(/\[[^\]]{1,60}\]\s*/g, '').trim()
        if (fala) { setGuided({ ...guided, last: fala, turns: guided.turns + 1 }); npcSay(fala, j?.pt); return }
      } catch { /* cai na persona */ } finally { setBusy(false) }
      if (closed.current) return
    }
    const r = freeAnswer(guided, t, p.level)
    setGuided(r.state)
    npcSay(r.reply.text, r.reply.pt)
    if (r.reply.end) setPhase('ended')
  }
  // sem agente para este NPC (ou sem crédito, ou no Artifact): abre direto na guiada
  useEffect(() => { if (!p.voice) beginGuided() }, [])

  const begin = async (text: boolean) => {
    setWhy(''); setLines([]); setPt({})
    closed.current = false
    try {
      const a = await startTalk({ lang: p.code, npc: p.npc, level: p.level, ctx: p.ctx, text }, {
        line: l => { if (l.role === 'npc') lastNpc.current = l.id; setLines(x => [...x, l]) },
        pt: t => setPt(x => ({ ...x, [lastNpc.current]: t })),
        phase: (ph, w) => { setPhase(ph); if (w) setWhy(whyOf(w)) },
      })
      // fechou enquanto conectava: encerra já, sem deixar microfone ou voz ligados (Codex #249)
      if (closed.current) { void a.end(); return }
      api.current = a
      t0.current = Date.now(); setLeft(a.maxSec)
      if (text) setPhase('listening')
    } catch (e: any) {
      setPhase('error')
      setWhy(whyOf(e))
    }
  }
  // fecha a conversa e registra o que aconteceu (uma vez)
  const finish = async () => {
    closed.current = true
    const a = api.current
    api.current = null
    if (guided && lines.length) logEvent({ kind: 'roleplay_turn', modality: typed.current ? 'write' : 'read', result: 'done', n: typed.current, hints: help.current, ms: Date.now() - t0.current, src: 'mundo-conversa-guiada', item: p.npc, meta: { npc: p.npc, turns: lines.length, assistida: help.current > 0, ia: !!caps.ai } }, p.code)
    if (a) {
      await a.end()
      const mine = lines.filter(l => l.role === 'me' && !l.help).length
      if (lines.length) logEvent({ kind: 'roleplay_turn', modality: a.text ? 'write' : 'speak', result: 'done', n: mine, hints: help.current, ms: Date.now() - t0.current, src: 'mundo-conversa', item: p.npc, meta: { npc: p.npc, turns: lines.length, assistida: help.current > 0 } }, p.code)
    }
    p.onClose()
  }
  useEffect(() => () => { closed.current = true; void api.current?.end() }, [])
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }) }, [lines.length, pt])
  useEffect(() => {
    if (!api.current || phase === 'ended' || phase === 'error' || phase === 'idle') return
    const id = setInterval(() => {
      const l = Math.max(0, (api.current?.maxSec ?? 0) - Math.round((Date.now() - t0.current) / 1000))
      setLeft(l)
      // fim da reserva: encerra (o agente também corta pelo maxDurationSeconds)
      if (l === 0 && api.current) { const a = api.current; void a.end(); setPhase('ended'); setWhy('Acabou o tempo desta conversa.') }
    }, 1000)
    return () => clearInterval(id)
  }, [phase])

  const say = (t: string, isHelp = false) => { if (isHelp) help.current++; api.current?.say(t, isHelp); setDraft('') }
  const repeat = (l: TalkLine) => { help.current++; void speak([{ text: l.text, voice: `npc:${p.npc}` }], p.code).catch(() => { /* sem voz: o texto está aí */ }) }
  const live = !guided && (phase === 'listening' || phase === 'speaking' || phase === 'connecting')
  const gLive = !!guided && phase !== 'ended' && phase !== 'error'
  const qs = QUESTIONS[p.code] ?? []
  const phrases = HELP_PHRASES[p.code] ?? []

  return (
    <div className="hud-panel hud-dialog hud-talk" aria-live="polite">
      <div className="flex gap-2.5 items-center">
        <span className="hud-portrait sm"><Icon n="chat" size={20} /></span>
        <b className="text-[14px] flex-1 min-w-0">{p.name}</b>
        {live && <span className="text-[11.5px] opacity-75 num">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>}
        <button className="hud-roll sm" onClick={() => void finish()} aria-label="Terminar a conversa"><Icon n="close" size={14} /></button>
      </div>

      {phase === 'idle' && (
        <div className="mt-2.5">
          <p className="text-[13px] opacity-85">Converse com {p.name} do seu jeito. Pode interromper, pedir para repetir ou digitar quando travar.</p>
          <div className="flex gap-1.5 mt-2 flex-wrap">
            <button className="btn sm y" onClick={() => void begin(false)}><Icon n="mic" size={15} />Falar por voz</button>
            <button className="btn sm hud-ghost" onClick={() => void begin(true)}><Icon n="pen" size={15} />Por texto</button>
            <button className="btn sm hud-ghost" onClick={beginGuided}><Icon n="chat" size={15} />Conversa guiada</button>
          </div>
        </div>
      )}

      {phase !== 'idle' && (
        <>
          <div ref={box} className="hud-talk-lines mt-2" style={{ maxHeight: 260, overflowY: 'auto' }}>
            {lines.map(l => l.role === 'npc' ? (
              <div key={l.id} className="mb-1.5">
                <div className="flex gap-1.5 items-start">
                  <button className="hud-roll sm flex-none" onClick={() => repeat(l)} aria-label="Repetir com a voz dele"><Icon n="sound" size={13} /></button>
                  {p.tap ? <TapText as="span" className="display text-[16px] leading-snug block" text={l.text} glossFor={glossForLine(p.code, l.text) as any} />
                    : <span className="display text-[16px] leading-snug block" lang={p.code} style={{ fontFamily: p.font }}>{l.text}</span>}
                </div>
                {showPt && pt[l.id] && <span className="text-[12px] opacity-70 block ml-7">{pt[l.id]}</span>}
              </div>
            ) : (
              <p key={l.id} className={`text-[14px] mb-1.5 text-right ${l.help ? 'opacity-70 italic' : 'opacity-90'}`} lang={p.code}>{l.text}</p>
            ))}
            {phase === 'connecting' && <p className="text-[12.5px] opacity-70">Chamando {p.name}…</p>}
            {busy && <p className="text-[12.5px] opacity-70">{p.name} está pensando…</p>}
          </div>

          {live && (
            <p className="text-[12px] opacity-75 mt-1 flex items-center gap-1.5">
              {phase === 'speaking' ? <><Icon n="sound" size={13} />{p.name} está falando</> : api.current?.text ? <><Icon n="pen" size={13} />Sua vez</> : <><Icon n="mic" size={13} />{muted ? 'Microfone desligado' : 'Pode falar'}</>}
              {phase === 'speaking' && <button className="underline ml-1" onClick={() => api.current?.hush()}>Parar</button>}
            </p>
          )}

          {live && phrases.length > 0 && (
            <div className="flex gap-1 mt-1.5 flex-wrap">
              {phrases.map(h => <button key={h.de} className="btn sm hud-ghost text-[12px]" title={h.pt} onClick={() => say(h.de, true)} lang={p.code}>{h.de}</button>)}
            </div>
          )}

          {gLive && (
            <div className="flex gap-1 mt-1.5 flex-wrap">
              {qs.map(q => <button key={q.kind} className="btn sm hud-ghost text-[12px]" title={q.pt} onClick={() => ask(q.kind, q.text)} lang={p.code}>{q.text}</button>)}
            </div>
          )}
          {gLive && (
            <form className="flex gap-1.5 mt-2" onSubmit={e => { e.preventDefault(); void typeGuided(draft) }}>
              <input className="flex-1 min-w-0 rounded-md px-2 py-1 text-[14px] text-black" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Pergunte do seu jeito" lang={p.code} aria-label="Sua fala por texto" />
              <button className="btn sm y" type="submit" disabled={!draft.trim() || busy}>Enviar</button>
            </form>
          )}

          {live && (
            <form className="flex gap-1.5 mt-2" onSubmit={e => { e.preventDefault(); say(draft) }}>
              <input className="flex-1 min-w-0 rounded-md px-2 py-1 text-[14px] text-black" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Digite aqui, se preferir" lang={p.code} aria-label="Sua fala por texto" />
              <button className="btn sm y" type="submit" disabled={!draft.trim()}>Enviar</button>
            </form>
          )}

          <div className="flex gap-1.5 mt-2 flex-wrap">
            {(live || gLive) && low && Object.keys(pt).length > 0 && <button className="btn sm hud-ghost" onClick={() => { if (!showPt) help.current++; setShowPt(x => !x) }}>{showPt ? 'Esconder legenda' : 'Legenda em português'}</button>}
            {live && !api.current?.text && <button className="btn sm hud-ghost" onClick={() => { const m = !muted; setMuted(m); api.current?.mute(m) }}><Icon n="mic" size={14} />{muted ? 'Ligar microfone' : 'Desligar microfone'}</button>}
            {(phase === 'error' || phase === 'ended') && !guided && p.voice && <button className="btn sm hud-ghost" onClick={() => void begin(true)}><Icon n="pen" size={14} />Continuar por texto</button>}
            {(phase === 'error' || phase === 'ended') && !guided && <button className="btn sm hud-ghost" onClick={beginGuided}><Icon n="chat" size={14} />Conversa guiada</button>}
            <button className="btn sm hud-ghost" onClick={() => void finish()}>Até logo</button>
          </div>
          {why && <p className="text-[12px] opacity-80 mt-1.5">{why}</p>}
        </>
      )}
    </div>
  )
}
