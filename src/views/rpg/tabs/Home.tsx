// Aba Casa (frente "casa, imóveis e patrimônio"; o painel de skills é da frente "skills e classes").
// Onde você mora, o que está exposto em cada lugar (com a procedência), móveis comprados com euro e as
// visitas do dia, que perguntam de onde veio um objeto. As regras moram em src/lib/rpg/casa.ts.
import { useEffect, useMemo, useState } from 'react'
import { count, type Inventory } from '../../../lib/rpg/items'
import type { Provenance } from '../../../lib/rpg/provenance'
import { efetivos, nivel, type SkillLog } from '../../../lib/rpg/skills'
import { SkillsPanel } from './Skills'
import { Stand } from './Stand'
import { Garden } from './Garden'
import { Shop } from './Shop'
import { Melhorias, Metas } from './Melhorias'
import { WORLD_CATALOG, WORLD_NPCS } from '../../../lib/rpg/stories'
import { MOVEIS, aluguelDoDia, receberAluguel, comprarMovel, desmontarMovel, exponiveis, isMovel, loadCasa, lugaresDe, montarMovel, moradiaById, moradiasDe, mudar, ondeEsta, perguntaDe, precoMovel, reconciliar, responderVisita, saveCasa, visitantes, type CasaResult, type CasaState, type Pergunta } from '../../../lib/rpg/casa'
import { levelForCefr, shuffled } from '../../../lib/rpg/pilotLines'
import { app } from '../../../state'
import { flushDelayed, idle } from '../../../lib/store'
import type { Run } from '../../../lib/rpg/quest'
import { loadRun } from '../../../lib/rpg/save'
import { lanternaQuest2 } from '../../../lib/rpg/packs/lanterna'
import { bilheteDaLanterna, origemDaLanterna, temBilheteDaLanterna, visitaDaLanterna } from '../../../lib/rpg/packs/lanternaVida'
import { Icon } from '../../world3d/hud/icons'
import { speak } from '../../../lib/claude'
import { logEvent } from '../../../lib/events'
import { TapText } from '../../WordSheet'
import { glossForLine } from '../../../lib/rpg/curriculum'
import { DOMINO_OPONENTE, loadDomino, reencontroDomino, type DominoPersistido } from '../../../lib/rpg/domino'
import { Domino } from '../activities/Domino'

import type { RegistroPosse } from '../inventario/useHistorico'
import { agir, opDaAcao, type ContextoPosse } from '../../../lib/rpg/inventario/acoes'
import { dataPt, descreverOrigem, fichaDe, nomeItem } from '../../../lib/rpg/inventario/fichas'
import { FiguraItem } from '../inventario/FiguraItem'
import '../inventario/Inventario.css'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function Home({ inv, prov, skills, onInv, registro, runLanterna, onLembrar }: { inv: Inventory; prov: Provenance; skills: SkillLog; registro: RegistroPosse; onInv?: (inv: Inventory) => void; runLanterna?: Run; onLembrar?: (npc: string, fato: string) => void }) {
  const [st, setSt] = useState<CasaState | null>(null)
  const [bilheteSalvo, setBilheteSalvo] = useState<boolean | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [domino, setDomino] = useState<DominoPersistido | null>(null)
  const [jogandoDomino, setJogandoDomino] = useState(false)
  const [domTrad, setDomTrad] = useState(false)
  const { hist, registrar } = registro
  useEffect(() => {
    let vivo = true
    void loadCasa().then(s => { if (vivo) setSt(reconciliar(s, inv)) })
    return () => { vivo = false }
  }, [])
  // O Diário já conhece o estado da carta antes que o banco confirme o save.
  // Ao reabrir a Aventura (sem o run em memória), espere também as escritas
  // enfileiradas: flushDelayed sozinho não garante uma leitura atualizada.
  useEffect(() => {
    if (runLanterna) return
    let vivo = true
    flushDelayed()
    void idle().then(() => loadRun(lanternaQuest2())).then(run => {
      if (vivo) setBilheteSalvo(temBilheteDaLanterna(run))
    })
    return () => { vivo = false }
  }, [runLanterna])
  useEffect(() => { setSt(s => s && reconciliar(s, inv)) }, [inv])
  useEffect(() => { void loadDomino().then(setDomino) }, [])
  const bilhete = runLanterna ? temBilheteDaLanterna(runLanterna) : bilheteSalvo
  if (!st || !hist || bilhete === null) return <p className="text-muted">Abrindo a casa…</p>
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
  const podeExpor = exponiveis(inv, WORLD_CATALOG).filter(d => fichaDe(d, prov[d.id]).categoria !== 'consumivel')
  const soltos = podeExpor.filter(d => !ondeEsta(st, d.id))
  const barganha = nivel(skills, 'barganha')
  const euros = count(inv, 'euro')
  const origem = (id: string) => origemDaLanterna(id, prov[id]) || descreverOrigem(prov[id])
  const mover = (id: string, lugar?: string) => {
    if (!onInv) return
    const acao = lugar ? 'expor' : 'recolher'
    const ef = agir(inv, WORLD_CATALOG, st, id, { acao, titulo: '', lugar }, opDaAcao(inv, id, acao), new Date())
    if (ef.resultado.ok === false) { setMsg(ef.resultado.motivo); return }
    if (ef.resultado.repetida || !ef.casa) return
    setSt(ef.casa); saveCasa(ef.casa)
    onInv(ef.resultado.inv)
    registrar(inv, ef.resultado.inv, ef.contexto, prov)
    setMsg(ef.mensagem || null)
  }
  const mudarPosse = (i: Inventory, contexto: Omit<ContextoPosse, 'quando'>) => {
    if (!onInv) return
    onInv(i); registrar(inv, i, { ...contexto, quando: today() }, prov)
  }

  return (
    <div className="inv-home grid gap-4">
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
            mudarPosse(r.inv, { acao: 'obter', lugar: 'Seu quarto na WG', detalhe: `Aluguel pago por ${q.nome}.` }); setMsg(`${q.nome} pagou ${a.valor} €.`)
          }}>Receber de {q.nome} ({a.valor} €)</button>}
        </section>
      })()}

      {bilhete && <BilheteSommer />}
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

      <Visitas st={st} prov={prov} bilhete={bilhete} onSave={s => { setSt(s); saveCasa(s) }} />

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
                if (!d) return null
                const f = fichaDe(d, prov[id])
                return <li key={id} className="card p-2.5 flex gap-2 items-start">
                  <div className="inv-detail-art"><FiguraItem figura={f.figura} size={46} /></div>
                  <div className="min-w-0">
                    <p className="text-[14.5px]"><b lang={f.lingua}>{nomeItem(id)}</b> <span className="text-muted text-[12.5px]">· {d.raridade}</span></p>
                    <p className="text-[13px]">{d.glosa}</p>
                    <p className="text-[12px] text-muted">{origem(id)}</p>
                    {origemDaLanterna(id, prov[id]) && <p className="text-[12px] text-muted">{dataPt(prov[id].quando)} · {prov[id].lugar}</p>}
                    {onInv && <button className="text-[12.5px] underline text-muted" onClick={() => mover(id)}>Guardar de volta</button>}
                  </div>
                </li>
              })}</ul>}
              {onInv && ali.length < l.vagas && cabe.length > 0 && (
                <select className="mt-1 text-[13.5px]" value="" aria-label={`Expor em ${l.glosa}`} onChange={e => e.target.value && mover(e.target.value, l.id)}>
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
                mudarPosse(r.inv, { acao: 'comprar', lugar: 'Antiquariat Brandt', com: 'herr-brandt', item: m.item })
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

      <Stand inv={inv} onInv={onInv && (i => mudarPosse(i, { acao: i.ops.at(-1) === 'casa:banca:compra' ? 'comprar' : 'obter', lugar: 'Banca no Münstermarkt' }))} barganha={efetivos(skills, inv.items).barganha || 0} />
      <Garden inv={inv} onInv={onInv && (i => {
        const id = i.ops.at(-1) || ''
        mudarPosse(i, { acao: id.startsWith('casa:verkauf:') ? 'vender' : id.startsWith('casa:saat:') ? 'comprar' : 'obter', lugar: 'Jardim no Dietenbach' })
      })} />
      <Shop inv={inv} onInv={onInv && (i => mudarPosse(i, { acao: 'obter', lugar: 'Laden' }))} />
      <Melhorias inv={inv} st={st} fabricacao={efetivos(skills, inv.items).fabricacao || 0} onInv={onInv && (i => mudarPosse(i, { acao: 'obter', lugar: 'Casa' }))} />
      <Metas inv={inv} st={st} />
      <SkillsPanel skills={skills} />
    </div>
  )
}

function BilheteSommer() {
  const level = levelForCefr(app.global.langs.de?.level)
  const [traducao, setTraducao] = useState(level === 'A0')
  const bilhete = bilheteDaLanterna(level)
  return <section className="inv-note grid gap-2" aria-label="Bilhete da Frau Sommer">
    <p className="inv-kicker">Sobre a mesa · da oficina Sommer</p>
    <h3 className="display text-[19px]">O bilhete da segunda cadeira</h3>
    <p className="font-read text-[18px] leading-snug whitespace-pre-line" lang="de">{bilhete.de}</p>
    {traducao && <p className="text-[13px] text-muted whitespace-pre-line">{bilhete.pt}</p>}
    <button className="btn sm ghost justify-self-start" aria-expanded={traducao} onClick={() => setTraducao(t => !t)}>{traducao ? 'Ocultar tradução' : 'Mostrar tradução'}</button>
    <p className="text-[12px] text-muted">Ela lhe entregou o bilhete depois de abrir a carta.</p>
  </section>
}

// Visitas do dia: quem esteve com você numa aventura passa e olha um objeto.
function Visitas({ st, prov, bilhete, onSave }: { st: CasaState; prov: Provenance; bilhete: boolean; onSave: (s: CasaState) => void }) {
  const dia = today()
  const quem = useMemo(() => visitantes(st, prov, dia), [st.moradia, st.expostos, prov])
  if (!quem.length) return <section><h3 className="display text-[17px] mb-1">Visitas</h3><p className="text-[13.5px] text-muted">Ninguém passou hoje. Exponha algo que você ganhou ou comprou de alguém: essa pessoa vai querer ver onde foi parar.</p></section>
  return (
    <section>
      <h3 className="display text-[17px] mb-2">Visitas de hoje</h3>
      <div className="grid gap-2">{quem.map(npc => <Visita key={npc} npc={npc} st={st} prov={prov} dia={dia} bilhete={bilhete} onSave={onSave} />)}</div>
    </section>
  )
}

function Visita({ npc, st, prov, dia, bilhete, onSave }: { npc: string; st: CasaState; prov: Provenance; dia: string; bilhete: boolean; onSave: (s: CasaState) => void }) {
  const p: Pergunta | null = useMemo(() => perguntaDe(st, prov, WORLD_CATALOG, WORLD_NPCS, npc, dia), [npc, st.expostos, prov, dia])
  const [erros, setErros] = useState(0)
  const [glosa, setGlosa] = useState(false)
  const [nota, setNota] = useState<string | null>(null)
  const nome = WORLD_NPCS[npc]?.nome || npc
  const feita = st.visitas[dia]?.find(v => v.npc === npc)
  const ouvir = (de: string) => speak([{ text: de, voice: `npc:${npc}`, language: 'de' }], 'de').catch(() => {})
  const level = levelForCefr(app.global.langs.de?.level)
  const comentario = bilhete && visitaDaLanterna(st, prov, npc, level)
  // Esta visita reencontra uma peça que ela mesma entregou. Não é
  // uma pergunta sobre procedência, não pede ação linguística nem emite nota.
  if (comentario) return <div className="card p-3 grid gap-1.5">
    <p className="text-[13px] text-muted">{nome} passou para um chá e parou diante da lembrança que lhe deu.</p>
    <div className="flex items-start gap-2">
      <FiguraItem figura={fichaDe(WORLD_CATALOG.get(comentario.item)!, prov[comentario.item]).figura} size={46} />
      <p className="font-read text-[17px] leading-snug" lang="de">„{comentario.fala.de}“</p>
    </div>
    {(level === 'A0' || glosa) && <p className="text-[13px] text-muted">{comentario.fala.pt}</p>}
    <div className="flex flex-wrap gap-2">
      <button className="btn sm ghost" onClick={() => ouvir(comentario.fala.de)}><Icon n="sound" size={16} /> Ouvir</button>
      {level === 'B1' && <button className="btn sm ghost" aria-expanded={glosa} onClick={() => setGlosa(t => !t)}>{glosa ? 'Ocultar tradução' : 'Mostrar tradução'}</button>}
    </div>
  </div>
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
