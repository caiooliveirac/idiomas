// Melhorias da casa e metas de longo prazo (frente casa e patrimônio). Regras em src/lib/rpg/melhorias.ts.
import { useState } from 'react'
import { count, type Inventory } from '../../../lib/rpg/items'
import type { CasaState } from '../../../lib/rpg/casa'
import { ANMELDUNG, PRECO_DACHPAPPE, SOLAR, SOLAR_MODUL, SOLAR_ONDE, instalarSolar, metas, receberStrom, repararLaube, stromDoDia } from '../../../lib/rpg/melhorias'
import { LAUBENDACH, temGarten } from '../../../lib/rpg/imoveis'
import { shuffled } from '../../../lib/rpg/pilotLines'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function Metas({ inv, st }: { inv: Inventory; st: CasaState }) {
  const ms = metas(inv, st)
  const feitas = ms.filter(m => m.feito).length
  return (
    <section className="card p-3">
      <h3 className="display text-[17px] mb-1">Metas da sua vida em Freiburg</h3>
      <p className="text-[12.5px] text-muted mb-2">{feitas} de {ms.length} conquistadas.</p>
      <div className="h-1.5 rounded bg-[var(--line,#ddd)] mb-2" aria-hidden><div className="h-1.5 rounded bg-[var(--accent,#c80)]" style={{ width: `${Math.round(100 * feitas / ms.length)}%` }} /></div>
      <ul className="grid gap-1 text-[13.5px]">{ms.map(m => <li key={m.id}>{m.feito ? '✓' : '○'} {m.nome}{!m.feito && <span className="text-muted text-[12.5px]"> · {m.dica}</span>}</li>)}</ul>
    </section>
  )
}

export function Melhorias({ inv, st, fabricacao, onInv }: { inv: Inventory; st: CasaState; fabricacao: number; onInv?: (inv: Inventory) => void }) {
  const [form, setForm] = useState(false)
  const [glosa, setGlosa] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const dia = today()
  const temModulo = count(inv, SOLAR_MODUL) > 0, instalado = count(inv, SOLAR) > 0
  const jardim = temGarten(inv), dach = count(inv, LAUBENDACH) > 0
  if (!temModulo && !instalado && !jardim) return null
  const onde = SOLAR_ONDE[st.moradia] || SOLAR_ONDE.wg
  const strom = stromDoDia(inv, dia, st.moradia)
  const ordem = shuffled('casa-anmeldung', ANMELDUNG.opcoes.length)
  const aplicar = (r: ReturnType<typeof receberStrom>, ok: string) => { if (r.ok === false) setMsg(r.motivo); else { onInv?.(r.inv); setMsg(ok) } }
  return (
    <section className="card p-3">
      <h3 className="display text-[17px] mb-2">Melhorias</h3>
      {temModulo && !instalado && <div className="grid gap-2 mb-3">
        <p className="text-[13.5px]"><b lang="de">Balkonkraftwerk</b>: o módulo do laboratório solar. {onde.porque}</p>
        {onde.pode && !form && <button className="btn sm justify-self-start" onClick={() => { setForm(true); setMsg(null) }}>Instalar e registrar</button>}
        {onde.pode && form && <div className="grid gap-2">
          <p className="text-[14px]" lang="de">„{ANMELDUNG.de}“</p>
          {glosa ? <p className="text-[13px] text-muted">{ANMELDUNG.pt}</p> : <button className="text-[12.5px] underline text-muted justify-self-start" onClick={() => setGlosa(true)}>Mostrar tradução</button>}
          <p className="text-[13px]">{ANMELDUNG.pergunta}</p>
          <div className="grid gap-1">{ordem.map(i => <button key={i} className="btn sm ghost text-left" onClick={() => aplicar(instalarSolar(inv, WORLD_CATALOG, st.moradia, i), 'Instalado e registrado. Em dia de sol, a conta de luz fica 1 € mais leve.')}>{ANMELDUNG.opcoes[i]}</button>)}</div>
        </div>}
      </div>}
      {instalado && <div className="text-[13.5px] mb-3">
        <b lang="de">Balkonkraftwerk</b>: {strom.estado === 'a-receber' ? <button className="btn sm ml-1" onClick={() => aplicar(receberStrom(inv, WORLD_CATALOG, dia, st.moradia), 'Economia de hoje: +1 €.')}>Dia de sol: anotar a economia (1 €)</button>
          : strom.estado === 'recebido' ? 'a economia de hoje já está na Bolsa.' : strom.estado === 'guardado' ? `guardado. ${onde.porque}` : <span lang="de">Heute bewölkt</span>}
      </div>}
      {jardim && <div className="text-[13.5px]">
        <b lang="de">Laubendach</b>: {dach ? 'telhado novo; a casinha guarda as ferramentas e o jardim ganhou um quarto canteiro.'
          : <>o telhado da casinha tem goteira. Consertado, abre um quarto canteiro. <button className="btn sm ml-1" disabled={fabricacao < 1 && count(inv, 'euro') < PRECO_DACHPAPPE} onClick={() => aplicar(repararLaube(inv, WORLD_CATALOG, fabricacao), 'Telhado consertado: um canteiro a mais no jardim.')}>{fabricacao >= 1 ? 'Consertar com o material do Herr Schwörer (Fabricação)' : `Comprar papel asfáltico e consertar (${PRECO_DACHPAPPE} €)`}</button></>}
      </div>}
      {msg && <p className="text-[13.5px] mt-2" role="status">{msg}</p>}
    </section>
  )
}
