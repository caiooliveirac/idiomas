// Aba Ofício (frente "skills e classes que mudam o mundo"): a bancada do Herr Brandt. Moradores trazem
// objetos; o jogador escolhe o que examinar, lê e ouve os indícios em alemão, dá o parecer ou decide se
// compra. As regras moram em src/lib/rpg/bancada.ts; aqui só se desenha e se grava.
// A evidência vai para o log W01 como roleplay_turn 'done' (zero XP, D-91), assistida se pediu tradução.
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../world3d/hud/icons'
import { speak } from '../../../lib/claude'
import { logEvent, type LearningEvent } from '../../../lib/events'
import { count, type Inventory } from '../../../lib/rpg/items'
import { registrar, type Provenance } from '../../../lib/rpg/provenance'
import { EQUIP, SKILLS, efetivos, nivel, type SkillLog } from '../../../lib/rpg/skills'
import { WORLD_CATALOG } from '../../../lib/rpg/stories'
import {
  FAIXAS, LOJA, casosDoDia, renovar, comprar, comprarFerramenta, confianca, decidir, dispensar, estados, examesMax, examinar, faixaDe,
  itemDe, precoCompra, precoVenda, restam, taxa, traduzir, vender, visivel, CONFIANCA_FIEL, type Bancada as B, type Caso,
} from '../../../lib/rpg/bancada'
import { CASOS } from '../../../lib/rpg/bancadaCasos'
import { OficinaView } from './Oficina'
import { FornoView } from './Forno'
import { LEMBRANCA_FORNO } from '../../../lib/rpg/forno'
import type { PilotLevel } from '../../../lib/rpg/pilot'
import { loadBanca as loadBancaCasa, turnosFeitos } from '../../../lib/rpg/banca'
import { loadBancada, loadClasse, saveBancada, saveClasse } from '../../../lib/rpg/bancadaSave'
import { JOB_TECNICA, OFICIOS, TECNICA, bonusClasse, jobLv, oficioAtual, virarAprendiz, type Classe } from '../../../lib/rpg/classes'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export interface BancadaProps {
  inv: Inventory
  skills: SkillLog
  prov: Provenance
  onInv: (inv: Inventory) => Promise<boolean>
  onSkills: (s: SkillLog) => void
  onProv: (p: Provenance) => Promise<boolean>
  diaJogado: number
  nivelForno: PilotLevel
  onLembrar: (npc: string, fato: string, dia: number) => Promise<boolean>
  onEvidencia: (e: LearningEvent) => void
}

export function BancadaTab({ inv, skills, prov, onInv, onSkills, onProv, diaJogado, nivelForno, onLembrar, onEvidencia }: BancadaProps) {
  const [b, setB] = useState<B | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [lugar, setLugar] = useState<'bancada' | 'oficina' | 'forno'>('bancada')
  const [turnos, setTurnos] = useState(0)
  useEffect(() => { loadBancaCasa().then(st => setTurnos(turnosFeitos(st))).catch(() => {}) }, [])
  const [classe, setClasse] = useState<Classe | null>(null)
  // quando todos os objetos já passaram pela bancada, uma rodada nova começa ao abrir num dia novo
  useEffect(() => { loadBancada().then(x => { const n = renovar(CASOS, x, today()); if (n !== x) saveBancada(n); setB(n) }); loadClasse().then(setClasse) }, [])
  const sk = useMemo(() => efetivos(skills, inv.items, classe ? bonusClasse(classe, skills) : {}), [skills, inv, classe])
  const dia = today()
  if (!b || !classe) return <p className="text-muted">Abrindo a bancada…</p>
  const trocaLugar = <div className="seg mb-1 flex-wrap"><button aria-pressed={lugar === 'bancada'} onClick={() => { setLugar('bancada'); setMsg(null) }}>Bancada do Brandt</button><button aria-pressed={lugar === 'oficina'} onClick={() => { setLugar('oficina'); setAberto(null); setMsg(null) }}>Oficina da Frau Sommer</button><button aria-pressed={lugar === 'forno'} onClick={() => { setLugar('forno'); setAberto(null); setMsg(null) }}>Forno da Frau Hug</button></div>
  if (lugar === 'forno') return <div className="grid gap-3 min-w-0">{trocaLugar}
    <FornoView inv={inv} dia={diaJogado} nivel={nivelForno} onLembrar={onLembrar} onEvidencia={onEvidencia} onInv={async (i, c, resultado) => {
      // Retomada: o ledger pode já estar na bolsa, mas a procedência ter falhado no save.
      // Reconstrói só a origem do cartão do forno, sem reatribuir outros itens nem pagar de novo.
      const cartao = resultado.desfecho !== 'ruim-entregue' && count(i, LEMBRANCA_FORNO) > 0
      const antes = cartao && !prov[LEMBRANCA_FORNO] ? { ...inv, items: { ...inv.items, [LEMBRANCA_FORNO]: 0 } } : inv
      const pv = registrar(prov, antes, i, WORLD_CATALOG, { quando: dia, lugar: 'Bäckerei Hug', regiao: 'de-altstadt', quest: c.id, titulo: c.titulo.pt, com: c.cliente })
      const ok = await Promise.all([onInv(i), cartao ? onProv(pv) : Promise.resolve(true)])
      return ok.every(Boolean)
    }} />
  </div>
  if (lugar === 'oficina') return <div className="grid gap-3">{trocaLugar}<OficinaView inv={inv} skills={skills} sk={sk} onInv={onInv} onSkills={onSkills} />
    <Ficha skills={skills} sk={sk} inv={inv} onBuy={item => { const r = comprarFerramenta(inv, WORLD_CATALOG, item); if (r.ok === false) { setMsg(r.motivo); return } onInv(r.inv); setMsg(`Você comprou: ${WORLD_CATALOG.get(item)?.glosa}.`) }} />
    {msg && <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}>{msg}</p>}</div>
  const commitB = (b2: B) => { setB(b2); saveBancada(b2) }
  const hoje = casosDoDia(CASOS, dia, b)
  const meus = CASOS.filter(c => count(inv, itemDe(c)) > 0)
  const subiu = (s2: SkillLog) => {
    const up = SKILLS.filter(x => nivel(s2, x.id) > nivel(skills, x.id))
    if (s2 !== skills) onSkills(s2)
    return up.length ? ' ' + up.map(x => `${x.nome} subiu para ${nivel(s2, x.id)}.`).join(' ') : ''
  }
  const caso = aberto ? CASOS.find(c => c.id === aberto) : null
  if (caso) return <CasoView c={caso} b={b} inv={inv} skills={skills} sk={sk} dia={dia} msg={msg} setMsg={setMsg}
    onBack={() => { setAberto(null); setMsg(null) }}
    apply={(r, extra) => {
      if (r.b !== b) commitB(r.b)
      if (r.inv !== inv) {
        const pv = registrar(prov, inv, r.inv, WORLD_CATALOG, { quando: dia, lugar: 'Antiquariat Brandt', regiao: 'de-altstadt', quest: 'skills-bancada', titulo: 'Bancada do Herr Brandt', com: 'herr-brandt' })
        if (pv !== prov) onProv(pv)
        onInv(r.inv)
      }
      setMsg((r.msg || '') + subiu(r.skills) + (extra || '') || null)
    }} />

  const fiel = confianca(b) >= CONFIANCA_FIEL
  return (
    <div className="grid gap-4">
      {trocaLugar}
      <section>
        <h3 className="display text-[17px] mb-1">Bancada do Herr Brandt</h3>
        <p className="text-[13.5px]">Moradores trazem objetos ao antiquário. Uns querem saber se é antigo e quanto vale; outros querem vender. Você examina, cruza os indícios e decide. Errar não prende: amanhã chegam outros objetos.</p>
        <p className="text-[12.5px] text-muted mt-1">Pareceres certos: {confianca(b)} · taxa por parecer: {taxa(b)} €{fiel ? ' (clientes fiéis)' : ` · com ${CONFIANCA_FIEL} certos, o Brandt manda clientes que pagam mais`}</p>
      </section>
      <section className="grid gap-2">
        <h4 className="text-[14px] font-semibold">Hoje na bancada</h4>
        {hoje.map(c => {
          const f = b.feitos[c.id]
          return <button key={c.id} className="btn text-left justify-start" onClick={() => { setAberto(c.id); setMsg(null) }}>
            <Icon n={f ? 'check' : c.tipo === 'venda' ? 'bag' : 'diamond'} size={18} />
            <span><span lang="de">{c.objeto.de}</span> <span className="text-muted text-[13px]">· {c.objeto.pt}</span>
              <span className="block text-[12.5px] text-muted">{c.dono} · {c.tipo === 'venda' ? `quer vender (pede ${c.pede} €)` : 'pede um parecer'}{f ? ` · ${f.acertou ? 'você acertou' : 'você errou'}` : b.abertos[c.id] ? ' · em andamento' : ''}</span></span>
          </button>
        })}
        {hoje.length === 0 && <p className="text-muted">Nada na bancada hoje.</p>}
      </section>
      {meus.length > 0 && <section className="grid gap-2">
        <h4 className="text-[14px] font-semibold">Comprados por você</h4>
        {meus.map(c => <div key={c.id} className="flex flex-wrap gap-2 items-center">
          <span className="text-[13.5px]"><span lang="de">{c.objeto.de}</span> <span className="text-muted">· {WORLD_CATALOG.get(itemDe(c))?.glosa}</span></span>
          <button className="btn sm" onClick={() => {
            const r = vender(skills, inv, WORLD_CATALOG, c, sk)
            if (r.ok === false) { setMsg(r.motivo); return }
            onInv(r.inv); setMsg(r.msg + subiu(r.skills))
          }}>Vender ao Brandt por {precoVenda(c, sk)} €</button>
        </div>)}
        <p className="text-[12.5px] text-muted">O que você guarda fica na estante da aba Casa, com a procedência. Com mais Avaliação ou Barganha, o Brandt paga mais.</p>
      </section>}
      <OficioPanel c={classe} skills={skills} certos={confianca(b)} turnos={turnos} onChange={c2 => { setClasse(c2); saveClasse(c2); window.dispatchEvent(new CustomEvent('idiomas:rpg-classe', { detail: c2 })) }} setMsg={setMsg} />
      <Ficha skills={skills} sk={sk} inv={inv} onBuy={item => {
        const r = comprarFerramenta(inv, WORLD_CATALOG, item)
        if (r.ok === false) { setMsg(r.motivo); return }
        onInv(r.inv); setMsg(`Você comprou: ${WORLD_CATALOG.get(item)?.glosa}.`)
      }} />
      {msg && <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}>{msg}</p>}
    </div>
  )
}

type R = { b: B; inv: Inventory; skills: SkillLog; msg: string }

function CasoView({ c, b, inv, skills, sk, dia, msg, setMsg, onBack, apply }: { c: Caso; b: B; inv: Inventory; skills: SkillLog; sk: Record<string, number>; dia: string; msg: string | null; setMsg: (m: string | null) => void; onBack: () => void; apply: (r: R, extra?: string) => void }) {
  const a = b.abertos[c.id]
  const feito = b.feitos[c.id]
  const [autentico, setAutentico] = useState<boolean | null>(a?.veredito?.autentico ?? null)
  const [faixa, setFaixa] = useState<number | null>(a?.veredito?.faixa ?? null)
  const lista = estados(c, a, sk).filter(visivel)
  const sobra = restam(c, a, sk)
  const decidido = !!a?.decidido
  const ouvir = (t: string) => speak([{ text: t, language: 'de' }], 'de').catch(() => {})
  const fail = (m: string) => setMsg(m)

  return (
    <div className="grid gap-3">
      <button className="btn sm ghost justify-self-start" onClick={onBack}>← Bancada</button>
      <div>
        <p className="display text-[19px]" lang="de">{c.objeto.de}</p>
        <p className="text-[13px] text-muted">{c.objeto.pt} · {c.dono} · {c.tipo === 'venda' ? `quer vender por ${c.pede} €` : 'pede um parecer'}</p>
      </div>
      <p className="text-[12.5px] text-muted">Exames: {Math.max(0, sobra)} de {examesMax(sk)}{sk.investigacao ? ` (Investigação ${sk.investigacao})` : ' · Investigação dá mais exames'}. Pedir tradução não gasta exame, mas conta como ajuda.</p>
      <ul className="grid gap-2">
        {lista.map(({ ind, estado }) => {
          const aberto = estado !== 'fechado'
          const trad = a?.traduzidos.includes(ind.id)
          return <li key={ind.id} className="card p-3">
            <p className="text-[12.5px] text-muted">{estado === 'percebido' ? <b>{ind.onde}</b> : ind.onde}</p>
            {aberto ? <>
              <p lang="de" className="text-[16px] leading-snug">{ind.de}</p>
              {trad && <p className="text-[13px] text-muted">{ind.pt}</p>}
              <div className="flex gap-2 mt-1.5">
                {ind.modo !== 'olhar' && <button className="btn sm" onClick={() => ouvir(ind.de)}><Icon n="sound" size={15} /> Ouvir</button>}
                {!trad && <button className="btn sm ghost" onClick={() => apply({ b: traduzir(b, c, ind.id), inv, skills, msg: '' })}>Tradução</button>}
              </div>
            </> : (
              <button className="btn sm mt-1" disabled={decidido || sobra <= 0} onClick={() => {
                const r = examinar(b, skills, c, ind.id, sk, inv)
                if (r.ok === false) fail(r.motivo); else apply(r)
              }}><Icon n={ind.modo === 'olhar' ? 'diamond' : ind.modo === 'ouvir' ? 'ear' : 'book'} size={15} /> Examinar</button>
            )}
          </li>
        })}
      </ul>
      {!sk.avaliacao && <p className="text-[12.5px] text-muted">Com Avaliação (ou a lupa), você repara em detalhes que agora nem aparecem.</p>}

      {!decidido ? (
        <div className="card p-3 grid gap-2">
          <p className="text-[15px]"><b>{c.tipo === 'venda' ? 'O que você acha?' : 'Seu parecer'}</b></p>
          <div className="seg"><button aria-pressed={autentico === true} onClick={() => setAutentico(true)}>Original de época</button><button aria-pressed={autentico === false} onClick={() => setAutentico(false)}>Reprodução ou cópia</button></div>
          <div className="seg">{FAIXAS.map(f => <button key={f.id} aria-pressed={faixa === f.id} onClick={() => setFaixa(f.id)}>{f.nome}</button>)}</div>
          <button className="btn justify-self-start" disabled={autentico === null || faixa === null} onClick={() => {
            const r = decidir(b, skills, inv, WORLD_CATALOG, c, { autentico: !!autentico, faixa: faixa! }, dia)
            if (r.ok === false) { fail(r.motivo); return }
            const trads = a?.traduzidos.length || 0
            logEvent({ kind: 'roleplay_turn', result: 'done', modality: 'read', src: 'rpg', item: `bancada/${c.id}`, hints: trads, meta: { rpg: 'skills-bancada', tipo: trads ? 'assistida' : 'independente', tentativas: 1, unidades: '' } }, 'de')
            apply(r, c.tipo === 'parecer' ? ` ${c.verdade.porque}` : '')
          }}>{c.tipo === 'venda' ? 'Decidir' : 'Dar o parecer'}</button>
        </div>
      ) : c.tipo === 'venda' && !feito ? (
        <div className="card p-3 grid gap-2">
          <p className="text-[14px]">Você acha que é {a!.veredito!.autentico ? 'original' : 'reprodução'}, {FAIXAS[a!.veredito!.faixa].nome}. {c.dono} pede {c.pede} €{sk.barganha ? `, mas com Barganha ${sk.barganha} aceita ${precoCompra(c, sk)} €` : ''}.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={count(inv, 'euro') < precoCompra(c, sk)} onClick={() => {
              const r = comprar(b, skills, inv, WORLD_CATALOG, c, sk, dia)
              if (r.ok === false) fail(r.motivo); else apply(r)
            }}>Comprar por {precoCompra(c, sk)} €</button>
            <button className="btn ghost" onClick={() => apply({ b: dispensar(b, c, dia), inv, skills, msg: `Você dispensou. O Herr Brandt comenta: ${c.verdade.autentico ? 'era original' : 'era reprodução'}. ${c.verdade.porque}` })}>Dispensar</button>
          </div>
          {count(inv, 'euro') < precoCompra(c, sk) && <p className="text-[12.5px] text-muted">Dinheiro insuficiente (você tem {count(inv, 'euro')} €). Pareceres pagam taxa.</p>}
        </div>
      ) : (
        <div className="card p-3 grid gap-2">
          <p className="text-[14px]">{feito?.acertou ? 'Você acertou' : 'Você errou'}{feito?.faixa ? ', e a faixa de valor também' : ''}. Vale cerca de {c.verdade.valor} € ({FAIXAS[faixaDe(c.verdade.valor)].nome}).</p>
          {count(inv, itemDe(c)) > 0 && <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={() => { const r = vender(skills, inv, WORLD_CATALOG, c, sk); if (r.ok === false) fail(r.motivo); else apply({ ...r, b }) }}>Vender ao Herr Brandt por {precoVenda(c, sk)} €</button>
            <span className="text-[12.5px] text-muted self-center">ou deixe na bolsa: ele já está na estante da aba Casa.</span>
          </div>}
        </div>
      )}
      {msg && <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}>{msg}</p>}
    </div>
  )
}

function Ficha({ skills, sk, inv, onBuy }: { skills: SkillLog; sk: Record<string, number>; inv: Inventory; onBuy: (item: string) => void }) {
  return (
    <section className="grid gap-2">
      <h4 className="text-[14px] font-semibold">O que suas skills mudam aqui</h4>
      <ul className="grid gap-1 text-[13px]">
        <li><b>Avaliação {sk.avaliacao || 0}</b>{(sk.avaliacao || 0) > nivel(skills, 'avaliacao') ? ' (com lupa ou ofício)' : ''}: repara em detalhes sem gastar exame; o Brandt paga mais quando você vende.</li>
        <li><b>Investigação {sk.investigacao || 0}</b>{(sk.investigacao || 0) > nivel(skills, 'investigacao') ? ' (com carteirinha ou ofício)' : ''}: {examesMax(sk)} exames por objeto.</li>
        <li><b>Fabricação {sk.fabricacao || 0}</b>{(sk.fabricacao || 0) > nivel(skills, 'fabricacao') ? ' (com ferramentas ou ofício)' : ''}: na oficina, {Math.min(3, sk.fabricacao || 0)} passo(s) do começo já saem certos.</li>
        <li><b>Barganha {sk.barganha || 0}</b>{(sk.barganha || 0) > nivel(skills, 'barganha') ? ' (com o ofício)' : ''}: quem vende aceita {Math.round(15 * (sk.barganha || 0))}% menos; o Brandt paga um pouco mais.</li>
      </ul>
      <h4 className="text-[14px] font-semibold mt-1">Ferramentas</h4>
      <ul className="grid gap-2">
        {LOJA.map(l => {
          const tem = count(inv, l.item) > 0
          return <li key={l.item} className="flex flex-wrap gap-2 items-center">
            <span className="text-[13.5px]"><b lang="de">{WORLD_CATALOG.get(l.item)?.nome}</b> · {EQUIP.find(e => e.item === l.item)?.efeito}<span className="block text-[12.5px] text-muted" lang="de">{l.quem}: „{l.fala.de}“</span></span>
            {tem ? <span className="text-[12.5px]">na bolsa</span> : <button className="btn sm" disabled={count(inv, 'euro') < l.preco} onClick={() => onBuy(l.item)}>Comprar ({l.preco} €)</button>}
          </li>
        })}
      </ul>
    </section>
  )
}

// Ofício (RPG-20): aprendiz de um mestre, o modelo escolhido pelo Caio em 05/12 (classes.ts). O ofício dá +1
// na skill dele e trocar de mestre não tira nada.
function OficioPanel({ c, skills, certos, turnos, onChange, setMsg }: { c: Classe; skills: SkillLog; certos: number; turnos: number; onChange: (c: Classe) => void; setMsg: (m: string | null) => void }) {
  const o = oficioAtual(c)
  return (
    <section className="grid gap-2 card p-3">
      <h4 className="text-[14px] font-semibold">Seu ofício: {o ? `${o.nome} · Job ${jobLv(o, skills)}` : 'nenhum ainda'}</h4>
      <p className="text-[13px]">{o ? `Aprendiz de ${o.mestre.nome} (${o.mestre.lugar}): ${SKILLS.find(x => x.id === o.skill)?.nome} +1, e o Job sobe com as ações do ofício. ${jobLv(o, skills) >= JOB_TECNICA ? `Técnica aprendida: ${TECNICA[o.id]} (+1 a mais).` : `No Job ${JOB_TECNICA}, ${o.mestre.nome} ensina a técnica da casa: ${TECNICA[o.id]}.`}` : 'Peça a um mestre para ser aprendiz. Cada um tem um teste feito de coisas que você faz no jogo.'} Trocar de mestre não apaga nada.</p>
      <ul className="grid gap-1.5">{OFICIOS.map(of => {
        const tem = of.teste.conta({ skills, pareceresCertos: certos, turnosBanca: turnos })
        return <li key={of.id} className="flex flex-wrap gap-2 items-center">
          <span className="text-[13px]"><b>{of.nome}</b> com {of.mestre.nome} · {SKILLS.find(x => x.id === of.skill)?.nome} +1 · teste: {of.teste.texto} ({Math.min(tem, of.teste.precisa)}/{of.teste.precisa})</span>
          {c.mestre === of.id ? <span className="text-[12.5px]">seu mestre</span> : <button className="btn sm" disabled={tem < of.teste.precisa} onClick={() => {
            const r = virarAprendiz(c, of.id, { skills, pareceresCertos: certos, turnosBanca: turnos })
            if (r.ok === false) setMsg(r.motivo); else { onChange(r.c); setMsg(`Agora você é aprendiz de ${of.mestre.nome}.`) }
          }}>Pedir para ser aprendiz</button>}
        </li>
      })}</ul>
    </section>
  )
}
