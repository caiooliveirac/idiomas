// O Kleingarten do jogador (frente casa e patrimônio): ler o saquinho, plantar, colher, levar à banca.
// Regras em src/lib/rpg/imoveis.ts; aqui só desenha e salva. Nada paga XP (D-84).
import { useEffect, useState } from 'react'
import { count, type Inventory } from '../../../lib/rpg/items'
import { SAATEN, beetesDe, compraColheitaCheia, colher, estadoBeet, loadGarten, plantar, saatById, saveGarten, temGarten, valorColheita, venderColheita, type GartenState } from '../../../lib/rpg/imoveis'
import { eDono } from '../../../lib/rpg/banca'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function Garden({ inv, onInv }: { inv: Inventory; onInv?: (inv: Inventory) => void }) {
  const [st, setSt] = useState<GartenState | null>(null)
  const [escolha, setEscolha] = useState<number | null>(null) // canteiro escolhido para plantar
  const [lendo, setLendo] = useState<string | null>(null) // saquinho aberto
  const [glosa, setGlosa] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { loadGarten().then(setSt) }, [])
  if (!st) return null

  if (!temGarten(inv)) return (
    <section>
      <h3 className="display text-[17px] mb-1">Um jardim</h3>
      <p className="text-[13.5px] text-muted">Na Kleingartenanlage am Dietenbach, o jardim 14 está para ser repassado. No Diário, "Um jardim no Dietenbach": com ele você planta e leva a colheita para a banca.</p>
    </section>
  )

  const hoje = today()
  const dono = eDono(inv)
  const salvar = (r: { st: GartenState; inv: Inventory }) => { setSt(r.st); saveGarten(r.st); if (r.inv !== inv) onInv?.(r.inv) }
  const valor = valorColheita(inv, dono)
  const colheita = SAATEN.filter(s => count(inv, s.ernte) > 0)
  const saat = lendo ? saatById(lendo) : undefined

  return (
    <section className="card p-3">
      <h3 className="display text-[17px] mb-1" lang="de">Parzelle 14 · am Dietenbach</h3>
      <p className="text-[12.5px] text-muted mb-2">Leia o saquinho antes de plantar: cada semente tem a sua época, e no frio quase nada pega. Volte outro dia para colher.</p>
      <ul className="grid gap-2">{Array.from({ length: beetesDe(inv) }, (_, i) => {
        const e = estadoBeet(st.beete[i] ?? null, hoje)
        return (
          <li key={i} className="flex flex-wrap items-center gap-2 text-[14px]">
            <b>Canteiro {i + 1}:</b>
            {e.estado === 'livre' && <><span className="text-muted">livre</span><button className="btn sm ghost" onClick={() => { setEscolha(i); setLendo(null); setMsg(null) }}>Plantar…</button></>}
            {e.estado === 'crescendo' && <span><span lang="de">{e.saat.nome}</span>: brotando, {e.faltam === 1 ? 'colhe amanhã' : `faltam ${e.faltam} dias`}</span>}
            {e.estado === 'pronto' && <><span><span lang="de">{e.saat.nome}</span>: pronto!</span><button className="btn sm" onClick={() => { const r = colher(st, inv, WORLD_CATALOG, i, hoje); if (r.ok === false) setMsg(r.motivo); else { salvar(r); setMsg(`Você colheu ${e.saat.colhe} × ${e.saat.glosa}.`) } }}>Colher</button></>}
            {e.estado === 'perdido' && <><span><span lang="de">{e.saat.nome}</span>: não brotou. O saquinho dizia: <i lang="de">{e.saat.tuete.split('.')[0]}.</i></span><button className="btn sm ghost" onClick={() => { const r = colher(st, inv, WORLD_CATALOG, i, hoje); if (r.ok !== false) { salvar(r); setMsg('Canteiro limpo.') } }}>Limpar</button></>}
          </li>
        )
      })}</ul>

      {escolha !== null && (
        <div className="mt-3 grid gap-2">
          <p className="text-[13px]">Os saquinhos de sementes da Laube (1 € cada). Você tem {count(inv, 'euro')} €.</p>
          <div className="flex flex-wrap gap-2">{SAATEN.map(s => <button key={s.id} className={`btn sm ${lendo === s.id ? '' : 'ghost'}`} lang="de" onClick={() => { setLendo(s.id); setGlosa(false) }}>{s.nome}</button>)}</div>
          {saat && <div className="grid gap-1">
            <p className="text-[14.5px]" lang="de">„{saat.tuete}“</p>
            {glosa ? <p className="text-[13px] text-muted">{saat.tueteGlosa}</p> : <button className="text-[12.5px] underline text-muted justify-self-start" onClick={() => setGlosa(true)}>Mostrar tradução</button>}
            <div className="flex gap-2">
              <button className="btn sm" disabled={count(inv, 'euro') < saat.preco} onClick={() => { const r = plantar(st, inv, WORLD_CATALOG, escolha, saat.id, hoje); if (r.ok === false) setMsg(r.motivo); else { salvar(r); setMsg(`Plantado no canteiro ${escolha + 1}.`); setEscolha(null); setLendo(null) } }}>Plantar no canteiro {escolha + 1} ({saat.preco} €)</button>
              <button className="btn sm ghost" onClick={() => { setEscolha(null); setLendo(null) }}>Cancelar</button>
            </div>
          </div>}
        </div>
      )}

      {colheita.length > 0 && (
        <div className="mt-3 text-[13.5px]">
          <p>Na Bolsa: {colheita.map(s => `${count(inv, s.ernte)} × ${s.glosa}`).join(', ')}.</p>
          <button className="btn sm mt-1" onClick={() => { const r = venderColheita(st, inv, WORLD_CATALOG, dono); if (r.ok === false) setMsg(r.motivo); else { salvar(r); setMsg(`Vendido na banca: +${r.ganho} €.`) } }}>
            Levar para a banca ({valor} €{dono ? '' : compraColheitaCheia(inv) ? ', a Lea compra pelo preço cheio' : ', a Frau Yilmaz paga metade para revender'})
          </button>
        </div>
      )}
      {msg && <p className="text-[13.5px] mt-2" role="status">{msg}</p>}
    </section>
  )
}
