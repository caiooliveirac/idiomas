// Aba Casa (frente "casa, imóveis e patrimônio"; o painel de skills é da frente "skills e classes").
// Onde você mora, o que está exposto em cada lugar (com a procedência), móveis comprados com euro e as
// visitas do dia, que perguntam de onde veio um objeto. As regras moram em src/lib/rpg/casa.ts.
import { useEffect, useMemo, useState } from 'react'
import { count, type Inventory } from '../../../lib/rpg/items'
import { eventById } from '../../../lib/rpg/calendar'
import type { Provenance } from '../../../lib/rpg/provenance'
import { efetivos, nivel, type SkillLog } from '../../../lib/rpg/skills'
import { SkillsPanel } from './Skills'
import { Stand } from './Stand'
import { Garden } from './Garden'
import { Shop } from './Shop'
import { Melhorias, Metas } from './Melhorias'
import { WORLD_CATALOG, WORLD_NPCS } from '../../../lib/rpg/stories'
import { MOVEIS, aluguelDoDia, receberAluguel, comprarMovel, desmontarMovel, expor, exponiveis, isMovel, loadCasa, lugaresDe, montarMovel, moradiaById, moradiasDe, mudar, ondeEsta, perguntaDe, precoMovel, reconciliar, responderVisita, retirar, saveCasa, visitantes, type CasaResult, type CasaState, type Pergunta } from '../../../lib/rpg/casa'
import { shuffled } from '../../../lib/rpg/pilotLines'
import { Icon } from '../../world3d/hud/icons'
import { speak } from '../../../lib/claude'
import { logEvent } from '../../../lib/events'
import { app } from '../../../state'
import { TapText } from '../../WordSheet'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { DOMINO_OPONENTE, loadDomino, reencontroDomino, type DominoPersistido } from '../../../lib/rpg/domino'
import { Domino } from '../activities/Domino'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const fmt = (d: string) => d.split('-').reverse().join('/')

export function Home({ inv, prov, skills, onInv, onLembrar }: { inv: Inventory; prov: Provenance; skills: SkillLog; onInv?: (inv: Inventory) => void; onLembrar?: (npc: string, fato: string) => void }) {
  const [st, setSt] = useState<CasaState | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [domino, setDomino] = useState<DominoPersistido | null>(null)
  const [jogandoDomino, setJogandoDomino] = useState(false)
  const [domTrad, setDomTrad] = useState(false)
  useEffect(() => {
    loadCasa().then(s => setSt(reconciliar(s, inv)))
    loadDomino().then(setDomino)
  }, [])
  if (!st) return <p className="text-muted">Abrindo a casa…</p>
  if (jogandoDomino) {
    return (
      <Domino
        onVoltar={() => { setJogandoDomino(false); loadDomino().then(setDomino) }}
        onLembrar={onLembrar}
      />
    )
  }

  const put = (r: CasaResult) => { if (r.ok === false) setMsg(r.motivo); else { setSt(r.st); saveCasa(r.st); setMsg(null) } }
  const casa = moradiaById(st.moradia)
  const outras = moradiasDe(inv).filter(m => m.id !== casa.id)
  const lugares = lugaresDe(st)
  const podeExpor = exponiveis(inv, WORLD_CATALOG)
  const soltos = podeExpor.filter(d => !ondeEsta(st, d.id))
  const barganha = nivel(skills, 'barganha')
  const euros = count(inv, 'euro')
  const origem = (id: string) => {
    const o = prov[id]
    return o ? `${fmt(o.quando)} · ${o.lugar} · ${o.titulo}${o.evento ? ` · ${eventById(o.evento)?.de || o.evento}` : ''}${o.com ? ` · com ${WORLD_NPCS[o.com]?.nome || o.com}` : ''}` : 'origem não registrada'
  }

  return (
    <div className="grid gap-4">
      <section className="card p-3">
        <p className="text-[12.5px] text-muted">Onde você mora</p>
        <h3 className="display text-[18px]" lang="de">{casa.nome}</h3>
        <p className="text-[13.5px]">{casa.glosa}. {casa.vantagem}</p>
        {outras.length > 0 && <div className="flex flex-wrap gap-2 mt-2">{outras.map(m =>
          <button key={m.id} className="btn sm" onClick={() => put(mudar(st, inv, m.id))}><Icon n="door" size={16} /> Mudar para: {m.glosa}</button>)}</div>}
        {!moradiasDe(inv).some(m => m.chave) && <p className="text-[13px] text-muted mt-2">Quer um apartamento só seu? No Diário, jogue "Um apartamento só seu": três anúncios, uma visita lotada e um golpe para não cair.</p>}
        {msg && <p className="text-[13px] mt-2" role="status">{msg}</p>}
      </section>

      {(() => {
        const a = aluguelDoDia(st, inv, today())
        if (a.estado === 'sem-inquilino') return st.moradia === 'wg' ? null : <section><h3 className="display text-[17px] mb-1">Seu quarto na WG</h3><p className="text-[13.5px] text-muted">Você ainda tem o contrato do quarto em Herdern. No Diário, "Sublocar o quarto da WG": escreva o anúncio, escolha quem entra e receba um pouco todo dia que jogar.</p></section>
        const q = a.inquilino!
        return <section className="card p-3">
          <h3 className="display text-[17px] mb-1">Seu quarto na WG</h3>
          {a.estado === 'mora-la' && <p className="text-[13.5px]">{q.nome} tem o contrato, mas você ainda mora lá: o aluguel só entra quando você se mudar.</p>}
          {a.estado === 'recebido' && <p className="text-[13.5px]">{q.nome} já pagou hoje ({a.valor} €). Volte amanhã.</p>}
          {a.estado === 'faltou' && <><p className="text-[15px]" lang="de">„{q.desculpa}“</p><p className="text-[13px] text-muted">{q.nome} não pagou hoje. Amanhã tem de novo.</p></>}
          {a.estado === 'a-receber' && <button className="btn sm" onClick={() => {
            const r = receberAluguel(st, inv, WORLD_CATALOG, today())
            if (r.ok === false) { setMsg(r.motivo); return }
            onInv?.(r.inv); setMsg(`${q.nome} pagou ${a.valor} €.`)
          }}>Receber de {q.nome} ({a.valor} €)</button>}
        </section>
      })()}

      <section className="card p-3 grid gap-2" data-testid="casa-domino-card">
        {(() => {
          const nomeOp = WORLD_NPCS[DOMINO_OPONENTE]?.nome || 'Frau Keller'
          const comOp = nomeOp.startsWith('Frau ') ? `a ${nomeOp}` : nomeOp.startsWith('Herr ') ? `o ${nomeOp}` : nomeOp
          const deOp = nomeOp.startsWith('Frau ') ? `da ${nomeOp}` : nomeOp.startsWith('Herr ') ? `do ${nomeOp}` : `de ${nomeOp}`
          const emAndamento = domino?.atual?.fase === 'jogando'
          const falaReencontro = reencontroDomino(domino?.ultima || null)
          return <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="display text-[17px]">Mesa da sala · Dominó</h3>
              {domino && domino.placar.partidas > 0 && (
                <span className="text-[12.5px] text-muted num">
                  Placar: Você {domino.placar.jogador} × {domino.placar.oponente} {nomeOp}
                  {domino.placar.empates > 0 ? ` (${domino.placar.empates} emp.)` : ''}
                </span>
              )}
            </div>
            <p className="text-[13.5px]">
              {emAndamento && domino?.atual
                ? `Partida em andamento com ${comOp}: ${domino.atual.mesa.length} pedra${domino.atual.mesa.length === 1 ? '' : 's'} na mesa (${domino.atual.vez === 'jogador' ? 'sua vez' : `vez ${deOp}`}).`
                : `Partida gratuita de dominó de bloqueio (duplo-seis, sem compra) com ${comOp} na mesa da sala.`}
            </p>
            {falaReencontro && (
              <div className="rounded-lg px-3 py-2 border" data-testid="casa-domino-reencontro">
                <p className="text-[12px] text-muted mb-0.5">{nomeOp} lembra da última partida:</p>
                {app.global.current === 'de'
                  ? <TapText text={falaReencontro.de} glossFor={glossForLine('de', falaReencontro.de) as any} className="text-[15px] leading-snug" />
                  : <p lang="de" className="text-[15px] leading-snug">{falaReencontro.de}</p>}
                {domTrad && <p className="text-[13px] text-muted mt-1">{falaReencontro.pt}</p>}
                <div className="flex flex-wrap gap-2 mt-1.5">
                  <button type="button" className="btn sm" onClick={() => speak([{ text: falaReencontro.de, voice: `npc:${DOMINO_OPONENTE}`, language: 'de' }], 'de', 1, undefined, { semServidor: true }).catch(() => {})}>
                    <Icon n="sound" size={15} /> Ouvir
                  </button>
                  <button type="button" className="btn sm ghost" aria-pressed={domTrad} onClick={() => setDomTrad(v => !v)}>
                    {domTrad ? 'Ocultar tradução' : 'Mostrar tradução'}
                  </button>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn sm" onClick={() => setJogandoDomino(true)} data-testid="casa-domino-btn">
                {emAndamento ? `Retomar dominó com ${comOp}` : `Jogar dominó com ${comOp}`}
              </button>
            </div>
          </>
        })()}
      </section>

      <Visitas st={st} prov={prov} onSave={s => { setSt(s); saveCasa(s) }} />

      <section>
        <h3 className="display text-[17px] mb-2">O que está à vista</h3>
        <ul className="grid gap-3">
          {lugares.map(l => {
            const ali = st.expostos[l.id] || []
            const cabe = soltos.filter(d => l.aceita.includes(d.kind as never))
            return <li key={l.id}>
              <p className="text-[14.5px]"><b lang="de">{l.nome}</b> <span className="text-muted text-[12.5px]">· {l.glosa} · {ali.length}/{l.vagas}</span></p>
              {ali.length > 0 && <ul className="grid gap-1.5 mt-1">{ali.map(id => {
                const d = WORLD_CATALOG.get(id)!
                return <li key={id} className="card p-2.5">
                  <p className="text-[14.5px]"><b lang="de">{d.nome}</b> <span className="text-muted text-[12.5px]">· {d.raridade}</span></p>
                  <p className="text-[13px]">{d.glosa}</p>
                  <p className="text-[12px] text-muted">{origem(id)}</p>
                  <button className="text-[12.5px] underline text-muted" onClick={() => put({ ok: true, st: retirar(st, id) })}>Guardar de volta</button>
                </li>
              })}</ul>}
              {ali.length < l.vagas && cabe.length > 0 && (
                <select className="mt-1 text-[13.5px]" value="" aria-label={`Expor em ${l.glosa}`} onChange={e => e.target.value && put(expor(st, inv, WORLD_CATALOG, l.id, e.target.value))}>
                  <option value="">Pôr aqui…</option>
                  {cabe.map(d => <option key={d.id} value={d.id}>{d.glosa}</option>)}
                </select>
              )}
            </li>
          })}
        </ul>
        {podeExpor.length === 0 && <p className="text-muted text-[13.5px] mt-2">Nada para expor ainda. Objetos e lembranças das suas aventuras chegam com a história de cada um e podem vir para cá.</p>}
        {soltos.length > 0 && <p className="text-[12.5px] text-muted mt-2">Guardados na bolsa: {soltos.map(d => d.glosa).join(' · ')}</p>}
      </section>

      <section>
        <h3 className="display text-[17px] mb-1">Móveis</h3>
        <p className="text-[12.5px] text-muted mb-2">Cada móvel abre um lugar novo. Nesta casa cabem {casa.moveis}. O Herr Brandt vende peças antigas; "VB" na etiqueta quer dizer negociável{barganha >= 1 ? ', e com a sua Barganha você paga 20% menos' : ' (com Barganha 1 você consegue desconto)'}. Você tem € {euros}.</p>
        <ul className="grid gap-2">
          {MOVEIS.map(m => {
            const tem = count(inv, m.item) > 0, montado = st.moveis.includes(m.item), preco = precoMovel(m, barganha)
            return <li key={m.item} className="flex flex-wrap items-baseline gap-2">
              <span className="text-[14px]" lang="de"><b>{m.etiqueta}</b></span>
              <span className="text-[12.5px] text-muted">{m.lugar.glosa}, {m.lugar.vagas} vaga{m.lugar.vagas > 1 ? 's' : ''}</span>
              {!tem && <button className="btn sm" disabled={euros < preco} onClick={() => {
                const r = comprarMovel(inv, WORLD_CATALOG, m, barganha)
                if (r.ok === false) { setMsg(r.motivo); return }
                onInv?.(r.inv)
                setMsg(`Comprado por ${preco} €.${preco < m.preco ? ' O Herr Brandt aceitou a sua proposta.' : ''}`)
                put(montarMovel(st, r.inv, m.item))
              }}>Comprar ({preco} €)</button>}
              {tem && !montado && <button className="btn sm" onClick={() => put(montarMovel(st, inv, m.item))}>Montar</button>}
              {tem && montado && <button className="btn sm ghost" onClick={() => put({ ok: true, st: desmontarMovel(st, m.item) })}>Desmontar</button>}
            </li>
          })}
        </ul>
        {euros === 0 && <p className="text-[12.5px] text-muted mt-1">Euro só se ganha trabalhando no mundo (por exemplo, ajudando na feira).</p>}
      </section>

      <Stand inv={inv} onInv={onInv} barganha={efetivos(skills, inv.items).barganha || 0} />
      <Garden inv={inv} onInv={onInv} />
      <Shop inv={inv} onInv={onInv} />
      <Melhorias inv={inv} st={st} fabricacao={efetivos(skills, inv.items).fabricacao || 0} onInv={onInv} />
      <Metas inv={inv} st={st} />
      <SkillsPanel skills={skills} />
    </div>
  )
}

// Visitas do dia: quem esteve com você numa aventura passa, olha um objeto e pergunta de onde veio.
function Visitas({ st, prov, onSave }: { st: CasaState; prov: Provenance; onSave: (s: CasaState) => void }) {
  const dia = today()
  const quem = useMemo(() => visitantes(st, prov, dia), [st.moradia, st.expostos, prov])
  if (!quem.length) return <section><h3 className="display text-[17px] mb-1">Visitas</h3><p className="text-[13.5px] text-muted">Ninguém passou hoje. Exponha algo que você ganhou ou comprou de alguém: essa pessoa vai querer ver onde foi parar.</p></section>
  return (
    <section>
      <h3 className="display text-[17px] mb-2">Visitas de hoje</h3>
      <div className="grid gap-2">{quem.map(npc => <Visita key={npc} npc={npc} st={st} prov={prov} dia={dia} onSave={onSave} />)}</div>
    </section>
  )
}

function Visita({ npc, st, prov, dia, onSave }: { npc: string; st: CasaState; prov: Provenance; dia: string; onSave: (s: CasaState) => void }) {
  const p: Pergunta | null = useMemo(() => perguntaDe(st, prov, WORLD_CATALOG, WORLD_NPCS, npc, dia), [npc, st.expostos, prov, dia])
  const [erros, setErros] = useState(0)
  const [glosa, setGlosa] = useState(false)
  const [nota, setNota] = useState<string | null>(null)
  const nome = WORLD_NPCS[npc]?.nome || npc
  const feita = st.visitas[dia]?.find(v => v.npc === npc)
  const ouvir = (de: string) => speak([{ text: de, voice: `npc:${npc}`, language: 'de' }], 'de').catch(() => {})
  // sem objeto de outra pessoa para perguntar: só um oi
  if (!p) {
    const fala = { de: 'Ich wollte nur kurz Hallo sagen. Schön haben Sie es hier!', pt: 'Só vim dar um oi. Sua casa está bonita!' }
    return <div className="card p-3"><p className="text-[13px] text-muted">{nome} passou para um café.</p><p className="text-[15px]" lang="de">„{fala.de}“</p><p className="text-[13px] text-muted">{fala.pt}</p>
      <button className="btn sm mt-2" onClick={() => ouvir(fala.de)}><Icon n="sound" size={16} /> Ouvir</button></div>
  }
  const ordem = shuffled(`casa-${dia}-${npc}`, p.opcoes.length)
  const answer = (i: number) => {
    if (i !== p.certa) { setErros(e => e + 1); setNota('Não foi com essa pessoa. A procedência de cada objeto está na lista abaixo.'); return }
    const tipo = erros === 0 && !glosa ? 'independente' : 'assistida'
    logEvent({ kind: 'roleplay_turn', result: 'done', modality: 'speak', src: 'rpg', item: `casa/visita/${npc}`, hints: glosa ? 1 : 0, meta: { rpg: 'casa', tipo, tentativas: erros + 1, unidades: '' } }, 'de')
    onSave(responderVisita(st, dia, p, erros === 0))
    setNota(null)
  }
  return (
    <div className="card p-3">
      <p className="text-[13px] text-muted">{nome} passou para um café e parou na frente de: {WORLD_CATALOG.get(p.item)?.glosa}.</p>
      <p className="text-[15px]" lang="de">„{p.fala.de}“</p>
      {glosa && <p className="text-[13px] text-muted">{p.fala.pt}</p>}
      <div className="flex gap-2 mt-1">
        <button className="btn sm" onClick={() => ouvir(p.fala.de)}><Icon n="sound" size={16} /> Ouvir</button>
        {!feita && !glosa && <button className="btn sm ghost" onClick={() => setGlosa(true)}>Mostrar tradução</button>}
      </div>
      {feita ? <>
        <p className="text-[15px] mt-2" lang="de">„{p.resposta.de}“</p><p className="text-[13px] text-muted">{p.resposta.pt}</p>
      </> : <div className="grid gap-1.5 mt-2">
        <p className="text-[13px]">Conte de quem você ganhou ou comprou:</p>
        {ordem.map(i => <button key={i} className="btn justify-start text-left" onClick={() => answer(i)}><span lang="de">{p.opcoes[i].de}</span>{glosa && <span className="text-muted text-[12.5px] ml-2">{p.opcoes[i].pt}</span>}</button>)}
        {nota && <p className="text-[13px]" role="status">{nota}</p>}
      </div>}
    </div>
  )
}
