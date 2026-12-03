// W19 · Painel da fonte única (D-75): mostra se este aparelho sincroniza com o servidor e deixa forçar uma rodada.
import { useEffect, useState } from 'react'
import { syncStatus, onSyncStatus, syncNow, connectWeb, getToken, CONNECTOR } from '../lib/sync'
import { reloadFrom } from '../state'
import { S } from '../lib/store'
import { Panel } from '../ui'

const ago = (t: number) => {
  if (!t) return 'nunca'
  const s = Math.round((Date.now() - t) / 1000)
  return s < 60 ? 'agora há pouco' : s < 3600 ? `há ${Math.round(s / 60)} min` : `há ${Math.round(s / 3600)} h`
}

export default function SyncPanel() {
  const [, tick] = useState(0)
  const [tok, setTok] = useState(getToken())
  useEffect(() => onSyncStatus(() => tick(x => x + 1)), [])
  const s = syncStatus
  const where = s.mode === 'artifact' ? 'Artifact' : s.mode === 'web' ? 'site' : ''
  return (
    <Panel title="Sincronização">
      <p className="text-sm text-muted mb-3">O progresso fica no servidor do idiomas e é o mesmo no Artifact e em idiomas.mnrs.com.br. Cada aparelho guarda uma cópia e troca as mudanças sozinho; offline, elas esperam aqui.</p>
      {s.mode === 'off' ? (
        <div className="status mb-2" role="status">Desligada neste aparelho. {s.why}</div>
      ) : (
        <div className="status mb-2" role="status">
          Ligada ({where}). Última troca: {ago(s.last)}. {s.pending ? `${s.pending} mudança(s) esperando envio.` : 'Nada esperando envio.'}
          {s.err && <> {s.err}</>}
        </div>
      )}
      <div className="flex flex-wrap gap-2 items-center">
        {s.mode !== 'off' && <button className="btn sm y" disabled={s.busy} onClick={() => syncNow()}>{s.busy ? 'Sincronizando…' : 'Sincronizar agora'}</button>}
      </div>
      {s.mode === 'artifact' && s.err && (
        <p className="text-sm text-muted mt-2">No claude.ai, adicione o conector personalizado <b>{CONNECTOR}</b> com o endereço que termina no seu token (https://idiomas.mnrs.com.br/mcp/…). O token está no .env do servidor.</p>
      )}
      {S.mode !== 'db' && (
        <div className="mt-3">
          <label className="text-sm block mb-1" htmlFor="sync-token">Token deste aparelho</label>
          <div className="flex flex-wrap gap-2">
            <input id="sync-token" type="password" autoComplete="off" className="text-sm border rounded px-2 py-1 flex-1 min-w-0" value={tok} onChange={e => setTok(e.target.value)} />
            <button className="btn sm" disabled={!tok.trim() || s.busy} onClick={() => connectWeb(tok, reloadFrom)}>Conectar</button>
          </div>
        </div>
      )}
    </Panel>
  )
}
