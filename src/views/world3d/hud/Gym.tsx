// W23: o treino de ouvido e fala na Turnhalle, dentro do mundo. Usa os mesmos exercícios da aba Treinar (ciclo
// ouvir-digitar-falar, ditado e shadowing), com as mesmas frases (leitura aberta e cards frágeis) e os mesmos eventos.
import { useEffect, useState } from 'react'
import { useApp } from '../../../state'
import { byCode } from '../../../lib/languages'
import { stopSpeaking } from '../../../lib/claude'
import { Cycle, Dictation, Shadowing } from '../../Train'
import { openSheet, sheetOpen } from '../../WordSheet'
import { Icon } from './icons'

type Mode = 'ciclo' | 'ditado' | 'shadowing'
const MODES: [Mode, string, string][] = [
  ['ciclo', 'Ciclo', 'A mesma frase em três provas: entender de ouvido, escrever e dizer de memória.'],
  ['ditado', 'Ditado', 'Ouça e escreva o que ouviu.'],
  ['shadowing', 'Shadowing', 'Ouça e repita colado no áudio.'],
]

export function Gym({ code, place, onClose, onFull }: { code: string; place: string; onClose: () => void; onFull: () => void }) {
  useApp()
  const lang = byCode(code)
  const [m, setM] = useState<Mode>('ciclo')
  const close = () => { void stopSpeaking(); openSheet(null); onClose() }
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement).matches?.('input,textarea,select')) { if (sheetOpen()) openSheet(null); else close() } }
    addEventListener('keydown', h); return () => removeEventListener('keydown', h)
  })
  return (
    <div className="hud-enc" role="dialog" aria-modal="true" aria-label={`${place}: treino`}>
      <header className="hud-enc-h">
        <span className="hud-win-ic dark"><Icon n="dumbbell" size={20} /></span>
        <span className="min-w-0"><b className="display text-[19px] block truncate" style={{ fontFamily: lang.font }}>{place}</b><span className="text-[12px] opacity-75 block">Treino de ouvido e fala · {MODES.find(x => x[0] === m)![2]}</span></span>
        <span className="ml-auto flex gap-1.5 items-center">
          <button className="hud-roll" onClick={onFull} aria-label="Abrir a aba Treinar completa" title="Aba completa (medidor de vocabulário)"><Icon n="fullscreen" size={16} /></button>
          <button className="hud-roll" onClick={close} aria-label="Voltar à praça (Esc)"><Icon n="close" size={16} /></button>
        </span>
      </header>
      <div className="hud-enc-stage">
        <div className="hud-card hud-gym">
          <div className="flex gap-2 flex-wrap">{MODES.map(([k, t]) => <button key={k} className={'hud-key sm ' + (m === k ? 'y' : '')} aria-pressed={m === k} onClick={() => { void stopSpeaking(); setM(k) }}>{t}</button>)}</div>
          <div key={code + m}>{m === 'ciclo' ? <Cycle code={code} /> : m === 'ditado' ? <Dictation code={code} /> : <Shadowing code={code} />}</div>
        </div>
      </div>
    </div>
  )
}
