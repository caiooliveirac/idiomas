import { useEffect, useRef, useState } from 'react'
import { count, type Inventory } from '../../../lib/rpg/items'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'
import { OFERTAS_FREIBURG } from '../../../lib/rpg/packs/objetos-freiburg'
import { bloqueioCompra, comprarObjeto, emReprise, opDaCompra, type Efeito } from '../../../lib/rpg/inventario/acoes'
import { fichaDe, nomeItem, npcNome } from '../../../lib/rpg/inventario/fichas'
import { iso } from '../../../lib/rpg/calendar'
import { Icon } from '../../world3d/hud/icons'
import { FiguraItem } from './FiguraItem'
import { ouvirObjeto } from './voz'
import './Inventario.css'

export function Lojas({ inv, onEfeito, onInventario }: { inv: Inventory; onEfeito: (ef: Efeito) => boolean; onInventario: () => void }) {
  const [reprise, setReprise] = useState(false)
  const [comprou, setComprou] = useState<string | null>(null)
  const [semVoz, setSemVoz] = useState<string | null>(null)
  const agora = new Date()
  const painel = useRef<HTMLDivElement>(null)
  useEffect(() => { if (comprou) painel.current?.closest('.hud-win-b')?.scrollTo({ top: 0 }) }, [comprou])
  const ultima = OFERTAS_FREIBURG.find(o => o.item === comprou)
  return <div ref={painel} className="inv-ui grid gap-3">
    <header className="inv-hero">
      <div><p className="inv-kicker">Freiburg · Altstadt</p><h2 className="display inv-title">Lojas da cidade</h2><p className="text-muted text-[13px]">Leve algo de cada lugar por onde passar.</p></div>
      <div className="inv-balance"><span className="inv-kicker">Carteira</span><b>€ {count(inv, 'euro')}</b></div>
    </header>
    {comprou && <div className="inv-note" role="status"><div className="flex items-center gap-2">
      <FiguraItem figura={fichaDe(WORLD_CATALOG.get(comprou)!).figura} size={52} /><div className="min-w-0"><b>Na sua bolsa: {nomeItem(comprou)} + Kassenbon.</b>
      <p className="text-[12.5px]">{ultima?.lugar} · € {ultima?.preco} pagos</p></div></div><p className="text-[13px] mt-1">O recibo acompanha a compra. Abra o inventário para ver de onde vieram.</p><button className="btn sm mt-2" onClick={onInventario}>Abrir inventário <Icon n="bag" size={16} /></button></div>}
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
          <button className="btn sm ghost mt-1" onClick={() => void ouvirObjeto(o.chamada, 'de', 1, `npc:${o.npc}`).then(ok => setSemVoz(ok ? null : o.item))}><Icon n="sound" size={16} /> Ouvir</button>
          {semVoz === o.item && <p className="text-muted text-[12px]" role="status">Voz indisponível agora. A fala está escrita acima.</p>}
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
