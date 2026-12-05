// Janela "Aventura" (RPG-08/16/17/22/23/24, D-91): joga a missão-piloto e os capítulos dos vínculos
// (a vizinha Frau Keller e a cachorra Luna) dentro do modo Jogar.
// Diário com o objetivo, ações do lugar (com o motivo quando uma não dá), desafio com fala real na língua do
// lugar, ajuda escalonada, inventário, carteira e coleção com pistas. As regras moram em src/lib/rpg/;
// esta tela só desenha e salva. A evidência vai para o log W01 como roleplay_turn 'done' (zero XP, D-91).
import { useEffect, useMemo, useRef, useState } from 'react'
import { GameWindow } from '../world3d/hud/Hud'
import { Icon } from '../world3d/hud/icons'
import { app } from '../../state'
import { speak } from '../../lib/claude'
import { logEvent, readEvents, type LearningEvent, type Modality } from '../../lib/events'
import { TapText } from '../WordSheet'
import { STATE_NAME, UNITS, glossForLine, unitById, unitStates, type UnitState } from '../../lib/rpg/curriculum'
import { count, type Inventory } from '../../lib/rpg/items'
import { progress } from '../../lib/rpg/collections'
import { abandonar, ajuda as nextHelp, nodeOf, options, restaurar, step, type Edge, type Run } from '../../lib/rpg/quest'
import { MAP_COLLECTION } from '../../lib/rpg/pilot'
import { levelFor, levelForCefr, shuffled, type PilotLine } from '../../lib/rpg/pilotLines'
import { loadAdventure, loadBonds, loadProvenance, loadRun, loadSkills, saveAdventure, saveBonds, saveProvenance, saveSkills } from '../../lib/rpg/save'
import { NIVEIS, SKILLS, niveis, nivel, praticar, proximo, type SkillLog } from '../../lib/rpg/skills'
import { activeEvents, eventById, WORLD_EVENTS } from '../../lib/rpg/calendar'
import { registrar, type Provenance } from '../../lib/rpg/provenance'
import { lembrar } from '../../lib/rpg/bonds'
import { FATOS, MEMORIA_FALAS, VISITANTES } from '../../lib/rpg/relogio'
import { BONDS, PILOT_ID, RELOGIO_ID, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../../lib/rpg/stories'
import { acompanhar, concluir, convidar, convites, disponiveis, encontrar, responder, saudacao, tick, type BondWorld, type Greeting } from '../../lib/rpg/bonds'
import { LUNA_GREETINGS } from '../../lib/rpg/luna'

const PILOT_CATALOG = WORLD_CATALOG
const PILOT_NPCS = WORLD_NPCS
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
// avisa o mundo 3D (thread do mundo/HUD) que um companheiro passou a seguir ou deixou de seguir o jogador
const announceCompanions = (w: BondWorld) => window.dispatchEvent(new CustomEvent('idiomas:rpg-companheiros', { detail: BONDS.filter(b => w.bonds[b.id]?.companheiro).map(b => b.id) }))

const MOD: Record<string, Modality> = { ouvir: 'listen', ler: 'read', falar: 'speak', escrever: 'write' }
const REGION: Record<string, string> = { 'de-altstadt': 'Freiburg', 'fr-saint-claire': 'Saint-Claire (França)' }

const levelOf = (lingua: string) => levelForCefr(app.global.langs[lingua]?.level)

type Tab = 'diario' | 'pessoas' | 'bolsa' | 'casa' | 'caderno'
// o HUD pede uma aba ao abrir a Aventura (window 'idiomas:rpg-abrir', detail {aba}); a janela pode montar depois
let pedida: Tab | null = null
if (typeof window !== 'undefined') window.addEventListener('idiomas:rpg-abrir', e => { const a = (e as CustomEvent).detail?.aba; if (a === 'vizinhos') pedida = 'pessoas'; else if (['diario', 'pessoas', 'bolsa', 'casa', 'caderno'].includes(a)) pedida = a })
// histórias jogáveis pelo diário (os capítulos de vínculo entram por Pessoas)
const HISTORIAS = [{ id: PILOT_ID, nome: 'O mapa da feirante' }, { id: RELOGIO_ID, nome: 'O relógio cuco' }]

export function Adventure({ lang, onClose }: { lang: string; onClose: () => void }) {
  const [storyId, setStoryId] = useState(PILOT_ID)
  const story = useMemo(() => storyOf(storyId, levelOf('de')) || storyOf(PILOT_ID, levelOf('de'))!, [storyId])
  const def = story.def
  const lineFor = story.lineFor
  const [st, setSt] = useState<{ inv: Inventory; run: Run } | null>(null)
  const [bonds, setBonds] = useState<BondWorld | null>(null)
  const [greet, setGreet] = useState<Record<string, Greeting>>({})
  const [tab, setTab] = useState<Tab>(() => { const t = pedida || 'diario'; pedida = null; return t })
  const [skills, setSkills] = useState<SkillLog>({})
  const [prov, setProv] = useState<Provenance>({})
  const [reprises, setReprises] = useState<string[]>([])
  const eventos = useMemo(() => activeEvents(new Date(), reprises), [reprises])
  // visitante só está na cidade com o evento dele; skills dão rotas a mais
  const ctx = useMemo(() => ({ eventos, skills: niveis(skills), ausentes: Object.entries(VISITANTES).filter(([, ev]) => !eventos.includes(ev)).map(([npc]) => npc) }), [eventos, skills])
  const [hint, setHint] = useState<{ nivel: number; texto: string } | null>(null)
  const [open, setOpen] = useState<Edge | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  // domínio por unidade, por língua: o log lido ao abrir mais o que se faz nesta sessão, pela mesma regra
  // de unitStates (dois dias diferentes sem ajuda), para o crescimento A0→B1 valer já durante o jogo
  const [evs, setEvs] = useState<Record<string, LearningEvent[]>>({})
  // skills e procedência chegam junto com o inventário: nenhuma ação roda antes, para não salvar por cima
  // de um registro ainda não lido
  useEffect(() => {
    Promise.all([loadAdventure(def), loadSkills(), loadProvenance()]).then(([x, sk, pv]) => { setSkills(sk); setProv(pv); setSt({ inv: x.inv, run: x.run }) })
  }, [])
  // trocar de história mantém o inventário em memória (o salvo pode estar atrasado pelo debounce)
  // progresso de cada história em memória: voltar a uma história antes do salvo terminar não perde passos
  const runs = useRef<Record<string, Run>>({})
  useEffect(() => {
    if (!st) return
    const cached = runs.current[def.id]
    if (cached) setSt(s => s && { ...s, run: cached })
    else loadRun(def).then(run => { runs.current[def.id] ||= run; setSt(s => s && { ...s, run: runs.current[def.id] }) })
  }, [def])
  useEffect(() => {
    loadBonds().then(w0 => {
      const d = today()
      let w = tick(w0, d)
      // a saudação sai do que o NPC lembra antes deste encontro; o convite do dia fica registrado
      setGreet(Object.fromEntries(BONDS.map(b => [b.id, saudacao(w, b.id, d).tipo])))
      for (const c of convites(BONDS, w)) w = convidar(w, c.bond.id, c.capitulo.id)
      for (const b of BONDS) w = encontrar(w, b.id, d)
      setBonds(w); saveBonds(w); announceCompanions(w)
    })
  }, [])
  const commitBonds = (w: BondWorld) => { setBonds(w); saveBonds(w); announceCompanions(w) }
  useEffect(() => {
    for (const l of ['de', 'fr']) readEvents(l, 'roleplay_turn').then(ev => setEvs(m => ({ ...m, [l]: [...ev, ...(m[l] || [])] }))).catch(() => {})
  }, [])
  const states = useMemo(() => Object.fromEntries(Object.entries(evs).map(([l, ev]) => [l, unitStates(ev)])), [evs])
  const statesOf = (l: string) => states[l] || new Map<string, UnitState>()

  // ao trocar de história, o progresso dela chega um instante depois: até lá, nada de usar o run da anterior
  if (!st || st.run.quest !== def.id) return <GameWindow title="Aventura" icon="scroll" onClose={onClose}><p className="text-muted">Abrindo o diário…</p></GameWindow>
  const { inv, run } = st
  const node = nodeOf(def, run.no)
  const commit = (inv2: Inventory, run2: Run) => { runs.current[def.id] = run2; setSt({ inv: inv2, run: run2 }); saveAdventure(def, inv2, run2) }

  const go = (edgeId: string, extra?: { tentativas: number; unidades: string[] }) => {
    const r = step(def, PILOT_CATALOG, run, inv, edgeId, ctx)
    if (r.ok === false) { setMsg(r.motivo); return }
    const e0 = nodeOf(def, run.no).saidas.find(x => x.id === edgeId)!
    const sk = praticar(skills, def.id, e0)
    if (sk !== skills) {
      const subiu = SKILLS.filter(x => nivel(sk, x.id) > nivel(skills, x.id))
      setSkills(sk); saveSkills(sk)
      if (subiu.length) setTimeout(() => setMsg(m => `${m ? m + ' · ' : ''}${subiu.map(x => `${x.nome} subiu para ${nivel(sk, x.id)}.`).join(' ')}`), 0)
    }
    const pv = registrar(prov, inv, r.inv, PILOT_CATALOG, { quando: today(), lugar: nodeOf(def, run.no).lugar, regiao: nodeOf(def, run.no).regiao, quest: def.id, titulo: def.titulo, evento: e0.evento, com: e0.npc })
    if (pv !== prov) { setProv(pv); saveProvenance(pv) }
    if (e0.lembra && bonds) commitBonds(lembrar(bonds, e0.lembra.npc, e0.lembra.fato))
    if (r.evidencia) {
      const e = logEvent({
        kind: 'roleplay_turn', result: 'done', modality: MOD[r.evidencia.modalidade] || 'read', src: 'rpg',
        item: `${def.id}/${r.evidencia.edge.replace(/-ajuda$/, '')}`, hints: r.evidencia.tipo === 'assistida' ? 1 : 0,
        // independente só na 1ª tentativa sem ajuda; errar antes de acertar conta como prática assistida
        meta: { rpg: def.id, tipo: r.evidencia.tipo === 'independente' && (extra?.tentativas ?? 1) === 1 ? 'independente' : 'assistida', tentativas: extra?.tentativas ?? 1, unidades: (extra?.unidades || []).join(',') },
      }, r.evidencia.lingua)
      if (e) setEvs(m => ({ ...m, [e.lang]: [...(m[e.lang] || []), e] }))
    }
    const ganho = Object.entries(r.inv.items).map(([id, n]) => [id, n - count(inv, id)] as const).filter(([, d]) => d > 0)
    setMsg(ganho.length ? 'Você recebeu: ' + ganho.map(([id, d]) => `${d > 1 ? d + '× ' : ''}${PILOT_CATALOG.get(id)?.glosa}`).join(', ') : null)
    setHint(null); setOpen(null)
    commit(r.inv, r.run)
    if (r.run.terminada && story.vinculo && bonds) {
      commitBonds(concluir(bonds, story.vinculo.bond, story.vinculo.capitulo))
      setGreet(g => ({ ...g, [story.vinculo!.bond.id]: 'depois-capitulo' }))
    }
  }

  const why = (b: string | null) => b && b.replace(/^falta (\S+)$/, (_, id) => id === 'euro' ? 'dinheiro insuficiente' : `falta ${PILOT_CATALOG.get(id)?.glosa || id}`)
  const nomeSkill = (id: string) => SKILLS.find(x => x.id === id)?.nome || id
  const opts = options(def, run, inv, ctx).map(o => ({ ...o, bloqueio: why(o.bloqueio && o.bloqueio
    .replace(/^precisa de (\S+) (\d)$/, (_, id, n) => `precisa de ${nomeSkill(id)} ${n} (sobe fazendo ações desse tipo)`)
    .replace(/^falta descobrir: (\S+)$/, (_, f) => FATOS[f] ? (f.startsWith('q-') ? FATOS[f] : `antes: ${FATOS[f]}`) : `falta descobrir: ${f}`)
    .replace(/^só durante: (\S+)$/, (_, id) => `só durante o ${eventById(id)?.nome || id}`)
    .replace(/^(\S+) não está aqui agora$/, (_, id) => `${PILOT_NPCS[id]?.nome || id} não está aqui agora`)) }))
    // rota de skill ainda fechada fica visível (mostra o que a skill abriria); já feito some
    .filter(o => !o.bloqueio?.startsWith('já feito'))
  // a passagem "-ajuda" não vira botão próprio: ela é o caminho do desafio quando você pede ajuda
  const visible = opts.filter(o => !(o.edge.assistida && opts.some(x => x.edge.id === o.edge.id.replace(/-ajuda$/, ''))))
  const col = story.colecao && progress(inv, story.colecao)
  const euros = count(inv, 'euro')

  return (
    <GameWindow title={def.titulo} icon="scroll" wide onClose={onClose}
      sub={run.terminada ? 'Concluída' : `${REGION[node.regiao] || node.regiao} · ${node.lugar}`}
      actions={<span className="text-[13px] tabular-nums" title="Carteira">€ {euros}</span>}>
      <div className="seg mb-3" style={{ overflowX: 'auto', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        <button aria-pressed={tab === 'diario'} onClick={() => setTab('diario')}>Diário</button>
        <button aria-pressed={tab === 'pessoas'} onClick={() => setTab('pessoas')}>Pessoas{bonds && convites(BONDS, bonds).length ? ' ·' : ''}</button>
        <button aria-pressed={tab === 'bolsa'} onClick={() => setTab('bolsa')}>Bolsa</button>
        <button aria-pressed={tab === 'casa'} onClick={() => setTab('casa')}>Casa</button>
        <button aria-pressed={tab === 'caderno'} onClick={() => setTab('caderno')}>Aprendi</button>
      </div>

      {tab === 'bolsa' ? <Bag inv={inv} /> : tab === 'caderno' ? <Notebook statesOf={statesOf} /> : tab === 'casa' ? <Home inv={inv} prov={prov} skills={skills} /> : tab === 'pessoas' ? (
        <Neighbors w={bonds} greet={greet} current={storyId}
          onPlay={id => { setStoryId(id); setTab('diario'); setMsg(null); setHint(null); setOpen(null) }}
          onChange={commitBonds} />
      ) : open ? (
        <Challenge edge={open} line={lineFor(open.id)!} states={statesOf(lineFor(open.id)!.lingua)} hasHelp={opts.some(o => o.edge.id === open.id + '-ajuda' && !o.bloqueio)} helpLevel={run.ajuda[run.no] || 0}
          onDone={(assisted, tentativas, unidades) => go(assisted && opts.some(o => o.edge.id === open.id + '-ajuda') ? open.id + '-ajuda' : open.id, { tentativas, unidades })}
          onBack={() => setOpen(null)} />
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            {HISTORIAS.map(h => <button key={h.id} className="btn sm" aria-pressed={storyId === h.id} onClick={() => { setStoryId(h.id); setMsg(null); setHint(null) }}>{h.nome}</button>)}
            {story.vinculo && <span className="text-[13px] text-muted self-center">Capítulo: {def.titulo}</span>}
          </div>
          {WORLD_EVENTS.filter(e => e.regiao === node.regiao).map(e => eventos.includes(e.id)
            ? <p key={e.id} className="text-[13px] rounded-lg px-3 py-2 border"><b>{e.de}</b> na cidade{reprises.includes(e.id) ? ' (reprise)' : ''}: {e.muda.join(', ')}.</p>
            : <button key={e.id} className="btn sm ghost justify-self-start" onClick={() => setReprises(r => [...r, e.id])}>Visitar o {e.nome} em reprise</button>)}
          {run.terminada ? (
            <div className="card p-4">
              <p className="display text-[20px] mb-1">{story.vinculo ? 'Capítulo concluído' : 'Missão concluída'}</p>
              <p className="text-muted">{node.objetivo}</p>
              <p className="mt-2 text-[13.5px]">{story.fim}</p>
            </div>
          ) : (
            <>
              <p className="text-[16px]"><b>Objetivo:</b> {node.objetivo}</p>
              {msg && <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}>{msg}</p>}
              {hint && <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Ajuda {hint.nivel}/5:</b> {hint.texto}</p>}
              <div className="grid gap-2">
                {visible.map(({ edge, bloqueio }) => (
                  <button key={edge.id} className="btn text-left justify-start" disabled={!!bloqueio} title={bloqueio || undefined}
                    onClick={() => { setMsg(null); if (lineFor(edge.id) && edge.desafio) setOpen(edge); else go(edge.id) }}>
                    <Icon n={edge.viagem ? 'map' : edge.desafio?.modalidade === 'ouvir' ? 'ear' : edge.desafio?.modalidade === 'falar' ? 'chat' : edge.desafio ? 'book' : edge.dar || edge.montar ? 'bag' : 'door'} size={18} />
                    <span>{edge.texto}{edge.npc && PILOT_NPCS[edge.npc] ? <span className="block text-[12.5px] text-muted">{PILOT_NPCS[edge.npc].nome}</span> : null}
                      {bloqueio && <span className="block text-[12.5px] text-muted">{bloqueio}</span>}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button className="btn sm" onClick={() => { const h = nextHelp(def, run); setHint({ nivel: h.nivel, texto: h.texto }); commit(inv, h.run) }}>Pedir ajuda</button>
                {run.checkpoint !== run.no && <button className="btn sm ghost" onClick={() => { setHint(null); commit(inv, restaurar(run)) }}>Voltar ao último ponto seguro</button>}
              </div>
              <button className="text-[12.5px] text-muted underline justify-self-start" onClick={() => { setHint(null); commit(inv, abandonar(def, run)) }}>Recomeçar esta história do início (itens e descobertas ficam)</button>
            </>
          )}
          {col && story.colecao && <p className="text-[12.5px] text-muted">Mapa: {col.tem.length}/{story.colecao.pecas.length} peças{col.faltam[0] && !run.terminada ? ` · próxima pista: ${col.faltam[0].pista}` : ''}</p>}
        </div>
      )}
    </GameWindow>
  )
}

function Challenge({ edge, line, states, hasHelp, helpLevel, onDone, onBack }: { edge: Edge; line: PilotLine; states: Map<string, UnitState>; hasHelp: boolean; helpLevel: number; onDone: (assisted: boolean, tentativas: number, unidades: string[]) => void; onBack: () => void }) {
  const lvl = levelFor(line, app.global.langs[line.lingua]?.level, states)
  const v = line.nivel[lvl]
  const order = useMemo(() => shuffled(edge.id, v.opcoes.length), [edge.id, v.opcoes.length])
  const [helped, setHelped] = useState(helpLevel >= 4)
  const [showText, setShowText] = useState(line.modalidade !== 'ouvir')
  const [wrong, setWrong] = useState<number[]>([])
  const [right, setRight] = useState(false)
  const [tapped, setTapped] = useState(false)
  const who = line.npc ? PILOT_NPCS[line.npc] : null
  const play = () => speak([{ text: v.fala, voice: line.npc ? `npc:${line.npc}` : undefined, language: line.lingua }], line.lingua).catch(() => {})
  useEffect(() => { if (line.modalidade !== 'ler') play() }, [edge.id])
  // em escuta, ver o texto já é ajuda: a evidência sai como assistida
  // abrir o painel de uma palavra (tradução, IA) também é ajuda
  const assisted = helped || tapped || (line.modalidade === 'ouvir' && showText)
  // tocar na palavra abre o painel do Ler (tradução, IA, raio-X) só quando a fala é da língua atual,
  // para não gravar palavra francesa no léxico alemão
  const tappable = line.lingua === app.global.current
  const glossFor = useMemo(() => glossForLine(line.lingua, v.fala, v.ensina), [line.lingua, v.fala])
  const last = wrong[wrong.length - 1]
  const units = v.ensina.map(unitById).filter(Boolean)

  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-muted">{who ? `${who.nome}, ${who.papel}` : line.modalidade === 'ler' ? 'Texto' : 'Você fala'} · {line.lingua === 'de' ? 'alemão' : 'francês'} · {line.modalidade} · {lvl}</p>
      <div className="card p-3">
        {showText ? (tappable ? <div onClickCapture={e => { if ((e.target as HTMLElement).classList?.contains('w')) setTapped(true) }} onKeyDownCapture={e => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).classList?.contains('w')) setTapped(true) }}><TapText text={v.fala} glossFor={glossFor as any} className="text-[17px] leading-snug" /></div> : <p lang={line.lingua} className="text-[17px] leading-snug">{v.fala}</p>)
          : <p className="text-muted">Escute com atenção.</p>}
        {helped && <p className="text-[13.5px] text-muted mt-1">{v.glosa}</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          {line.modalidade !== 'ler' && <button className="btn sm" onClick={play}><Icon n="sound" size={16} /> Ouvir de novo</button>}
          {!showText && <button className="btn sm ghost" onClick={() => setShowText(true)}>Ver o texto</button>}
          {!helped && hasHelp && <button className="btn sm ghost" onClick={() => { setHelped(true); setShowText(true) }}>Mostrar tradução</button>}
        </div>
        {showText && tappable && <p className="text-[12px] text-muted mt-1.5">Toque numa palavra para ver a tradução e pedir a explicação (conta como ajuda).</p>}
      </div>
      <p className="text-[15px]"><b>{v.pergunta}</b></p>
      <div className="grid gap-2">
        {order.map(i => (
          <button key={i} lang={line.modalidade === 'falar' ? line.lingua : undefined} className={'btn text-left justify-start' + (right && i === v.certa ? ' y' : '')} disabled={(right && i !== v.certa) || wrong.includes(i)} aria-pressed={right && i === v.certa}
            onClick={() => { if (right) return; if (i === v.certa) setRight(true); else setWrong([...wrong, i]) }}>
            <span>{v.opcoes[i]}{helped && v.opcoesGlosa && <span className="block text-[12.5px] text-muted">{v.opcoesGlosa[i]}</span>}</span>
          </button>
        ))}
      </div>
      {!right && last !== undefined && <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Não foi isso.</b> {v.porque[last]} Tente de novo{hasHelp && !helped ? ' ou peça a tradução' : ''}: errar aqui não tira nada.</p>}
      {right && (
        <div className="grid gap-2">
          <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}><b>Certo.</b> {v.porque[v.certa]}</p>
          {units.length > 0 && <div className="text-[13.5px] grid gap-1">
            <b>Você praticou</b>
            {units.map(u => <p key={u!.id}>Eu consigo {u!.consigo}: {u!.chunks.slice(0, 3).map(c => `${c.t} (${c.pt})`).join(', ')}.{u!.gramatica ? <span className="block text-muted">{u!.gramatica}</span> : null}</p>)}
          </div>}
          <button className="btn justify-self-start" onClick={() => onDone(assisted, wrong.length + 1, v.ensina)}>Continuar</button>
        </div>
      )}
      {!right && <button className="btn sm ghost justify-self-start" onClick={onBack}>Voltar</button>}
    </div>
  )
}

function Notebook({ statesOf }: { statesOf: (l: string) => Map<string, UnitState> }) {
  return (
    <div className="grid gap-4">
      {(['de', 'fr'] as const).map(l => {
        const st = statesOf(l)
        const us = UNITS.filter(u => u.lingua === l)
        const done = us.filter(u => st.get(u.id) === 'dominada').length
        return (
          <section key={l}>
            <h3 className="display text-[17px] mb-1">{l === 'de' ? 'Alemão' : 'Francês'} · {done}/{us.length} dominadas</h3>
            <p className="text-[12.5px] text-muted mb-2">Dominar = resolver sem ajuda em dois dias diferentes. Quando você domina o básico de uma conversa, o mesmo morador passa a falar com você de um jeito mais natural.</p>
            <ul className="grid gap-1.5">
              {us.map(u => {
                const s = st.get(u.id) || 'nova'
                return <li key={u.id} className="flex gap-2 items-baseline"><Icon n={s === 'dominada' ? 'star' : s === 'nova' ? 'lock' : 'check'} size={15} />
                  <span><b className="text-[12px] text-muted mr-1">{u.faixa}</b>Eu consigo {u.consigo} <span className="text-muted text-[12.5px]">· {STATE_NAME[s]}</span></span></li>
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function Bag({ inv }: { inv: Inventory }) {
  const items = Object.entries(inv.items)
  const col = progress(inv, MAP_COLLECTION)
  return (
    <div className="grid gap-4">
      <section>
        <h3 className="display text-[17px] mb-2">Bolsa</h3>
        {items.length === 0 ? <p className="text-muted">Vazia. Explore e converse para encontrar coisas.</p> : (
          <ul className="grid gap-1.5">
            {items.map(([id, n]) => {
              const d = PILOT_CATALOG.get(id)
              return <li key={id} className="flex gap-2 items-baseline"><b>{id === 'euro' ? `€ ${n}` : n > 1 ? `${n}×` : '·'}</b><span>{d?.nome}</span><span className="text-muted text-[13px]">{d?.glosa}{d?.protegido ? ' · item de missão' : ''}</span></li>
            })}
          </ul>
        )}
      </section>
      <section>
        <h3 className="display text-[17px] mb-2">Coleção: {MAP_COLLECTION.nome}</h3>
        <ul className="grid gap-1.5">
          {MAP_COLLECTION.pecas.map(p => {
            const tem = col.tem.includes(p.item)
            return <li key={p.item} className="flex gap-2 items-baseline"><Icon n={tem ? 'check' : 'lock'} size={16} /><span>{tem ? PILOT_CATALOG.get(p.item)?.glosa : `Falta · ${p.pista}`}</span></li>
          })}
        </ul>
        {col.completa && <p className="mt-2 text-[13.5px]">Coleção completa: o mapa inteiro está na sua casa.</p>}
      </section>
    </div>
  )
}

// Vizinhos (RPG-23): quem você conhece, o que lembram de você e os capítulos que eles propõem.
// Recusar não custa nada e não volta como cobrança; o que foi recusado dá para pedir depois.
const b0lingua = (npc: string) => WORLD_NPCS[npc]?.lingua || 'de'

function Neighbors({ w, greet, current, onPlay, onChange }: { w: BondWorld | null; greet: Record<string, Greeting>; current: string; onPlay: (questId: string) => void; onChange: (w: BondWorld) => void }) {
  if (!w) return <p className="text-muted">Batendo na porta…</p>
  // quem lembra de alguma aventura com você: a fala sai do fato mais recente que tem fala
  const lembram = Object.entries(MEMORIA_FALAS).map(([npc, falas]) => {
    const m = [...(w.bonds[npc]?.memoria || [])].reverse().find(x => falas[x.fato])
    return m ? { npc, fala: falas[m.fato] } : null
  }).filter(Boolean) as { npc: string; fala: { de: string; pt: string } }[]
  return (
    <div className="grid gap-4">
      {lembram.length > 0 && <section className="grid gap-2">
        <h3 className="display text-[17px]">Quem lembra de você</h3>
        {lembram.map(({ npc, fala }) => <div key={npc} className="card p-3">
          <p className="text-[12.5px] text-muted mb-1">{WORLD_NPCS[npc]?.nome}, {WORLD_NPCS[npc]?.papel}</p>
          {b0lingua(npc) === app.global.current ? <TapText text={fala.de} glossFor={glossForLine('de', fala.de) as any} className="text-[16px] leading-snug" /> : <p lang="de" className="text-[16px] leading-snug">{fala.de}</p>}
          <p className="text-[13px] text-muted mt-1">{fala.pt}</p>
          <button className="btn sm mt-2" onClick={() => speak([{ text: fala.de, voice: `npc:${npc}`, language: 'de' }], 'de').catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
        </div>)}
      </section>}
      {BONDS.map(b => {
        const st = w.bonds[b.id]
        const g = LUNA_GREETINGS[greet[b.id] || 'rotina']
        const convite = convites([b], w)[0]?.capitulo
        const pedir = disponiveis(b, w).filter(c => c.id !== convite?.id)
        const andamento = b.capitulos.filter(c => st?.capitulos[c.id] === 'aceito')
        const feitos = b.capitulos.filter(c => st?.capitulos[c.id] === 'feito')
        const podeCompanhia = b.capitulos.some(c => c.companheiro && st?.capitulos[c.id] === 'feito')
        const who = WORLD_NPCS[b.npc]
        const tappable = b.lingua === app.global.current
        return (
          <section key={b.id} className="grid gap-2">
            <h3 className="display text-[17px]">{b.nome}</h3>
            <div className="card p-3">
              <p className="text-[12.5px] text-muted mb-1">{who?.nome}, {who?.papel}</p>
              {tappable ? <TapText text={g.de} glossFor={glossForLine(b.lingua, g.de) as any} className="text-[16px] leading-snug" /> : <p lang={b.lingua} className="text-[16px] leading-snug">{g.de}</p>}
              <p className="text-[13px] text-muted mt-1">{g.pt}</p>
              <button className="btn sm mt-2" onClick={() => speak([{ text: g.de, voice: `npc:${b.npc}`, language: b.lingua }], b.lingua).catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
            </div>
            {convite && (
              <div className="card p-3 grid gap-2">
                <p className="text-[14.5px]"><b>{convite.titulo}.</b> {convite.convite}</p>
                <div className="flex flex-wrap gap-2">
                  <button className="btn" onClick={() => { onChange(responder(w, b.id, convite.id, 'aceitar')); onPlay(convite.quest) }}>Aceitar</button>
                  <button className="btn ghost" onClick={() => onChange(responder(w, b.id, convite.id, 'recusar'))}>Agora não</button>
                </div>
              </div>
            )}
            {andamento.map(c => <button key={c.id} className="btn justify-start" disabled={current === c.quest} onClick={() => onPlay(c.quest)}><Icon n="scroll" size={18} /> Continuar: {c.titulo}</button>)}
            {pedir.map(c => <button key={c.id} className="btn ghost justify-start" onClick={() => { onChange(responder(w, b.id, c.id, 'aceitar')); onPlay(c.quest) }}><Icon n="chat" size={18} /> Propor a {who?.nome}: {c.titulo}</button>)}
            {feitos.length > 0 && <ul className="grid gap-1 text-[13.5px]">{feitos.map(c => <li key={c.id} className="flex gap-2 items-baseline"><Icon n="check" size={15} />{c.titulo}</li>)}</ul>}
            {podeCompanhia && (
              <label className="flex gap-2 items-center text-[14px]">
                <input type="checkbox" checked={!!st?.companheiro} onChange={e => onChange(acompanhar(w, b, e.target.checked))} />
                A Luna passeia com você pelo mundo
              </label>
            )}
            <p className="text-[12.5px] text-muted">Sem pressa: os capítulos esperam você. Ninguém fica doente, triste ou bravo se você passar um tempo fora, e recusar um convite não custa nada.</p>
          </section>
        )
      })}
    </div>
  )
}

// Casa (direção §11): a estante conta a história das aventuras, com a procedência de cada objeto; e as
// skills mostram o que cada uma já abre e quanto falta.
function Home({ inv, prov, skills }: { inv: Inventory; prov: Provenance; skills: SkillLog }) {
  const guardados = Object.keys(inv.items).filter(id => ['objeto', 'lembranca'].includes(WORLD_CATALOG.get(id)?.kind || '') && prov[id])
  const fmt = (d: string) => d.split('-').reverse().join('/')
  return (
    <div className="grid gap-4">
      <section>
        <h3 className="display text-[17px] mb-2">Estante</h3>
        {guardados.length === 0 ? <p className="text-muted">Vazia por enquanto. Objetos e lembranças das suas aventuras aparecem aqui, com a história de cada um.</p> : (
          <ul className="grid gap-2">
            {guardados.map(id => {
              const d = WORLD_CATALOG.get(id)!
              const o = prov[id]
              return <li key={id} className="card p-3">
                <p className="text-[15px]"><b lang="de">{d.nome}</b> <span className="text-muted text-[13px]">· {d.raridade}</span></p>
                <p className="text-[13.5px]">{d.glosa}</p>
                <p className="text-[12.5px] text-muted mt-1">{fmt(o.quando)} · {o.lugar} · {o.titulo}{o.evento ? ` · ${eventById(o.evento)?.de || o.evento}` : ''}{o.com ? ` · com ${WORLD_NPCS[o.com]?.nome || o.com}` : ''}</p>
              </li>
            })}
          </ul>
        )}
      </section>
      <section>
        <h3 className="display text-[17px] mb-1">Habilidades</h3>
        <p className="text-[12.5px] text-muted mb-2">Sobem fazendo coisas diferentes no mundo, não estudando nem pagando. Cada nível abre rotas a mais; nenhuma história exige skill.</p>
        <ul className="grid gap-2">
          {SKILLS.map(sk => {
            const n = nivel(skills, sk.id), feito = skills[sk.id]?.length || 0, prox = proximo(skills, sk.id)
            return <li key={sk.id}><p className="text-[14.5px]"><b>{sk.nome} {n}</b> <span className="text-muted text-[12.5px]">· {prox ? `${feito}/${prox} ações para o nível ${n + 1}` : `nível máximo (${NIVEIS.length})`}</span></p>
              <p className="text-[13px] text-muted">Serve: {sk.quando.replace(/[.?]$/, m => m === '?' ? '?' : '')}{sk.quando.endsWith('?') ? '' : '.'} Abre: {sk.muda}.</p></li>
          })}
        </ul>
      </section>
    </div>
  )
}
