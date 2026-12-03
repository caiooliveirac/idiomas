// Modo conversa por voz (W11 → missões do W06): um botão grande de falar. Um toque abre o microfone, outro toque
// (ou o Stop da plataforma) fecha e a fala é enviada sozinha. A resposta do parceiro sai em voz pelo chamador.
// O ditado exige um toque por turno: a plataforma não deixa abrir o microfone sem gesto do usuário.
import { useListen } from './useListen'

export function VoiceTurn({ code, disabled, onSend, busyLabel = 'Esperando a resposta…' }: { code: string; disabled?: boolean; onSend: (text: string) => void; busyLabel?: string }) {
  const l = useListen(code, h => { if (h.text.trim()) onSend(h.text.trim()) })
  if (!l.available) return <p className="text-sm text-muted" lang="pt">O modo voz precisa do ditado (Chrome ou app desktop do Claude, com a página aberta no claude.ai). Aqui, escreva a resposta.</p>
  return <div className="flex flex-col items-center gap-2 py-2" lang="pt">
    <button type="button" disabled={disabled && !l.on} onClick={l.toggle} aria-pressed={l.on}
      className={'btn !min-h-16 !px-8 !rounded-full text-[17px] ' + (l.on ? '' : 'y')}
      style={l.on ? { background: 'var(--red)', borderColor: 'var(--red)', color: '#fff' } : undefined}>
      {l.on ? '■ Terminei, enviar' : disabled ? busyLabel : '● Falar'}
    </button>
    {l.on && l.partial && <p className="font-read text-muted text-center m-0" lang={code}>{l.partial}</p>}
    {l.err && <p className="text-sm text-red m-0">{l.err}</p>}
  </div>
}
