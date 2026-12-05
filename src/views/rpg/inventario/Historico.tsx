import type { Historico, LinhaPosse } from '../../../lib/rpg/inventario/historico'
import type { Provenance } from '../../../lib/rpg/provenance'
import { dataPt, descreverOrigem, nomeItem, npcNome } from '../../../lib/rpg/inventario/fichas'
import { eventById } from '../../../lib/rpg/calendar'
import { Icon } from '../../world3d/hud/icons'

const VERBO: Record<LinhaPosse['acao'], string> = {
  comprar: 'Compra', obter: 'Encontrou / recebeu', usar: 'Usou', entregar: 'Entrega', expor: 'Exposição em casa',
  recolher: 'Recolheu para a bolsa', vender: 'Venda', trocar: 'Troca', descartar: 'Descarte', recuperar: 'Recuperou', operacao: 'Registro de atividade',
}
function itens(xs: Record<string, number>) {
  return Object.entries(xs).map(([id, n]) => id === 'euro' ? `€ ${n}` : `${n}× ${nomeItem(id)}`).join(' · ')
}
export function LinhaDoTempo({ hist, vazia = 'Ainda não há movimentos registrados para este objeto.' }: { hist: Historico; vazia?: string }) {
  if (!hist.length) return <p className="text-muted text-[13px]">{vazia}</p>
  return <ol className="inv-timeline">
    {[...hist].reverse().map(l => <li className="card p-2.5" key={l.id}>
      <div className="flex flex-wrap justify-between items-baseline gap-x-2">
        <b>{VERBO[l.acao]}{l.item ? ` · ${nomeItem(l.item)}` : ''}</b>
        <span className="text-[12px] text-muted">{l.quando ? dataPt(l.quando) : 'Data não registrada'}</span>
      </div>
      {(l.lugar || l.com || l.titulo) && <p className="text-[12.5px] text-muted">{[l.lugar, l.com && 'com ' + npcNome(l.com), l.titulo, l.evento && eventById(l.evento)?.de].filter(Boolean).join(' · ')}</p>}
      {Object.keys(l.entrou).length > 0 && <p className="text-[13px]"><b>{l.recuperado ? 'Entrada prevista' : 'Entrou'}:</b> {itens(l.entrou)}</p>}
      {Object.keys(l.saiu).length > 0 && <p className="text-[13px]"><b>{l.recuperado ? 'Saída prevista' : 'Saiu'}:</b> {itens(l.saiu)}</p>}
      {l.detalhe && <p className="text-[13px]">{l.detalhe}</p>}
      {l.recuperado && <p className="text-[11.5px] text-muted mt-1">Registro recuperado do inventário. Detalhes não gravados na época podem estar ausentes.</p>}
    </li>)}
  </ol>
}
export function MinhaHistoria({ hist, prov }: { hist: Historico; prov: Provenance }) {
  const origens = Object.entries(prov).sort((a, b) => (b[1].quando || '').localeCompare(a[1].quando || ''))
  return <div className="grid gap-4">
    <section className="inv-section">
      <div><p className="inv-kicker">Diário de posse</p><h3 className="display mt-1">Por onde você andou</h3></div>
      <p className="text-muted text-[13px]">Compras, presentes, achados e coisas que já deixaram sua bolsa. As últimas 300 operações ficam neste diário.</p>
      <LinhaDoTempo hist={hist} vazia="Sua história começa quando encontrar ou comprar alguma coisa." />
    </section>
    {origens.length > 0 && <section className="inv-section">
      <h3 className="display">Primeiras lembranças</h3>
      <p className="text-muted text-[13px]">A primeira procedência de cada peça fica, mesmo depois de usá-la ou vendê-la.</p>
      {origens.map(([id, o]) => <article className="card p-2.5 flex gap-2 items-start" key={id}><Icon n="map" size={20} /><div className="min-w-0"><b>{nomeItem(id)}</b><p className="text-[12.5px] text-muted">{descreverOrigem(o)}</p></div></article>)}
    </section>}
  </div>
}
