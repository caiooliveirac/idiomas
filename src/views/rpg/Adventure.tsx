// Janela "Aventura" (RPG-08/16/17/22/23/24, D-91): joga a missão-piloto e os capítulos dos vínculos
// (a vizinha Frau Keller e a cachorra Luna) dentro do modo Jogar.
// Diário com o objetivo, ações do lugar (com o motivo quando uma não dá), desafio com fala real na língua do
// lugar, ajuda escalonada, inventário, carteira e coleção com pistas. As regras moram em src/lib/rpg/;
// esta tela só desenha e salva. A evidência vai para o log W01 como roleplay_turn 'done' (zero XP, D-91).
import { useEffect, useMemo, useState } from 'react'
import { GameWindow } from '../world3d/hud/Hud'
import { Icon } from '../world3d/hud/icons'
import { app } from '../../state'
import { speak } from '../../lib/claude'
import { logEvent, readEvents, type LearningEvent } from '../../lib/events'
import { TapText } from '../WordSheet'
import { glossForLine, unitById, unitStates, type UnitState } from '../../lib/rpg/curriculum'
import { count, type Inventory } from '../../lib/rpg/items'
import { progress } from '../../lib/rpg/collections'
import { abandonar, ajuda as nextHelp, nodeOf, options, restaurar, step, type Edge, type ChallengeAttempt, type Ctx, type QuestDef, type Run } from '../../lib/rpg/quest'
import { levelFor, levelForCefr, shuffled, type PilotLine } from '../../lib/rpg/pilotLines'
import { updateBonds, loadBonds, type AdventureSnapshot } from '../../lib/rpg/save'
import { SKILLS, efetivos, nivel, praticar } from '../../lib/rpg/skills'
import { bonusClasse } from '../../lib/rpg/classes'
import { eventName, worldNow, WORLD_EVENTS } from '../../lib/rpg/calendar'
import { useAdventure } from './useAdventure'
import { BONDS, FATOS_MUNDO as FATOS, HISTORIAS, PILOT_ID, VISITANTES_MUNDO as VISITANTES, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../../lib/rpg/stories'
import { convidar, convites, encontrar, saudacao, tick, type BondWorld, type Greeting } from '../../lib/rpg/bonds'
import { Notebook } from './tabs/Notebook'
import { Bag } from './tabs/Bag'
import { Neighbors } from './tabs/Neighbors'
import { Home } from './tabs/Home'
import { City } from './tabs/City'
import { BancadaTab } from './tabs/Bancada'
import { Threads } from './Threads'

const PILOT_CATALOG = WORLD_CATALOG
const PILOT_NPCS = WORLD_NPCS
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
// avisa o mundo 3D (thread do mundo/HUD) que um companheiro passou a seguir ou deixou de seguir o jogador
const announceCompanions = (w: BondWorld) => window.dispatchEvent(new CustomEvent('idiomas:rpg-companheiros', { detail: BONDS.filter(b => w.bonds[b.id]?.companheiro).map(b => b.id) }))

const REGION: Record<string, string> = { 'de-altstadt': 'Freiburg', 'fr-saint-claire': 'Saint-Claire (França)' }

const levelOf = (lingua: string) => levelForCefr(app.global.langs[lingua]?.level)

// Visitante só está na cidade com o evento dele; skills dão rotas a mais.
export function adventureContext(st: Pick<AdventureSnapshot, 'skills' | 'inv' | 'classe'>, eventos: string[]): Ctx {
  return { eventos, skills: efetivos(st.skills, st.inv.items, bonusClasse(st.classe, st.skills)), ausentes: Object.entries(VISITANTES).filter(([, ev]) => !eventos.includes(ev)).map(([npc]) => npc) }
}

type Selection = { tentativas: number; unidades: string[]; leu: boolean; assistida: boolean }
type CommitAction = (inv: Inventory, run: Run, edgeId?: string) => Promise<boolean>

// O mesmo desafio (com ou sem ajuda) só registra a primeira observação confirmada.
// O ID da passagem, não o da recompensa, distingue desafios diferentes que dão o mesmo item.
export async function confirmAdventureAction(def: QuestDef, { run, inv }: Pick<AdventureSnapshot, 'run' | 'inv'>, edgeId: string, ctx: Ctx, commit: CommitAction, extra?: Selection) {
  const r = step(def, PILOT_CATALOG, run, inv, edgeId, ctx)
  if (r.ok === false) return r
  const canonical = (id: string) => id.replace(/-ajuda$/, '')
  const challenge = canonical(edgeId)
  const already = run.evidencias.some(e => canonical(e.edge) === challenge)
  if (r.evidencia) {
    // Seleção nunca é produção; uma escuta com transcrição é leitura assistida.
    const listening = r.evidencia.modalidade === 'ouvir'
    if (extra?.assistida || (extra?.tentativas ?? 1) > 1 || (listening && extra?.leu)) r.evidencia.tipo = 'assistida'
    r.evidencia.modalidade = listening && !extra?.leu ? 'ouvir' : 'ler'
    if (already) r.run.evidencias = run.evidencias
  }
  if (r.run.attempts) {
    r.run.attempts = { ...r.run.attempts }
    delete r.run.attempts[challenge]
  }
  if (!await commit(r.inv, r.run, edgeId)) return null
  const e = r.evidencia && !already ? logEvent({
    id: `rpg:quest:${def.id}@${def.version}:${challenge}`,
    kind: 'roleplay_turn', result: 'done', modality: r.evidencia.modalidade === 'ouvir' ? 'listen' : 'read', src: 'rpg',
    item: `${def.id}/${challenge}`, hints: r.evidencia.tipo === 'assistida' ? 1 : 0,
    meta: { rpg: def.id, formato: 'selecao', tipo: r.evidencia.tipo, categoria: r.evidencia.tipo === 'assistida' ? 'ajuda' : 'reconhecimento',
      tentativas: extra?.tentativas ?? 1, unidades: (extra?.unidades || []).join(',') },
  }, r.evidencia.lingua) : null
  return { ...r, event: e }
}

type Tab = 'diario' | 'cidade' | 'pessoas' | 'bolsa' | 'casa' | 'caderno' | 'oficio'
// o HUD pede uma aba ao abrir a Aventura (window 'idiomas:rpg-abrir', detail {aba}); a janela pode montar depois
let pedida: Tab | null = null
if (typeof window !== 'undefined') window.addEventListener('idiomas:rpg-abrir', e => { const a = (e as CustomEvent).detail?.aba; if (a === 'vizinhos') pedida = 'pessoas'; else if (['diario', 'cidade', 'pessoas', 'bolsa', 'casa', 'caderno', 'oficio'].includes(a)) pedida = a })
export function Adventure({ initialStoryId = PILOT_ID, onClose }: { lang: string; initialStoryId?: string; onClose: () => void }) {
  const [storyId, setStoryId] = useState(initialStoryId)
  const story = useMemo(() => storyOf(storyId, levelOf('de')) || storyOf(PILOT_ID, levelOf('de'))!, [storyId])
  const def = story.def
  const lineFor = story.lineFor
  const { snapshot: st, commit, commitBancada, busy, error, reload } = useAdventure(def)
  const [bondError, setBondError] = useState('')
  const [greet, setGreet] = useState<Record<string, Greeting>>({})
  const [tab, setTab] = useState<Tab>(() => { const t = pedida || 'diario'; pedida = null; return t })
  const [reprises, setReprises] = useState<string[]>([])
  // eventos do dia, hora do dia e o que está aberto agora (calendar.worldNow): rotas a mais, nunca a única
  // o relógio anda com a janela aberta: a feira fecha, a noite chega, e as rotas mudam junto
  const [minuto, setMinuto] = useState(() => Math.floor(Date.now() / 60000))
  useEffect(() => { const t = setInterval(() => setMinuto(Math.floor(Date.now() / 60000)), 30_000); return () => clearInterval(t) }, [])
  const eventos = useMemo(() => worldNow(new Date(minuto * 60000), reprises), [reprises, minuto])
  // A revisão confirmada da bolsa/ofício também muda as rotas, mesmo sem prática nova.
  const ctx = useMemo(() => st ? adventureContext(st, eventos) : {}, [eventos, st])
  const [hint, setHint] = useState<{ nivel: number; texto: string } | null>(null)
  const [open, setOpen] = useState<Edge | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  // domínio por unidade, por língua: o log lido ao abrir mais o que se faz nesta sessão, pela mesma regra
  // de unitStates (dois dias diferentes sem ajuda), para o crescimento A0→B1 valer já durante o jogo
  const [evs, setEvs] = useState<Record<string, LearningEvent[]>>({})
  useEffect(() => {
    let active = true
    updateBonds(current => {
      const d = today()
      let w = tick(current, d)
      if (active) setGreet(Object.fromEntries(BONDS.map(b => [b.id, saudacao(w, b.id, d).tipo])))
      for (const invitation of convites(BONDS, w)) w = convidar(w, invitation.bond.id, invitation.capitulo.id)
      for (const b of BONDS) w = encontrar(w, b.id, d)
      return w
    }, true).then(w => { if (active) { announceCompanions(w); reload() } })
      .catch(() => { if (active) setBondError('Não foi possível carregar os vínculos. Reabra o diário para tentar de novo.') })
    return () => { active = false }
  }, [])
  const commitBonds = async (change: (w: BondWorld) => BondWorld) => {
    try {
      const w = await updateBonds(change)
      announceCompanions(w); setBondError(''); reload()
      return true
    } catch {
      setBondError('Não foi possível salvar essa mudança no vínculo. Tente de novo.')
      return false
    }
  }
  useEffect(() => {
    for (const l of ['de', 'fr']) readEvents(l, 'roleplay_turn').then(ev => setEvs(m => ({ ...m, [l]: [...ev, ...(m[l] || [])] }))).catch(() => {})
  }, [])
  const states = useMemo(() => Object.fromEntries(Object.entries(evs).map(([l, ev]) => [l, unitStates(ev)])), [evs])
  const statesOf = (l: string) => states[l] || new Map<string, UnitState>()

  // ao trocar de história, o progresso dela chega um instante depois: até lá, nada de usar o run da anterior
  if (!st || st.run.quest !== def.id) return <GameWindow title="Aventura" icon="scroll" onClose={onClose}>{error ? <p role="alert">{error} <button className="btn sm" onClick={reload}>Tentar de novo</button></p> : <p>Abrindo o diário…</p>}</GameWindow>
  const { inv, run, bonds, provenance: prov } = st
  const node = nodeOf(def, run.no)

  const go = async (edgeId: string, extra?: Selection) => {
    const r = await confirmAdventureAction(def, st, edgeId, ctx, commit, extra)
    if (!r) { setOpen(null); return }
    if (r.ok === false) { setMsg(r.motivo); return }
    const e = r.event
    if (e) setEvs(m => ({ ...m, [e.lang]: [...(m[e.lang] || []), e] }))
    const ganho = Object.entries(r.inv.items).map(([id, n]) => [id, n - count(inv, id)] as const).filter(([, d]) => d > 0)
    setMsg(ganho.length ? 'Você recebeu: ' + ganho.map(([id, d]) => `${d > 1 ? d + '× ' : ''}${PILOT_CATALOG.get(id)?.glosa}`).join(', ') : null)
    setHint(null); setOpen(null)
    const edge = node.saidas.find(e => e.id === edgeId)!
    const trained = praticar(st.skills, def.id, edge)
    const gained = SKILLS.filter(sk => nivel(trained, sk.id) > nivel(st.skills, sk.id))
    if (gained.length) setMsg(m => [m, ...gained.map(sk => sk.nome + ' subiu para ' + nivel(trained, sk.id) + '.')].filter(Boolean).join(' · '))
    if (r.run.terminada && story.vinculo) {
      setGreet(g => ({ ...g, [story.vinculo!.bond.id]: 'depois-capitulo' }))
      const updated = await loadBonds()
      announceCompanions(updated)
    }
  }

  const why = (b: string | null) => b && b.replace(/^falta (\S+)$/, (_, id) => id === 'euro' ? 'dinheiro insuficiente' : `falta ${PILOT_CATALOG.get(id)?.glosa || id}`)
  const nomeSkill = (id: string) => SKILLS.find(x => x.id === id)?.nome || id
  const opts = options(def, run, inv, ctx).map(o => ({ ...o, bloqueio: why(o.bloqueio && o.bloqueio
    .replace(/^precisa de (\S+) (\d)$/, (_, id, n) => `precisa de ${nomeSkill(id)} ${n} (sobe fazendo ações desse tipo)`)
    .replace(/^falta descobrir: (\S+)$/, (_, f) => FATOS[f] ? (f.startsWith('q-') ? FATOS[f] : `antes: ${FATOS[f]}`) : `falta descobrir: ${f}`)
    .replace(/^só durante: (\S+)$/, (_, id) => `só ${/^(manha|tarde|noite|aberto:.*)$/.test(id) ? '' : 'durante: '}${eventName(id)}`)
    .replace(/^(\S+) não está aqui agora$/, (_, id) => `${PILOT_NPCS[id]?.nome || id} não está aqui agora`)) }))
    // rota de skill ainda fechada fica visível (mostra o que a skill abriria); já feito some
    .filter(o => !o.bloqueio?.startsWith('já feito'))
  // a passagem "-ajuda" não vira botão próprio: ela é o caminho do desafio quando você pede ajuda
  const visible = opts.filter(o => !(o.edge.assistida && opts.some(x => x.edge.id === o.edge.id.replace(/-ajuda$/, ''))))
  const col = story.colecao && progress(inv, story.colecao)
  const euros = count(inv, 'euro')

  const playStory = (id: string) => {
    setStoryId(id); setTab('diario'); setMsg(null); setHint(null); setOpen(null)
  }

  return (
    <GameWindow title={def.titulo} icon="scroll" wide onClose={onClose}
      sub={run.terminada ? 'Concluída' : `${REGION[node.regiao] || node.regiao} · ${node.lugar}`}
      actions={<span className="text-[13px] tabular-nums whitespace-nowrap shrink-0" title="Carteira">€ {euros}</span>}>
      {error && <p role="alert">{error}</p>}
      {bondError && <p role="alert">{bondError}</p>}
      <fieldset disabled={busy} className="min-w-0">
      <div className="seg mb-3" style={{ overflowX: 'auto', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        <button aria-pressed={tab === 'diario'} onClick={() => setTab('diario')}>Diário</button>
        <button aria-pressed={tab === 'cidade'} onClick={() => setTab('cidade')}>Cidade</button>
        <button aria-pressed={tab === 'pessoas'} onClick={() => setTab('pessoas')}>Pessoas{bonds && convites(BONDS, bonds).length ? ' ·' : ''}</button>
        <button aria-pressed={tab === 'bolsa'} onClick={() => setTab('bolsa')}>Bolsa</button>
        <button aria-pressed={tab === 'casa'} onClick={() => setTab('casa')}>Casa</button>
        <button aria-pressed={tab === 'oficio'} onClick={() => setTab('oficio')}>Ofício</button>
        <button aria-pressed={tab === 'caderno'} onClick={() => setTab('caderno')}>Aprendi</button>
      </div>

      {tab === 'cidade' ? <City onPlay={playStory} /> : tab === 'oficio' ? <BancadaTab inv={inv} skills={st.skills} prov={prov} bancada={st.bancada} classe={st.classe} busy={busy} onChange={commitBancada} /> : tab === 'bolsa' ? <Bag inv={inv} provenance={st.provenance} /> : tab === 'caderno' ? <Notebook statesOf={statesOf} /> : tab === 'casa' ? <Home inv={inv} prov={prov} skills={st.skills} /> : tab === 'pessoas' ? (
        <Neighbors w={bonds} greet={greet} current={storyId}
          onPlay={playStory}
          onChange={commitBonds} />
      ) : open && node.saidas.some(e => e.id === open.id) ? (
        <Challenge key={open.id} edge={open} attempt={run.attempts?.[open.id]}
          remember={attempt => commit(inv, { ...run, attempts: { ...run.attempts, [open.id]: attempt } })} line={lineFor(open.id)!} states={statesOf(lineFor(open.id)!.lingua)} hasHelp={opts.some(o => o.edge.id === open.id + '-ajuda' && !o.bloqueio)} helpLevel={run.ajuda[run.no] || 0}
          onDone={(assisted, tentativas, unidades, leu) => go(assisted && opts.some(o => o.edge.id === open.id + '-ajuda') ? open.id + '-ajuda' : open.id, { tentativas, unidades, leu, assistida: assisted })}
          onBack={() => setOpen(null)} />
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            {HISTORIAS.map(h => <button key={h.id} className="btn sm" aria-pressed={storyId === h.id} onClick={() => playStory(h.id)}>{h.nome}</button>)}
            {(story.vinculo || story.arco) && <span className="text-[13px] text-muted self-center">Capítulo: {def.titulo}</span>}
          </div>
          <Threads fios={st.fios} atual={storyId} onPlay={playStory} />
          {WORLD_EVENTS.filter(e => e.regiao === node.regiao && def.nos.some(n => n.saidas.some(x => x.evento === e.id))).map(e => eventos.includes(e.id)
            ? <p key={e.id} className="text-[13px] rounded-lg px-3 py-2 border"><b>{e.de}</b> na cidade{reprises.includes(e.id) ? ' (reprise)' : ''}: {e.muda.join(', ')}.</p>
            : <button key={e.id} className="btn sm ghost justify-self-start" onClick={() => setReprises(r => [...r, e.id])}>Visitar o {e.nome} em reprise</button>)}
          {run.terminada ? (
            <div className="card p-4">
              <p className="display text-[20px] mb-1">{story.vinculo || story.arco ? 'Capítulo concluído' : 'Missão concluída'}</p>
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
                <button className="btn sm" onClick={async () => { const h = nextHelp(def, run); if (await commit(inv, h.run)) setHint({ nivel: h.nivel, texto: h.texto }) }}>Pedir ajuda</button>
                {run.checkpoint !== run.no && <button className="btn sm ghost" onClick={() => { setHint(null); commit(inv, restaurar(run)) }}>Voltar ao último ponto seguro</button>}
              </div>
              <button className="text-[12.5px] text-muted underline justify-self-start" onClick={() => { setHint(null); commit(inv, abandonar(def, run)) }}>Recomeçar esta história do início (itens e descobertas ficam)</button>
            </>
          )}
          {col && story.colecao && <p className="text-[12.5px] text-muted">Mapa: {col.tem.length}/{story.colecao.pecas.length} peças{col.faltam[0] && !run.terminada ? ` · próxima pista: ${col.faltam[0].pista}` : ''}</p>}
        </div>
      )}
      </fieldset>
    </GameWindow>
  )
}

function Challenge({ edge, attempt, remember, line, states, hasHelp, helpLevel, onDone, onBack }: { edge: Edge; attempt?: ChallengeAttempt; remember: (a: ChallengeAttempt) => Promise<boolean>; line: PilotLine; states: Map<string, UnitState>; hasHelp: boolean; helpLevel: number; onDone: (assisted: boolean, tentativas: number, unidades: string[], leu: boolean) => void; onBack: () => void }) {
  const lvl = attempt?.level ?? levelFor(line, app.global.langs[line.lingua]?.level, states)
  const v = line.nivel[lvl]
  const order = useMemo(() => shuffled(edge.id, v.opcoes.length), [edge.id, v.opcoes.length])
  const picks = attempt?.picks || []
  const wrong = picks.filter(i => i !== v.certa)
  const right = picks.includes(v.certa)
  const helped = !!attempt?.translation || helpLevel >= 4
  const showText = line.modalidade !== 'ouvir' || helped || !!attempt?.transcript
  const mark = (change: Partial<ChallengeAttempt>) => remember({ level: lvl, picks, ...attempt, ...change })
  const [audioStarted, setAudioStarted] = useState(false)
  const who = line.npc ? PILOT_NPCS[line.npc] : null
  const play = () => speak([{ text: v.fala, voice: line.npc ? `npc:${line.npc}` : undefined, language: line.lingua }], line.lingua, 1, () => setAudioStarted(true)).catch(() => {})
  useEffect(() => { if (line.modalidade !== 'ler') play() }, [edge.id])
  // em escuta, ver o texto já é ajuda: a evidência sai como assistida
  // abrir o painel de uma palavra (tradução, IA) também é ajuda
  const assisted = helped || !!attempt?.word || wrong.length > 0 || (line.modalidade === 'ouvir' && showText)
  // tocar na palavra abre o painel do Ler (tradução, IA, raio-X) só quando a fala é da língua atual,
  // para não gravar palavra francesa no léxico alemão
  const tappable = line.lingua === app.global.current
  const glossFor = useMemo(() => glossForLine(line.lingua, v.fala, v.ensina), [line.lingua, v.fala])
  const last = wrong[wrong.length - 1]
  const units = v.ensina.map(unitById).filter(Boolean)

  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-muted">{who ? `${who.nome}, ${who.papel}` : line.modalidade === 'ler' ? 'Texto' : 'Resposta ao personagem'} · {line.lingua === 'de' ? 'alemão' : 'francês'} · {line.modalidade === 'falar' ? 'escolha de resposta' : line.modalidade} · {lvl}</p>
      <div className="card p-3">
        {showText ? (tappable ? <TapText text={v.fala} beforeOpen={() => attempt?.word ? Promise.resolve(true) : mark({ word: true })} glossFor={glossFor} className="text-[17px] leading-snug" /> : <p lang={line.lingua} className="text-[17px] leading-snug">{v.fala}</p>)
          : <p className="text-muted">{audioStarted ? 'Escute a fala da cena.' : 'Você pode ouvir a fala ou abrir a transcrição.'}</p>}
        {helped && <p className="text-[13.5px] text-muted mt-1">{v.glosa}</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          {line.modalidade !== 'ler' && <button className="btn sm" onClick={play}><Icon n="sound" size={16} /> Ouvir de novo</button>}
          {!showText && <button className="btn sm ghost" onClick={() => void mark({ transcript: true })}>Ver o texto</button>}
          {!helped && hasHelp && <button className="btn sm ghost" onClick={() => void mark({ translation: true })}>Mostrar tradução</button>}
        </div>
        {showText && tappable && <p className="text-[12px] text-muted mt-1.5">Toque numa palavra para ver a tradução e pedir a explicação (conta como ajuda).</p>}
      </div>
      <p className="text-[15px]"><b>{v.pergunta}</b></p>
      <div className="grid gap-2">
        {order.map(i => (
          <button key={i} lang={line.modalidade === 'falar' ? line.lingua : undefined} className={'btn text-left justify-start' + (right && i === v.certa ? ' y' : '')} disabled={(!showText && !audioStarted && !right) || (right && i !== v.certa) || wrong.includes(i)} aria-pressed={right && i === v.certa}
            onClick={() => { if (!right) void mark({ picks: [...picks, i] }) }}>
            <span>{v.opcoes[i]}{helped && v.opcoesGlosa && <span className="block text-[12.5px] text-muted">{v.opcoesGlosa[i]}</span>}</span>
          </button>
        ))}
      </div>
      {!right && last !== undefined && <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Não foi isso.</b> {v.porque[last]} Tente de novo{hasHelp && !helped ? ' ou peça a tradução' : ''}: errar aqui não tira nada.</p>}
      {right && (
        <div className="grid gap-2">
          <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}><b>Certo.</b> {v.porque[v.certa]}</p>
          {units.length > 0 && <div className="text-[13.5px] grid gap-1">
            <b>Expressões desta conversa</b>
            {units.map(u => <p key={u!.id}>Para {u!.consigo}: {u!.chunks.slice(0, 3).map(c => `${c.t} (${c.pt})`).join(', ')}.{u!.gramatica ? <span className="block text-muted">{u!.gramatica}</span> : null}</p>)}
          </div>}
          <button className="btn justify-self-start" onClick={() => onDone(assisted, wrong.length + 1, v.ensina, showText)}>Continuar</button>
        </div>
      )}
      {!right && <button className="btn sm ghost justify-self-start" onClick={onBack}>Voltar</button>}
    </div>
  )
}
