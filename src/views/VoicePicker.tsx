// W19 · Escolher a voz de cada idioma ouvindo a prévia do catálogo (não gasta crédito).
import { useEffect, useRef, useState } from 'react'
import { candidates, choose, loadVoice, saveVoice, type VoiceChoice } from '../lib/voices'
import { byCode } from '../lib/languages'
import { onSyncStatus } from '../lib/sync'
import { Panel } from '../ui'

export default function VoicePicker({ code }: { code: string }) {
  const list = candidates(code)
  const [v, setV] = useState<VoiceChoice | null>(null)
  const [playing, setPlaying] = useState('')
  const [miss, setMiss] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null)
  useEffect(() => {
    let on = true
    const load = () => { loadVoice(code).then(x => { if (on) setV(x) }) }
    load()
    const off = onSyncStatus(load)   // outro aparelho pode ter trocado a voz
    return () => { on = false; off(); audio.current?.pause() }
  }, [code])
  if (!list.length) return null
  const play = (id: string, url: string) => {
    audio.current?.pause()
    if (playing === id) { setPlaying(''); return }
    const a = new Audio(url)
    audio.current = a
    a.onended = () => setPlaying('')
    a.play().then(() => { setPlaying(id); setMiss(false) }, () => { setPlaying(''); setMiss(true) })
  }
  const pick = (role: 'narr' | 'second', id: string) => {
    const next = choose(code, v, role, id)
    if (next && next !== v) { setV(next); saveVoice(code, next) }
  }
  return (
    <Panel title={`Voz do ${byCode(code).pt.toLowerCase()}`}>
      <p className="text-sm text-muted mb-3">Uma voz fixa por idioma, para o ouvido se acostumar com ela. Ouça a prévia (não gasta crédito) e marque a narração e, se quiser, uma segunda voz para diálogos. A escolha sincroniza com o servidor; os áudios novos saem com ela.</p>
      <div className="flex flex-col gap-2">
        {list.map(c => (
          <div key={c.id} className="border-b border-line py-2">
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn sm" aria-label={`Ouvir ${c.name}`} onClick={() => play(c.id, c.preview)}>{playing === c.id ? 'Parar' : 'Ouvir'}</button>
              <b>{c.name}</b><span className="text-sm text-muted">{c.g === 'f' ? 'feminina' : 'masculina'}</span>
              <span className="flex-1" />
              <button className={'btn sm' + (v?.narr === c.id ? ' y' : '')} aria-pressed={v?.narr === c.id} onClick={() => pick('narr', c.id)}>Narração</button>
              <button className={'btn sm' + (v?.second === c.id ? ' y' : '')} aria-pressed={v?.second === c.id} disabled={v?.narr === c.id} onClick={() => pick('second', c.id)}>Segunda</button>
            </div>
            {c.desc && <p className="text-sm text-muted mt-1">{c.desc}</p>}
          </div>
        ))}
      </div>
      {miss && <p className="text-sm text-muted mt-2">A prévia não tocou aqui. No Artifact o áudio de fora é bloqueado; abra em idiomas.mnrs.com.br.</p>}
    </Panel>
  )
}
