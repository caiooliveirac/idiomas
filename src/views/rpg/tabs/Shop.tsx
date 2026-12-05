// A loja na Konviktstraße (frente casa e patrimônio): quem opera e a sua parte do dia.
// Regras em src/lib/rpg/imoveis.ts. Nada paga XP (D-84).
import { useState } from 'react'
import { count, type Inventory } from '../../../lib/rpg/items'
import { LADEN_THEKE, receberDaLoja, rendaDaLoja } from '../../../lib/rpg/imoveis'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function Shop({ inv, onInv }: { inv: Inventory; onInv?: (inv: Inventory) => void }) {
  const [msg, setMsg] = useState<string | null>(null)
  const dia = today()
  const r = rendaDaLoja(inv, dia)
  if (r.estado === 'sem-loja') return (
    <section>
      <h3 className="display text-[17px] mb-1">Uma loja</h3>
      <p className="text-[13.5px] text-muted">Na Konviktstraße há uma vitrine vazia com um cartaz da prefeitura. No Diário, "Uma loja na Altstadt": assuma o ponto e escolha quem vai operar.</p>
    </section>
  )
  const l = r.lojista
  return (
    <section className="card p-3">
      <h3 className="display text-[17px] mb-1" lang="de">{l ? `${l.negocio} · Konviktstraße` : 'Ladenlokal Konviktstraße'}</h3>
      {!l ? <p className="text-[13.5px] text-muted">A chave é sua, mas ninguém opera a loja ainda. Volte ao Diário e escolha um candidato.</p> : <>
        <p className="text-[13px] text-muted mb-2">{l.nome}. {l.efeito}{count(inv, LADEN_THEKE) > 0 ? ' Com o balcão montado, rende 1 € a mais.' : ''}</p>
        {r.estado === 'a-receber' && <button className="btn sm" onClick={() => { const x = receberDaLoja(inv, WORLD_CATALOG, dia); if (x.ok === false) setMsg(x.motivo); else { onInv?.(x.inv); setMsg(`Recebido: ${r.valor} €.`) } }}>Receber a parte de hoje ({r.valor} €)</button>}
        {r.estado === 'recebido' && <p className="text-[13.5px]">A parte de hoje ({r.valor} €) já está na sua Bolsa. Amanhã tem mais.</p>}
        {r.estado === 'fechado' && <p className="text-[13.5px]"><span lang="de">„{l.desculpa}“</span> Hoje a loja não abriu.</p>}
      </>}
      {msg && <p className="text-[13.5px] mt-2" role="status">{msg}</p>}
    </section>
  )
}
