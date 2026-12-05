// Oficina da Frau Sommer, dentro da aba Ofício (frente de skills): consertos por encomenda.
// As regras moram em src/lib/rpg/oficina.ts; aqui só se desenha e se grava.
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../world3d/hud/icons'
import { speak } from '../../../lib/claude'
import { logEvent } from '../../../lib/events'
import { count, type Inventory } from '../../../lib/rpg/items'
import { SKILLS, nivel, type SkillLog } from '../../../lib/rpg/skills'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'
import { PENALIDADE, consertosDoDia, descartada, diagnosticar, diagnosticarFiado, entregar, pagamento, passo, passosProntos, renovarOficina, type Conserto, type Oficina as O } from '../../../lib/rpg/oficina'
import { CONSERTOS } from '../../../lib/rpg/oficinaCasos'
import { loadOficina, saveOficina } from '../../../lib/rpg/bancadaSave'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
// ordem embaralhada estável por conserto
const embaralhar = (id: string, n: number) => Array.from({ length: n }, (_, i) => i).sort((a, b) => ((a * 7 + id.length * 3) % n) - ((b * 7 + id.length * 3) % n) || a - b)

export function OficinaView({ inv, skills, sk, onInv, onSkills }: { inv: Inventory; skills: SkillLog; sk: Record<string, number>; onInv: (i: Inventory) => void; onSkills: (s: SkillLog) => void }) {
  const [o, setO] = useState<O | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const dia = today()
  useEffect(() => { loadOficina().then(x => { const n = renovarOficina(CONSERTOS, x, dia); if (n !== x) saveOficina(n); setO(n) }) }, [])
  if (!o) return <p className="text-muted">Abrindo a oficina…</p>
  const commit = (o2: O) => { setO(o2); saveOficina(o2) }
  const subiu = (s2: SkillLog) => {
    if (s2 === skills) return ''
    onSkills(s2)
    const up = SKILLS.filter(x => nivel(s2, x.id) > nivel(skills, x.id))
    return up.length ? ' ' + up.map(x => `${x.nome} subiu para ${nivel(s2, x.id)}.`).join(' ') : ''
  }
  const c = aberto ? CONSERTOS.find(x => x.id === aberto) : null
  if (c) return <ConsertoView c={c} o={o} inv={inv} skills={skills} sk={sk} dia={dia} msg={msg} setMsg={setMsg} onBack={() => { setAberto(null); setMsg(null) }}
    apply={(o2, inv2, s2, m) => { if (o2 !== o) commit(o2); if (inv2 !== inv) onInv(inv2); setMsg((m || '') + subiu(s2) || null) }} />
  const hoje = consertosDoDia(CONSERTOS, dia, o)
  return (
    <div className="grid gap-3">
      <section>
        <h3 className="display text-[17px] mb-1">Oficina da Frau Sommer</h3>
        <p className="text-[13.5px]">Moradores deixam objetos com um bilhete contando o defeito. Você descobre o que quebrou, compra a peça e conserta na ordem do manual. Diagnóstico errado gasta a peça à toa; passo fora de ordem custa {PENALIDADE} € do pagamento.</p>
      </section>
      {hoje.map(x => {
        const e = o.entregues[x.id]
        return <button key={x.id} className="btn text-left justify-start" onClick={() => { setAberto(x.id); setMsg(null) }}>
          <Icon n={e ? 'check' : 'gear'} size={18} />
          <span><span lang="de">{x.objeto.de}</span> <span className="text-muted text-[13px]">· {x.objeto.pt}</span>
            <span className="block text-[12.5px] text-muted">{x.cliente} · paga até {x.paga} €{e ? ` · entregue (${e.paga} €)` : o.andamento[x.id] ? ' · em andamento' : ''}</span></span>
        </button>
      })}
      {hoje.length === 0 && <p className="text-muted">Nada para consertar hoje.</p>}
      <p className="text-[12.5px] text-muted">Fabricação {sk.fabricacao || 0}: {Math.min(3, sk.fabricacao || 0)} passo(s) do começo já saem certos. Investigação 2 descarta uma causa errada do bilhete.</p>
      {msg && <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}>{msg}</p>}
    </div>
  )
}

function ConsertoView({ c, o, inv, skills, sk, dia, msg, setMsg, onBack, apply }: { c: Conserto; o: O; inv: Inventory; skills: SkillLog; sk: Record<string, number>; dia: string; msg: string | null; setMsg: (m: string | null) => void; onBack: () => void; apply: (o: O, inv: Inventory, s: SkillLog, m: string) => void }) {
  const a = o.andamento[c.id] || { erradas: [], feitos: 0, deslizes: 0 }
  const entregue = o.entregues[c.id]
  const [trad, setTrad] = useState(false)
  const fora = descartada(c, sk)
  const ordem = useMemo(() => embaralhar(c.id, c.passos.length), [c.id, c.passos.length])
  const feitos = a.diagnostico === undefined ? 0 : Math.max(a.feitos, passosProntos(c, sk))
  const pronto = a.diagnostico !== undefined && feitos >= c.passos.length
  return (
    <div className="grid gap-3">
      <button className="btn sm ghost justify-self-start" onClick={onBack}>← Oficina</button>
      <div>
        <p className="display text-[19px]" lang="de">{c.objeto.de}</p>
        <p className="text-[13px] text-muted">{c.objeto.pt} · {c.cliente} · paga até {c.paga} €</p>
      </div>
      <div className="card p-3">
        <p className="text-[12.5px] text-muted">o bilhete</p>
        <p lang="de" className="text-[16px] leading-snug">{c.bilhete.de}</p>
        {trad && <p className="text-[13px] text-muted">{c.bilhete.pt}</p>}
        <div className="flex gap-2 mt-1.5">
          <button className="btn sm" onClick={() => speak([{ text: c.bilhete.de, language: 'de' }], 'de').catch(() => {})}><Icon n="sound" size={15} /> Ouvir</button>
          {!trad && <button className="btn sm ghost" onClick={() => setTrad(true)}>Tradução</button>}
        </div>
      </div>
      {a.diagnostico === undefined ? (
        <div className="grid gap-2">
          <p className="text-[15px]"><b>O que quebrou?</b> <span className="text-[12.5px] text-muted">A peça custa {c.peca.preco} € ({c.peca.pt}).</span></p>
          {c.causas.map((x, i) => (
            <button key={i} lang="de" className="btn text-left justify-start" disabled={a.erradas.includes(i) || i === fora} onClick={() => {
              const registra = () => logEvent({ kind: 'roleplay_turn', result: 'done', modality: 'read', src: 'rpg', item: `oficina/${c.id}`, hints: trad || a.erradas.length ? 1 : 0, meta: { rpg: 'skills-oficina', tipo: trad || a.erradas.length ? 'assistida' : 'independente', tentativas: a.erradas.length + 1, unidades: '' } }, 'de')
              const r = diagnosticar(o, skills, inv, WORLD_CATALOG, c, i)
              if (r.ok === false) {
                // sem dinheiro: a Frau Sommer adianta a peça, só se a causa estiver certa (senão, só avisa)
                const f = count(inv, 'euro') < c.peca.preco ? diagnosticarFiado(o, skills, c, i) : null
                if (f) { registra(); apply(f.o, inv, f.skills, `Diagnóstico certo. A Frau Sommer adianta a peça (${c.peca.preco} €) e desconta na entrega.`); return }
                setMsg(r.motivo.startsWith('a peça custa') ? 'Não era isso. Sem dinheiro para a peça, a Frau Sommer só adianta quando o diagnóstico está certo.' : r.motivo); return
              }
              if (r.o.andamento[c.id]?.diagnostico !== undefined) registra()
              apply(r.o, r.inv, r.skills, r.msg)
            }}>
              <span>{x.de}{(trad || a.erradas.includes(i)) && <span className="block text-[12.5px] text-muted">{x.pt}</span>}{i === fora && <span className="block text-[12.5px] text-muted">descartada pela Frau Sommer (Investigação 2)</span>}</span>
            </button>
          ))}
        </div>
      ) : !entregue ? (
        <div className="grid gap-2">
          <p className="text-[15px]"><b>Conserto: {feitos}/{c.passos.length} passos</b> {a.deslizes ? <span className="text-[12.5px] text-muted">· {a.deslizes} fora de ordem (−{PENALIDADE * a.deslizes} €)</span> : null}</p>
          <ol className="grid gap-1 text-[14px]">{c.passos.slice(0, feitos).map((p, i) => <li key={i} lang="de"><Icon n="check" size={14} /> {p.de}</li>)}</ol>
          {!pronto && <>
            <p className="text-[13px] text-muted">Qual é o próximo passo?</p>
            {ordem.filter(i => i >= feitos).map(i => (
              <button key={i} lang="de" className="btn text-left justify-start" onClick={() => {
                const r = passo(o, skills, inv, c, i, sk)
                if (r.ok === false) { setMsg(r.motivo); return }
                apply(r.o, r.inv, r.skills, r.msg)
              }}><span>{c.passos[i].de}{trad && <span className="block text-[12.5px] text-muted">{c.passos[i].pt}</span>}</span></button>
            ))}
          </>}
          {pronto && <button className="btn justify-self-start" onClick={() => {
            const r = entregar(o, skills, inv, WORLD_CATALOG, c, dia)
            if (r.ok === false) { setMsg(r.motivo); return }
            apply(r.o, r.inv, r.skills, `${r.msg} ${c.porque}`)
          }}>Entregar a {c.cliente} ({pagamento(c, a)} €)</button>}
        </div>
      ) : <p className="text-[14px]">Entregue: {c.cliente} pagou {entregue.paga} €. {c.porque}</p>}
      {msg && <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}>{msg}</p>}
    </div>
  )
}
