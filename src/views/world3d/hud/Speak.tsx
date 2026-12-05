// W23: falar e escrever dentro do mundo. Um morador da praça propõe uma situação (taskPrompt, a mesma da aba), você responde
// falando ou escrevendo e recebe o recast pela mesma RecastBox (lacunas, cards, eventos com where 'mundo').
import { useEffect, useState } from 'react'
import { L, useApp } from '../../../state'
import { byCode } from '../../../lib/languages'
import { taskPrompt } from '../../../lib/prompts'
import { stopSpeaking } from '../../../lib/claude'
import { useAsk, useCaps } from '../../../ui'
import RecastBox from '../../Recast'
import { TapText, Say, openSheet, sheetOpen } from '../../WordSheet'
import { Icon } from './icons'

interface Task { title: string; task: string; points?: string[]; size?: string; phrases?: { t: string; pt: string }[] }

/** Situações que cabem na praça; Missões com papel e fluência 4/3/2 continuam na aba completa. */
const SITS: Record<string, { pt: string; d: string; speech: boolean }> = {
  praca: { pt: 'Opinião na praça', d: 'a neighbour at the town square asks your opinion about something happening in the city (market, festival, traffic, a new shop); answer and defend it for about a minute', speech: true },
  viagem: { pt: 'Resolver um problema', d: 'solve a practical problem in the city (pharmacy, train ticket, lost item, restaurant bill)', speech: true },
  bilhete: { pt: 'Bilhete ao vizinho', d: 'write a short note or message to a neighbour (invitation, apology, request, thanks)', speech: false },
  projeto: { pt: 'Contar o seu projeto', d: 'tell someone at the café about your digital-health or AI project and answer their doubts', speech: true },
}

export function Speak({ code, place, onClose, onFull }: { code: string; place: string; onClose: () => void; onFull: () => void }) {
  useApp()
  const d = L(code), lang = byCode(code), lv = d.prof.level
  const caps = useCaps(), ask = useAsk()
  const [sit, setSit] = useState('praca')
  const [task, setTask] = useState<Task | null>(null)
  const s = SITS[sit]
  const gaps = Object.entries(d.prof.gaps).sort((a, b) => b[1] - a[1]).slice(0, 3)

  async function gen() {
    const j = await ask.run<Task>(taskPrompt(code, lv, s.speech ? 'falar' : 'escrever') + `\nTask type: ${s.d}. Set it in a town where ${lang.pt} (${lang.native}) is spoken, told by a resident in the first person.`)
    if (j?.task) setTask(j)
  }
  const close = () => { void stopSpeaking(); openSheet(null); onClose() }
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement).matches?.('input,textarea,select')) { if (sheetOpen()) openSheet(null); else close() } }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })

  return (
    <div className="hud-enc" role="dialog" aria-modal="true" aria-label={`${place}: falar e escrever`}>
      <header className="hud-enc-h">
        <span className="hud-win-ic dark"><Icon n={s.speech ? 'mic' : 'pen'} size={20} /></span>
        <span className="min-w-0"><b className="display text-[19px] block truncate" style={{ fontFamily: lang.font }}>{place}</b><span className="text-[12px] opacity-75 block">{s.speech ? 'Fale em voz alta; o texto aparece sozinho' : 'Escreva e receba a correção mínima'}</span></span>
        <span className="ml-auto flex gap-1.5 items-center">
          <button className="hud-roll" onClick={onFull} aria-label="Abrir a aba Falar e escrever completa" title="Aba completa (missões com papel, fluência 4/3/2)"><Icon n="fullscreen" size={16} /></button>
          <button className="hud-roll" onClick={close} aria-label="Voltar à praça (Esc)"><Icon n="close" size={16} /></button>
        </span>
      </header>

      <div className="hud-enc-stage">
        <div className="hud-card hud-speak">
          <div className="flex gap-2 flex-wrap">
            {Object.entries(SITS).map(([k, v]) => <button key={k} className={'hud-key sm ' + (k === sit ? 'y' : '')} onClick={() => { setSit(k); setTask(null) }}>{v.pt}<small>{v.speech ? 'falar' : 'escrever'}</small></button>)}
          </div>
          {task ? (
            <div className="hud-speak-task">
              <div className="flex items-start gap-2"><b className="display text-[20px] flex-1" style={{ fontFamily: lang.font }}>{task.title}</b><Say text={task.task} label="▶ Ouvir" /></div>
              <TapText text={task.task} className="font-read text-[17px]" />
              {task.points?.length ? <ul className="pl-5 list-disc text-[15px]">{task.points.map((p, i) => <li key={i}><TapText as="span" text={p} /></li>)}</ul> : null}
              {task.phrases?.length ? <div className="flex flex-wrap gap-1.5 mt-1">{task.phrases.slice(0, 4).map((p, i) => <span key={i} className="chip"><TapText as="span" text={p.t} /> · <span className="text-muted">{p.pt}</span></span>)}</div> : null}
            </div>
          ) : (
            <div className="text-center py-1">
              <p className="opacity-80 mb-2">{s.speech ? 'Alguém da praça puxa conversa. Peça a situação ou fale sobre o tema livre.' : 'Peça o bilhete que um vizinho espera de você, ou escreva livre.'}</p>
              <button className="hud-key y" disabled={ask.busy || !caps.ai} onClick={gen}>{ask.busy ? 'Puxando conversa…' : 'Pedir a situação'}</button>
              <div className="text-[13px] opacity-80 mt-1">{ask.node}</div>
            </div>
          )}
          <RecastBox key={sit + (task?.title || '')} ctx={task ? `${task.title}: ${task.task}` : s.d} speech={s.speech} draftKey={'mundo-' + sit} where="mundo" />
          {gaps.length > 0 && <p className="text-[12.5px] opacity-70">Atenção aos seus erros mais comuns: {gaps.map(([g]) => g).join(', ')}.</p>}
        </div>
      </div>
    </div>
  )
}
