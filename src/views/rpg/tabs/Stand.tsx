// Banca no mercado da Münsterplatz (frente casa e patrimônio): atender, montar a sacola, dar o troco.
// Regras em src/lib/rpg/banca.ts; aqui só desenha, salva e registra a evidência (zero XP).
import { useEffect, useState } from 'react'
import type { Inventory } from '../../../lib/rpg/items'
import { count } from '../../../lib/rpg/items'
import { FREGUESES, PEDIDOS, POR_TURNO, PRODUTOS, precoPonto, TURNOS_PARA_COMPRAR, atender, clientesDoDia, comprarPonto, eDono, euroDe, habitual, loadBanca, notaPara, opcoesTroco, pedidoDoFregues, saveBanca, totalDe, turnosFeitos, type BancaState, type Cesta } from '../../../lib/rpg/banca'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'
import { levelForCefr, shuffled } from '../../../lib/rpg/pilotLines'
import { app } from '../../../state'
import { speak } from '../../../lib/claude'
import { logEvent } from '../../../lib/events'
import { Icon } from '../../world3d/hud/icons'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function Stand({ inv, onInv, barganha = 0 }: { inv: Inventory; onInv?: (inv: Inventory) => void; barganha?: number }) {
  const preco = precoPonto(barganha)
  const [st, setSt] = useState<BancaState | null>(null)
  const [cesta, setCesta] = useState<Cesta>({})
  const [glosa, setGlosa] = useState(false)
  const [nota, setNota] = useState(false) // olhou a anotação do pedido habitual
  const [ouviu, setOuviu] = useState(false)
  const [fase, setFase] = useState<'sacola' | 'troco'>('sacola')
  const [res, setRes] = useState<{ certo: boolean; texto: string } | null>(null)
  useEffect(() => { loadBanca().then(setSt) }, [])
  if (!st) return null

  const dia = today()
  const nivel = levelForCefr(app.global.langs.de?.level)
  const dono = eDono(inv)
  const feitos = st.turnos[dia] || []
  const clientes = clientesDoDia(dia)
  const c = clientes.find(x => !feitos.some(f => f.chave === x.chave))
  const f = c?.fregues ? FREGUESES.find(x => x.id === c.fregues) : undefined
  const ped = c?.pedido ? PEDIDOS.find(x => x.id === c.pedido) : undefined
  const hab = f ? habitual(st, f.id) : false
  const fala = f ? pedidoDoFregues(f, nivel, hab) : ped ? ped[nivel] : null
  const total = totalDe(cesta)
  const notaPaga = notaPara(total)
  const troco = opcoesTroco(total)
  const ordem = shuffled(`banca-${c?.chave}`, troco.valores.length).filter(i => i < troco.valores.length)
  const add = (id: string, d: number) => setCesta(x => ({ ...x, [id]: Math.max(0, Math.round(((x[id] || 0) + d) * 10) / 10) }))
  const proximo = () => { setCesta({}); setGlosa(false); setNota(false); setOuviu(false); setFase('sacola'); setRes(null) }

  const fechar = (valor: number) => {
    if (!c) return
    const r = atender(st, inv, WORLD_CATALOG, c, cesta, valor)
    if (r.ok === false) { setRes({ certo: false, texto: r.motivo }); return }
    setSt(r.st); saveBanca(r.st)
    if (r.inv !== inv) onInv?.(r.inv)
    const certo = r.ganho > 0
    const assist = glosa || nota
    logEvent({ kind: 'roleplay_turn', result: 'done', modality: ouviu ? 'listen' : 'read', src: 'rpg', item: `casa/banca/${f?.id || ped?.id}`, hints: assist ? 1 : 0, meta: { rpg: 'casa-banca', tipo: certo && !assist ? 'independente' : 'assistida', tentativas: 1, unidades: '' } }, 'de')
    const certoTxt = Object.entries(c.cesta).map(([id, q]) => { const p = PRODUTOS.find(x => x.id === id)!; return `${p.unidade === 'kg' ? `${String(q).replace('.', ',')} kg de` : `${q} de`} ${p.glosa}` }).join(' e ')
    setRes(certo
      ? { certo, texto: `„Danke, schönen Tag noch!“ Você ganhou ${r.ganho} €.` }
      : { certo, texto: `Não era bem isso: o pedido era ${certoTxt} (${euroDe(totalDe(c.cesta))}, troco de ${euroDe(notaPara(totalDe(c.cesta)) - totalDe(c.cesta))}). O freguês corrigiu, mas hoje não paga a sua parte.` })
  }

  return (
    <section className="card p-3">
      <h3 className="display text-[17px] mb-1">{dono ? 'Sua banca no mercado' : 'A banca da Frau Yilmaz'}</h3>
      <p className="text-[12.5px] text-muted mb-2">{dono
        ? 'O ponto é seu: metade de cada venda bem feita fica com você.'
        : `Você cobre o turno da Frau Yilmaz: 2 € por freguês bem atendido. "Ein Pfund" = meio quilo.`} Turno de hoje: {feitos.length}/{POR_TURNO}.</p>

      {res ? (
        <div className="grid gap-2">
          <p className="text-[14px]" role="status">{res.texto}</p>
          <button className="btn sm justify-self-start" onClick={proximo}>{c ? 'Próximo freguês' : 'Fechar o turno'}</button>
        </div>
      ) : !c ? <p className="text-[13.5px]">Turno encerrado: {feitos.filter(x => x.certo).length} de {POR_TURNO} bem atendidos. A feira volta amanhã.</p> : (
        <div className="grid gap-2">
          <p className="text-[13px] text-muted">{f ? `${f.nome}, freguesa(o) fixa(o)${hab ? ', chega e já sorri para você' : ''}.` : 'Um freguês chega à banca.'}</p>
          <p className="text-[15.5px]" lang="de">„{fala!.de}“</p>
          {glosa && <p className="text-[13px] text-muted">{fala!.pt}</p>}
          {nota && f && <p className="text-[13px]">Sua anotação: {pedidoDoFregues(f, 'A0', false).de.replace(/, bitte.*$/, '')}</p>}
          <div className="flex flex-wrap gap-2">
            <button className="btn sm" onClick={() => { setOuviu(true); speak([{ text: fala!.de, voice: f ? `npc:${f.id}` : 'npc:frau-yilmaz', language: 'de' }], 'de').catch(() => {}) }}><Icon n="sound" size={16} /> Ouvir</button>
            {!glosa && <button className="btn sm ghost" onClick={() => setGlosa(true)}>Mostrar tradução</button>}
            {hab && !nota && <button className="btn sm ghost" onClick={() => setNota(true)}>Olhar minha anotação</button>}
          </div>
          {fase === 'sacola' ? <>
            <ul className="grid gap-1 mt-1">{PRODUTOS.map(p => (
              <li key={p.id} className="flex items-center gap-2 text-[14px]">
                <button className="btn sm ghost" aria-label={`menos ${p.nome}`} onClick={() => add(p.id, p.unidade === 'kg' ? -0.5 : -1)}>−</button>
                <span className="tabular-nums w-10 text-right">{p.unidade === 'kg' ? `${String(cesta[p.id] || 0).replace('.', ',')}` : cesta[p.id] || 0}</span>
                <button className="btn sm ghost" aria-label={`mais ${p.nome}`} onClick={() => add(p.id, p.unidade === 'kg' ? 0.5 : 1)}>+</button>
                <span lang="de"><b>{p.nome}</b></span><span className="text-muted text-[12.5px]">{String(p.preco.toFixed(2)).replace('.', ',')} {p.un}</span>
              </li>))}</ul>
            <button className="btn justify-self-start" disabled={total === 0} onClick={() => setFase('troco')}>Pesar e cobrar ({euroDe(total)})</button>
          </> : <>
            <p className="text-[14.5px]" lang="de">Você: „Das macht {euroDe(total)}.“ · Freguês: „Hier, {notaPaga} Euro.“</p>
            <p className="text-[13px]">Quanto você devolve?</p>
            <div className="flex flex-wrap gap-2">{ordem.map(i => <button key={i} className="btn" onClick={() => fechar(troco.valores[i])}>{euroDe(troco.valores[i])} zurück</button>)}</div>
            <button className="text-[12.5px] underline text-muted justify-self-start" onClick={() => setFase('sacola')}>Voltar e mexer na sacola</button>
          </>}
        </div>
      )}

      {!dono && (
        <div className="mt-3 text-[13px]">
          {turnosFeitos(st) >= TURNOS_PARA_COMPRAR
            ? <><p>A Frau Yilmaz quer diminuir o ritmo e oferece o ponto por {preco} €{barganha >= 1 ? ' (com a sua Barganha, 6 € a menos)' : ''}. Você tem {count(inv, 'euro')} €.</p>
              <button className="btn sm mt-1" disabled={count(inv, 'euro') < preco} onClick={() => { const r = comprarPonto(st, inv, WORLD_CATALOG, barganha); if (r.ok === false) setRes({ certo: false, texto: r.motivo }); else onInv?.(r.inv) }}>Comprar o ponto ({preco} €)</button></>
            : <p className="text-muted">Depois de {TURNOS_PARA_COMPRAR} turnos completos ({turnosFeitos(st)} até agora), a Frau Yilmaz conversa sobre vender o ponto.</p>}
        </div>
      )}
    </section>
  )
}
