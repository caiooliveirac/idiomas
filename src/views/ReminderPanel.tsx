// W22 (D-88) · Lembrete de estudo em Progresso. A permissão só é pedida no toque em "Ativar lembrete".
import { useEffect, useState } from 'react'
import { Panel } from '../ui'
import { icsDiario, textoLembrete } from '../lib/lembrete'
import { ativar, desligar, lembrete, mudarHora, onLembrete, nomeIdioma, testar, vencidosAgora } from '../lib/lembreteRun'

async function baixarIcs(hora: string) {
  const ics = icsDiario(hora, Date.now(), lembrete.suporte.artifact ? 'https://idiomas.mnrs.com.br' : location.origin)
  const filename = 'lembrete-idiomas.ics', blob = new Blob([ics], { type: 'text/calendar' })
  const C: any = (globalThis as any).claude
  try {
    // oxlint-disable-next-line react-hooks/rules-of-hooks -- C.use é a API de capacidades do Artifact, não o hook use() do React
    const dl = C?.use ? await C.use('downloads').catch(() => null) : null
    if (dl) { await dl.save({ filename, data: blob }); return true }
  } catch (e: any) { if (e?.code === 'cancelled') return false }
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename
    document.body.appendChild(a); a.click(); a.remove()
    return true
  } catch { return false }
}

/** O que este aparelho consegue, em uma frase honesta. */
export function alcance(s: typeof lembrete.suporte, on: boolean, fundo: boolean): string {
  if (s.artifact) return 'No Artifact não há notificação. Use o site idiomas.mnrs.com.br instalado, ou ponha o lembrete no calendário.'
  if (s.ios && !s.notif) return 'No iPhone, a notificação só existe no app instalado (Compartilhar › Adicionar à Tela de Início) e só sai com ele aberto. Para ser lembrado com o app fechado, use o calendário.'
  if (s.ios) return 'No iPhone, a notificação só sai com o app aberto ou em segundo plano. Com ele fechado, quem lembra é o calendário.'
  if (!s.notif) return 'Este navegador não mostra notificações do site. Use o calendário.'
  if (on && fundo) return 'Neste aparelho o lembrete chega mesmo com o app fechado. A hora é aproximada: é o navegador que decide quando acorda o app.'
  if (s.periodic && !s.instalado) return 'Com o Idiomas aberto, mesmo em segundo plano, o lembrete sai na hora. Instale o app (menu do navegador › Instalar) para receber com ele fechado.'
  if (s.periodic) return 'Com o app aberto, o lembrete sai na hora. Com ele fechado, o navegador decide quando acorda o app, e a hora é aproximada.'
  return 'Neste navegador o lembrete só sai com o Idiomas aberto, mesmo em segundo plano. Com ele fechado, use o calendário.'
}

export default function ReminderPanel() {
  const [, tick] = useState(0)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => onLembrete(() => tick(x => x + 1)), [])
  const { prefs, permissao, suporte, fundo } = lembrete
  const ligado = prefs.on && permissao === 'granted'
  const v = vencidosAgora()
  const estado = !suporte.notif ? 'Indisponível neste aparelho.'
    : permissao === 'denied' ? 'Bloqueado: as notificações do Idiomas estão negadas nas configurações do navegador.'
      : ligado ? `Ligado. Todo dia às ${prefs.hora}, se houver revisão vencida.`
        : prefs.on ? 'Falta a permissão de notificação neste aparelho. Toque em Ativar lembrete.'
          : 'Desligado.'
  return (
    <Panel title="Lembrete de estudo">
      <p className="text-sm text-muted mb-3">Uma notificação por dia, no horário que você escolher, e só quando houver revisão vencida. Nada é enviado a servidor: o lembrete mora neste aparelho.</p>
      <div className="status mb-3" role="status" data-lembrete={ligado ? 'on' : 'off'}>{estado}</div>
      <div className="flex flex-wrap gap-3 items-end">
        <label className="field w-40">Horário
          <input className="input num" type="time" value={prefs.hora} onChange={e => { mudarHora(e.target.value); setMsg('') }} />
        </label>
        {suporte.notif && (ligado
          ? <button className="btn ghost" onClick={() => { desligar(); setMsg('') }}>Desligar lembrete</button>
          : <button className="btn y" disabled={busy || permissao === 'denied'} onClick={async () => {
            setBusy(true)
            const r = await ativar().catch(() => 'indisponivel' as const)
            setBusy(false)
            setMsg(r === 'ok' ? '' : r === 'negada' ? 'Sem a permissão não há lembrete. Você pode liberar depois nas configurações do navegador.' : 'O app ainda não está pronto para notificar neste aparelho. Recarregue e tente de novo.')
          }}>{busy ? 'Pedindo permissão…' : 'Ativar lembrete'}</button>)}
        {ligado && <button className="btn ghost" onClick={async () => setMsg((await testar().catch(() => false)) ? 'Notificação de teste enviada.' : 'Não consegui mostrar a notificação.')}>Testar agora</button>}
      </div>
      {ligado && <p className="text-sm mt-3">Agora: {v.total ? textoLembrete(v, nomeIdioma).body : 'nenhuma revisão vencida, então eu ficaria calado'}.</p>}
      <p className="text-sm text-muted mt-3">{alcance(suporte, ligado, fundo)}</p>
      <div className="flex flex-wrap gap-3 items-center mt-3">
        <button className={'btn sm ' + (suporte.ios || !suporte.notif ? 'y' : 'ghost')} onClick={async () => setMsg((await baixarIcs(prefs.hora)) ? 'Abra o arquivo para pôr o lembrete diário no calendário. Importar de novo com outra hora atualiza o mesmo evento.' : 'Não deu para baixar.')}>Adicionar ao calendário</button>
        <span className="text-[13px] text-muted flex-1 min-w-[16ch]">O calendário avisa todo dia às {prefs.hora}, mesmo sem revisão vencida.</span>
      </div>
      {msg && <div className="status mt-3" role="status">{msg}</div>}
    </Panel>
  )
}
