import { useState } from 'react'
import { isBeginner } from '../../../lib/languages'
import { HOURS, HOURS_ID } from '../../../lib/world/regions/interiors/apotheke'
import type { ActivityProps } from './registry'

const options = [
  {
    ask: 'Eine Packung Taschentücher, bitte.', askPt: 'Um pacote de lenços de papel, por favor.',
    reply: 'Gerne. Hier, bitte!', replyPt: 'Claro. Aqui está!',
    result: 'Frau Vogel põe um pacote de lenços no balcão. Você agradece.',
  },
  {
    ask: 'Wann haben Sie geöffnet?', askPt: 'Quando vocês estão abertos?',
    reply: 'Montag bis Freitag von acht bis achtzehn Uhr. Am Samstag bis dreizehn Uhr.',
    replyPt: 'De segunda a sexta das oito às dezoito. No sábado até as treze.',
    result: 'A farmacêutica aponta para o quadro de horários.',
  },
  {
    ask: 'Wo finde ich den Notdienst?', askPt: 'Onde encontro o plantão?',
    reply: 'Am Eingang hängt der Aushang. Dort steht, welche Apotheke Notdienst hat.',
    replyPt: 'O aviso está na entrada. Lá está escrito qual farmácia está de plantão.',
    result: 'Agora você sabe como perguntar pelo aviso de plantão.',
  },
] as const

function Hours({ gloss }: { gloss: boolean }) {
  return <div className="rounded-lg border border-line bg-[#f6edda] text-[#293e35] p-4 text-center">
    <h3 className="display text-xl mb-2 border-b border-[#9ba99a] pb-1" lang="de">{HOURS[0]}</h3>
    <div lang="de" className="leading-relaxed font-medium space-y-1">
      {HOURS.slice(1).map(line => <p key={line}>{line}</p>)}
    </div>
    {gloss && <p className="text-sm mt-3 pt-2 border-t border-[#9ba99a]">Horário de funcionamento · Seg–Sex 8–18h · Sáb 9–13h · Dom fechado · Plantão: consulte o aviso.</p>}
    <p className="text-xs mt-3 opacity-80">Horários fictícios do jogo.</p>
  </div>
}

export default function Apotheke({ targetId, level, visiting }: ActivityProps) {
  const gloss = isBeginner(level)
  const [choice, setChoice] = useState<number | null>(null)
  if (targetId === HOURS_ID) return <div className="space-y-3">
    <p className="text-sm text-muted">Você consulta o aviso junto à porta da farmácia.</p>
    <Hours gloss={gloss} />
  </div>
  const selected = choice === null ? null : options[choice]
  return <div className="space-y-4">
    <div className="rounded-lg p-3 border border-line bg-c0">
      <span className="kicker">Frau Vogel · Farmacêutica</span>
      <p className="text-lg mt-1" lang="de">Guten Tag! Was kann ich für Sie tun?</p>
      {gloss && <p className="text-sm text-muted">Bom dia! O que posso fazer por você?</p>}
    </div>
    <div className="space-y-2">
      <p className="text-sm text-muted">O que você quer pedir ou saber?</p>
      {options.map((option, i) => <button key={option.ask} type="button" aria-pressed={choice === i}
        onClick={() => setChoice(i)} className={`block w-full text-left rounded-lg border p-3 ${choice === i ? 'border-ink bg-c0' : 'border-line bg-panel'}`}>
        <span className="font-medium" lang="de">{option.ask}</span>
        {gloss && <span className="block text-sm text-muted mt-1">{option.askPt}</span>}
      </button>)}
    </div>
    <div aria-live="polite">
      {selected && <div className="rounded-lg p-3 border border-line bg-c0 space-y-2">
        <p className="font-medium" lang="de">{selected.reply}</p>
        {gloss && <p className="text-sm text-muted">{selected.replyPt}</p>}
        <p className="text-sm">{selected.result}</p>
      </div>}
    </div>
    {choice === 1 || choice === 2 ? <Hours gloss={gloss} /> : null}
    <p className="text-xs text-muted">Conversa e horários fictícios · {visiting ? 'Visita cultural' : 'Exploração'} sem compra, XP ou registro de estudo.</p>
  </div>
}
