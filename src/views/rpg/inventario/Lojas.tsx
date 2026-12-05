import { useState } from 'react'
import { count, type Inventory } from '../../../lib/rpg/items'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'
import { OFERTAS_FREIBURG } from '../../../lib/rpg/packs/objetos-freiburg'
import { bloqueioCompra, comprarObjeto, emReprise, opDaCompra, type Efeito } from '../../../lib/rpg/inventario/acoes'
import { fichaDe, nomeItem, npcNome } from '../../../lib/rpg/inventario/fichas'
import { iso } from '../../../lib/rpg/calendar'
import { speak } from '../../../lib/claude'
import { Icon } from '../../world3d/hud/icons'
import { FiguraItem } from './FiguraItem'
import './Inventario.css'

export function Lojas({ inv, onEfeito, onInventario }: { inv: Inventory; onEfeito: (ef: Efeito) => boolean; onInventario: () => void }) {
  const [reprise, setReprise] = useState(false)
  const [comprou, setComprou] = useState<string | null>(null)
  const agora = new Date()
  return <div className="inv-ui grid gap-3">
    <header className="inv-hero">
      <div><p className="inv-kicker">Freiburg · Altstadt</p><h2 className="display inv-title">Lojas da cidade</h2><p className="text-muted text-[13px]">Leve algo de cada lugar por onde passar.</p></div>
      <div className="inv-balance"><span className="inv-kicker">Carteira</span><b>€ {count(inv, 'euro')}</b></div>
    </header>
    {comprou && <div className="inv-note" role="status"><b>Na sua bolsa: {nomeItem(comprou)} + Kassenbon.</b><p className="text-[13px]">O recibo acompanha a compra. Abra o inventário para ver de onde vieram.</p><button className="btn sm mt-2" onClick={onInventario}>Abrir inventário <Icon n="bag" size={16} /></button></div>}
    {OFERTAS_FREIBURG.map(o => {
      const d = WORLD_CATALOG.get(o.item)!
      const f = fichaDe(d)
      const fora = emReprise(o, agora)
      const motivo = bloqueioCompra(inv, WORLD_CATALOG, o, agora, reprise)
      return <section key={o.item} className="card p-3 grid gap-2">
        <div><p className="inv-kicker">{npcNome(o.npc)}</p><h3 className="display text-[17px]">{o.lugar}</h3></div>
        {o.evento && <p className="text-[12.5px] text-muted">{fora ? reprise ? 'Reprise do evento · lembrança com essa procedência' : 'O mercado de Natal não está na temporada.' : 'O mercado de Natal está na cidade esta temporada.'}</p>}
        {fora && !reprise && <button className="btn sm justify-self-start" onClick={() => setReprise(true)}>Abrir reprise do Weihnachtsmarkt</button>}
        <div className="inv-offer">
          <div className="inv-detail-art"><FiguraItem figura={f.figura} size={65} /></div>
          <div className="grid gap-1">
            <b lang={f.lingua}>{nomeItem(o.item)}</b>
            <span className="text-[13px]">{d.glosa}</span>
            <span className="inv-offer-price">€ {o.preco}</span>
            {o.pfand && <p className="text-[12px] text-muted">€ {o.preco - o.pfand} Kinderpunsch + € {o.pfand} Pfand (caução). Você fica com a caneca.</p>}
          </div>
        </div>
        <div className="inv-note">
          <p lang="de" className="font-read">„{o.chamada}“</p>
          <button className="btn sm ghost mt-1" onClick={() => speak([{ text: o.chamada, voice: `npc:${o.npc}` }], 'de').catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
        </div>
        <button className="btn justify-start" disabled={!!motivo} onClick={() => {
          const data = new Date()
          if (onEfeito(comprarObjeto(inv, WORLD_CATALOG, o.item, opDaCompra(inv, o.item, iso(data)), data, reprise))) setComprou(o.item)
        }}><Icon n="bag" size={18} /> Comprar {o.item === 'tasse' ? 'e ficar com a caneca' : d.nome} · € {o.preco}</button>
        {motivo && <p className="text-[12.5px] text-muted">{motivo}</p>}
        {!motivo && <p className="text-[12px] text-muted">Inclui recibo. Preço fixo no jogo.</p>}
      </section>
    })}
  </div>
}
