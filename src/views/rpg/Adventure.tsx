// Janela "Aventura" (RPG-08/16/17/22/23/24, D-91): joga a missão-piloto e os capítulos dos vínculos
// (a vizinha Frau Keller e a cachorra Luna) dentro do modo Jogar.
// Diário com o objetivo, ações do lugar (com o motivo quando uma não dá), desafio com fala real na língua do
// lugar, ajuda escalonada, inventário, carteira e coleção com pistas. As regras moram em src/lib/rpg/;
// esta tela só desenha e salva. A evidência vai para o log W01 como roleplay_turn 'done' (zero XP, D-91).
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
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
import { NIVEIS, SKILLS, nivel, praticar, proximo, type SkillLog, efetivos } from '../../lib/rpg/skills'
import { bonusClasse, type Classe } from '../../lib/rpg/classes'
import { loadClasse } from '../../lib/rpg/bancadaSave'
import { eventName, worldNow, WORLD_EVENTS } from '../../lib/rpg/calendar'
import { LUGARES, ondeEsta } from '../../lib/rpg/routines'
import { registrar, type Provenance } from '../../lib/rpg/provenance'
import { lembrar } from '../../lib/rpg/bonds'
import { BONDS, FATOS_MUNDO as FATOS, HISTORIAS, PILOT_ID, VISITANTES_MUNDO as VISITANTES, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../../lib/rpg/stories'
import { Notebook } from './tabs/Notebook'
import { Bag } from './tabs/Bag'
import { Neighbors } from './tabs/Neighbors'
import { Home } from './tabs/Home'
import { City } from './tabs/City'
import { BancadaTab } from './tabs/Bancada'
import { Threads, useArcos } from './Threads'
import { ContratempoMissao, Missoes, edgeAssisted, edgeErrors, markEdgeAssisted, markEdgeError, missoesPara, resolveChallengeEdge } from './Missoes'
import { MISSOES } from '../../lib/rpg/packs/missoes'
import { flushDelayed } from '../../lib/store'
import { byCode } from '../../lib/languages'
import { acompanhar, concluir, convidar, convites, disponiveis, encontrar, responder, saudacao, tick, type BondWorld, type Greeting } from '../../lib/rpg/bonds'

const PILOT_CATALOG = WORLD_CATALOG
const PILOT_NPCS = WORLD_NPCS
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
// avisa o mundo 3D (thread do mundo/HUD) que um companheiro passou a seguir ou deixou de seguir o jogador
const announceCompanions = (w: BondWorld) => window.dispatchEvent(new CustomEvent('idiomas:rpg-companheiros', { detail: BONDS.filter(b => w.bonds[b.id]?.companheiro).map(b => b.id) }))

const MOD: Record<string, Modality> = { ouvir: 'listen', ler: 'read', falar: 'speak', escrever: 'write' }
const REGION: Record<string, string> = { 'de-altstadt': 'Freiburg', 'fr-saint-claire': 'Saint-Claire (França)' }

// rotina (routines.ts) muda ONDE a pessoa está, nunca SE ela atende (DC-20): fora do trabalho, a ação
// continua valendo e a linha só diz onde achá-la ("em casa, toque a campainha")
const paradeiroCurto = (npc: string, minuto: number) => { const p = ondeEsta(npc, new Date(minuto * 60000)); return p && !p.trabalhando ? ` · agora: ${p.lugar.nome}` : '' }
const levelOf = (lingua: string) => levelForCefr(app.global.langs[lingua]?.level)

type Tab = 'diario' | 'cidade' | 'pessoas' | 'bolsa' | 'casa' | 'caderno' | 'oficio'
// o HUD pede uma aba ao abrir a Aventura (window 'idiomas:rpg-abrir', detail {aba}); a janela pode montar depois
let pedida: Tab | null = null
if (typeof window !== 'undefined') window.addEventListener('idiomas:rpg-abrir', e => { const a = (e as CustomEvent).detail?.aba; if (a === 'vizinhos') pedida = 'pessoas'; else if (['diario', 'cidade', 'pessoas', 'bolsa', 'casa', 'caderno', 'oficio'].includes(a)) pedida = a })

export function Adventure({ lang, onClose }: { lang: string; onClose: () => void }) {
  const [storyId, setStoryId] = useState(PILOT_ID)
  const [visitId, setVisitId] = useState<string | null>(null)
  const missao = missoesPara(lang).find(m => m.id === storyId)
  // As missões autorais só são selecionáveis no caderno da língua/região delas.
  const idAtual = MISSOES.some(m => m.id === storyId) && !missao ? PILOT_ID : storyId
  const level = levelOf(missao?.lingua || 'de')
  const story = useMemo(() => storyOf(idAtual, level) || storyOf(PILOT_ID, levelOf('de'))!, [idAtual, level])
  const visit = useMemo(() => visitId ? storyOf(visitId, level) : null, [visitId, level])
  const def = story.def
  const lineFor = story.lineFor
  // Um inventário compartilhado e um Run por história. O cache reativo serve também aos cartões,
  // sem reler um progresso mais velho do que a renderização (save usa debounce).
  const [inv, setInv] = useState<Inventory | null>(null)
  const [runs, setRuns] = useState<Record<string, Run>>({})
  const run = runs[def.id]
  const diarioRef = useRef<HTMLDivElement>(null)
  const [mostrarMissoes, setMostrarMissoes] = useState(true)
  const [bonds, setBonds] = useState<BondWorld | null>(null)
  const [greet, setGreet] = useState<Record<string, Greeting>>({})
  const [tab, setTab] = useState<Tab>(() => { const t = pedida || 'diario'; pedida = null; return t })
  const [skills, setSkills] = useState<SkillLog>({})
  const skillsRef = useRef<SkillLog>({})
  // toda gravação de skill avisa o HUD (useOficio) para o nível do ofício não ficar velho
  const commitSkills = (sk: SkillLog) => { skillsRef.current = sk; setSkills(sk); saveSkills(sk); window.dispatchEvent(new CustomEvent('idiomas:rpg-skills', { detail: sk })) }
  const praticarEdge = (questId: string, e: Edge) => {
    const prev = skillsRef.current
    const sk = praticar(prev, questId, e)
    if (sk === prev) return []
    const subiu = SKILLS.filter(x => nivel(sk, x.id) > nivel(prev, x.id)).map(x => `${x.nome} subiu para ${nivel(sk, x.id)}.`)
    commitSkills(sk)
    return subiu
  }
  const [classe, setClasse] = useState<Classe | null>(null)
  useEffect(() => {
    loadClasse().then(setClasse)
    const f = (e: Event) => setClasse((e as CustomEvent<Classe>).detail)
    addEventListener('idiomas:rpg-classe', f)
    return () => removeEventListener('idiomas:rpg-classe', f)
  }, [])
  const [prov, setProv] = useState<Provenance>({})
  const [reprises, setReprises] = useState<string[]>([])
  // eventos do dia, hora do dia e o que está aberto agora (calendar.worldNow): rotas a mais, nunca a única
  // o relógio anda com a janela aberta: a feira fecha, a noite chega, e as rotas mudam junto
  const [minuto, setMinuto] = useState(() => Math.floor(Date.now() / 60000))
  useEffect(() => { const t = setInterval(() => setMinuto(Math.floor(Date.now() / 60000)), 30_000); return () => clearInterval(t) }, [])
  const eventos = useMemo(() => worldNow(new Date(minuto * 60000), reprises), [reprises, minuto])
  // visitante só está na cidade com o evento dele; skills dão rotas a mais
  // companheiro ligado em Pessoas (ex.: a Luna) abre rotas a mais nas histórias (Edge.com)
  const companheiros = useMemo(() => BONDS.filter(b => bonds?.bonds[b.id]?.companheiro).map(b => b.id), [bonds])
  // nas histórias, a skill que vale é a efetiva: ações + equipamento na bolsa + ofício (classes.ts)
  const ctx = useMemo(() => ({ eventos, skills: efetivos(skills, inv?.items, classe ? bonusClasse(classe, skills) : {}), companheiros, ausentes: Object.entries(VISITANTES).filter(([, ev]) => !eventos.includes(ev)).map(([npc]) => npc) }), [eventos, skills, inv, classe, companheiros])
  const [hint, setHint] = useState<{ nivel: number; texto: string } | null>(null)
  const [open, setOpen] = useState<Edge | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  // domínio por unidade, por língua: o log lido ao abrir mais o que se faz nesta sessão, pela mesma regra
  // de unitStates (dois dias diferentes sem ajuda), para o crescimento A0→B1 valer já durante o jogo
  const [evs, setEvs] = useState<Record<string, LearningEvent[]>>({})
  // skills e procedência chegam junto com o inventário: nenhuma ação roda antes, para não salvar por cima
  // de um registro ainda não lido
  useEffect(() => {
    Promise.all([loadAdventure(def), loadSkills(), loadProvenance()]).then(([x, sk, pv]) => {
      skillsRef.current = sk; setSkills(sk); setProv(pv); setInv(x.inv)
      setRuns(rs => ({ ...rs, [def.id]: x.run }))
    })
  }, [])
  useEffect(() => {
    if (!inv || run) return
    let active = true
    loadRun(def).then(r => { if (active) setRuns(rs => ({ [def.id]: r, ...rs })) })
    return () => { active = false }
  }, [def, inv, run])
  // Carrega as missões visíveis uma vez; preserva o Run mais novo se a leitura chegar atrasada.
  useEffect(() => {
    let active = true
    Promise.all(missoesPara(lang).map(async m =>
      [m.id, await loadRun(storyOf(m.id, levelOf(m.lingua))!.def)] as const
    )).then(entries => { if (active) setRuns(rs => ({ ...Object.fromEntries(entries), ...rs })) })
    return () => { active = false }
  }, [lang])
  useEffect(() => {
    if (tab === 'diario') diarioRef.current?.closest('.hud-win-b')?.scrollTo({ top: 0 })
  }, [idAtual, tab])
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
  // mistérios e histórias em capítulos (frente de mistérios): fios soltos do diário e espera em dias jogados
  const arcos = useArcos(bonds ? bonds.dia : null)
  const commitBonds = (w: BondWorld) => { setBonds(w); saveBonds(w); announceCompanions(w) }
  useEffect(() => {
    for (const l of ['de', 'fr']) readEvents(l, 'roleplay_turn').then(ev => setEvs(m => ({ ...m, [l]: [...ev, ...(m[l] || [])] }))).catch(() => {})
  }, [])
  const states = useMemo(() => Object.fromEntries(Object.entries(evs).map(([l, ev]) => [l, unitStates(ev)])), [evs])
  const statesOf = (l: string) => states[l] || new Map<string, UnitState>()
  const playDiary = (id: string) => {
    if (storyOf(id, level)?.visita) { setVisitId(id); return }
    setStoryId(id); setMsg(null); setHint(null); setOpen(null)
    setMostrarMissoes(false)
  }

  if (visit?.visita) {
    const leave = () => setVisitId(null)
    const View = visit.visita.View
    return <Suspense fallback={<GameWindow title={visit.def.titulo} icon="scroll" onClose={leave}><p>Abrindo o capítulo…</p></GameWindow>}>
      <View story={visit} level={level} skills={ctx.skills} onLeave={leave} onProgress={done => arcos.passo(visit.id, done)} onLembrar={(n, f) => { if (bonds) commitBonds(lembrar(bonds, n, f)) }} onPraticar={e => praticarEdge(visit.def.id, e)} />
    </Suspense>
  }

  // ao trocar de história, o progresso dela chega um instante depois: até lá, nada de usar o run da anterior
  if (!inv || !run || (missao && !bonds)) return <GameWindow title="Aventura" icon="scroll" onClose={onClose}><p className="text-muted">Abrindo o diário…</p></GameWindow>
  const node = nodeOf(def, run.no)
  const commit = (inv2: Inventory, run2: Run) => {
    setRuns(rs => ({ ...rs, [def.id]: run2 })); setInv(inv2); saveAdventure(def, inv2, run2)
    // As escolhas das missões são discretas: não deixe o último passo esperando o debounce
    // caso o jogador feche/recarregue a janela logo após a ação.
    if (missao) flushDelayed()
  }

  const go = (edgeId: string, extra?: { tentativas: number; unidades: string[] }) => {
    const r = step(def, PILOT_CATALOG, run, inv, edgeId, ctx)
    if (r.ok === false) { setMsg(r.motivo); return }
    const e0 = nodeOf(def, run.no).saidas.find(x => x.id === edgeId)!
    const subiu = praticarEdge(def.id, e0)
    if (subiu.length) setTimeout(() => setMsg(m => `${m ? m + ' · ' : ''}${subiu.join(' ')}`), 0)
    const pv = registrar(prov, inv, r.inv, PILOT_CATALOG, { quando: today(), lugar: nodeOf(def, run.no).lugar, regiao: nodeOf(def, run.no).regiao, quest: def.id, titulo: def.titulo, evento: e0.evento, com: e0.npc })
    if (pv !== prov) { setProv(pv); saveProvenance(pv) }
    // memória da passagem e conclusão do capítulo numa atualização só: a segunda não pode partir do estado antigo
    let w2 = bonds
    if (e0.lembra && w2) w2 = lembrar(w2, e0.lembra.npc, e0.lembra.fato)
    if (r.evidencia) {
      const tentativas = extra?.tentativas ?? 1
      const independente = r.evidencia.tipo === 'independente' && tentativas === 1
      const e = logEvent({
        kind: 'roleplay_turn', result: 'done', modality: MOD[r.evidencia.modalidade] || 'read', src: 'rpg',
        item: `${def.id}/${r.evidencia.edge.replace(/-ajuda$/, '')}`, hints: independente ? 0 : 1,
        // independente só na 1ª tentativa sem ajuda; errar antes de acertar conta como prática assistida
        meta: { rpg: def.id, tipo: independente ? 'independente' : 'assistida', tentativas, unidades: (extra?.unidades || []).join(',') },
      }, r.evidencia.lingua)
      if (e) setEvs(m => ({ ...m, [e.lang]: [...(m[e.lang] || []), e] }))
    }
    const ganho = Object.entries(r.inv.items).map(([id, n]) => [id, n - count(inv, id)] as const).filter(([, d]) => d > 0)
    setMsg(ganho.length ? 'Você recebeu: ' + ganho.map(([id, d]) => `${d > 1 ? d + '× ' : ''}${PILOT_CATALOG.get(id)?.glosa}`).join(', ') : null)
    setHint(null); setOpen(null)
    commit(r.inv, r.run)
    arcos.passo(def.id, r.run.terminada)
    if (r.run.terminada && story.vinculo && w2) {
      w2 = concluir(w2, story.vinculo.bond, story.vinculo.capitulo)
      setGreet(g => ({ ...g, [story.vinculo!.bond.id]: 'depois-capitulo' }))
    }
    if (w2 && w2 !== bonds) commitBonds(w2)
    if (missao) flushDelayed()
  }

  const why = (b: string | null) => b && b.replace(/^falta (\S+)$/, (_, id) => id === 'euro' ? 'dinheiro insuficiente' : `falta ${PILOT_CATALOG.get(id)?.glosa || id}`)
  const nomeSkill = (id: string) => SKILLS.find(x => x.id === id)?.nome || id
  const opts = options(def, run, inv, ctx).map(o => ({ ...o, bloqueio: why(o.bloqueio && o.bloqueio
    .replace(/^precisa de (\S+) (\d)$/, (_, id, n) => `precisa de ${nomeSkill(id)} ${n} (sobe fazendo ações desse tipo)`)
    .replace(/^falta descobrir: (\S+)$/, (_, f) => FATOS[f] ? (f.startsWith('q-') ? FATOS[f] : `antes: ${FATOS[f]}`) : `falta descobrir: ${f}`)
    .replace(/^só com: (\S+)$/, (_, id) => `só com ${BONDS.find(b => b.id === id)?.companhia || id} junto (ligue a companhia em Pessoas)`)
    .replace(/^só durante: (\S+)$/, (_, id) => `só ${/^(manha|tarde|noite|aberto:.*)$/.test(id) ? '' : 'durante: '}${eventName(id)}`)
    .replace(/^(\S+) não está aqui agora$/, (_, id) => `${PILOT_NPCS[id]?.nome || id} não está aqui agora`)) }))
    // rota de skill ainda fechada fica visível (mostra o que a skill abriria); já feito some
    .filter(o => !o.bloqueio?.startsWith('já feito'))
  // a passagem "-ajuda" não vira botão próprio: ela é o caminho do desafio quando você pede ajuda
  const visible = opts.filter(o => !(o.edge.assistida && opts.some(x => x.edge.id === o.edge.id.replace(/-ajuda$/, ''))))
  const col = story.colecao && progress(inv, story.colecao)
  const euros = count(inv, 'euro')

  return (
    <GameWindow title={def.titulo} icon="scroll" wide onClose={onClose}
      sub={run.terminada ? 'Concluída' : `${REGION[node.regiao] || node.regiao} · ${LUGARES[node.lugar]?.nome || node.lugar}`}
      actions={<span className="text-[13px] tabular-nums whitespace-nowrap shrink-0" title="Carteira">€ {euros}</span>}>
      <div className="seg rola mb-3" style={{ overflowX: 'auto', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        <button aria-pressed={tab === 'diario'} onClick={() => setTab('diario')}>Diário</button>
        <button aria-pressed={tab === 'cidade'} onClick={() => setTab('cidade')}>Cidade</button>
        <button aria-pressed={tab === 'pessoas'} onClick={() => setTab('pessoas')}>Pessoas{bonds && convites(BONDS, bonds).length ? ' ·' : ''}</button>
        <button aria-pressed={tab === 'bolsa'} onClick={() => setTab('bolsa')}>Bolsa</button>
        <button aria-pressed={tab === 'casa'} onClick={() => setTab('casa')}>Casa</button>
        <button aria-pressed={tab === 'oficio'} onClick={() => setTab('oficio')}>Ofício</button>
        <button aria-pressed={tab === 'caderno'} onClick={() => setTab('caderno')}>Aprendi</button>
      </div>

      {tab === 'cidade' ? <City onPlay={id => { setStoryId(id); setTab('diario'); setMsg(null); setHint(null); setOpen(null); setMostrarMissoes(false) }} /> : tab === 'oficio' ? <BancadaTab inv={inv} skills={skills} prov={prov} onInv={i2 => commit(i2, run)}
        onSkills={commitSkills} onProv={p2 => { setProv(p2); saveProvenance(p2) }} /> : tab === 'bolsa' ? <Bag inv={inv} prov={prov} skills={skills} onLembrar={(n, f) => { if (bonds) commitBonds(lembrar(bonds, n, f)) }} onChange={(i, p, k) => { commit(i, run); if (p !== prov) { setProv(p); saveProvenance(p) } if (k !== skills) commitSkills(k) }} /> : tab === 'caderno' ? <Notebook statesOf={statesOf} /> : tab === 'casa' ? <Home inv={inv} prov={prov} skills={skills} onInv={i => commit(i, run)} onLembrar={(n, f) => { if (bonds) commitBonds(lembrar(bonds, n, f)) }} /> : tab === 'pessoas' ? (
        <Neighbors w={bonds} greet={greet} current={storyId}
          onPlay={id => { setStoryId(id); setTab('diario'); setMsg(null); setHint(null); setOpen(null); setMostrarMissoes(false) }}
          onChange={commitBonds} />
      ) : open && lineFor(open.id) ? (
        <Challenge edge={open} line={lineFor(open.id)!} states={statesOf(lineFor(open.id)!.lingua)} hasHelp={opts.some(o => o.edge.id === open.id + '-ajuda' && !o.bloqueio)} helpLevel={run.ajuda[run.no] || 0}
          priorAssisted={edgeAssisted(run, open.id)} priorErrors={edgeErrors(run, open.id)}
          onAssist={() => { const next = markEdgeAssisted(run, open.id); if (next !== run) commit(inv, next) }}
          onWrong={() => commit(inv, markEdgeError(run, open.id))}
          onDone={(assisted, tentativas, unidades) => go(resolveChallengeEdge(open.id, assisted, tentativas, opts.some(o => o.edge.id === open.id + '-ajuda')), { tentativas, unidades })}
          onBack={() => setOpen(null)} />
      ) : (
        <div className="grid gap-3 min-w-0" ref={diarioRef}>
          {missao ? (
            <div className="grid gap-2">
              <button className="btn sm ghost justify-self-start" onClick={() => { playDiary(PILOT_ID); setMostrarMissoes(true) }}>← Missões de Freiburg</button>
              <p className="text-[13px] text-muted">{missao.tipo} · {missao.nome}</p>
            </div>
          ) : (
            <>
              <Missoes lang={lang} runs={runs} inv={inv} expanded={mostrarMissoes} onToggle={() => setMostrarMissoes(v => !v)} onPlay={playDiary} />
              <div className="flex flex-wrap gap-2">
                {HISTORIAS.filter(h => !MISSOES.some(m => m.id === h.id) && !arcos.fios.some(f => f.quest === h.id)).map(h => <button key={h.id} className="btn sm" aria-pressed={storyId === h.id} onClick={() => playDiary(h.id)}>{h.nome}</button>)}
                {(story.vinculo || story.arco) && <span className="text-[13px] text-muted self-center">Capítulo: {def.titulo}</span>}
              </div>
              <Threads fios={arcos.fios} atual={storyId} onPlay={playDiary} />
            </>
          )}
          {WORLD_EVENTS.filter(e => e.regiao === node.regiao && def.nos.some(n => n.saidas.some(x => x.evento === e.id))).map(e => eventos.includes(e.id)
            ? <p key={e.id} className="text-[13px] rounded-lg px-3 py-2 border"><b>{e.de}</b> na cidade{reprises.includes(e.id) ? ' (reprise)' : ''}: {e.muda.join(', ')}.</p>
            : <button key={e.id} className="btn sm ghost justify-self-start" onClick={() => setReprises(r => [...r, e.id])}>Visitar o {e.nome} em reprise</button>)}
          {run.terminada ? (
            <div className="card p-4">
              <p className="display text-[20px] mb-1">{story.vinculo || story.arco ? 'Capítulo concluído' : 'Missão concluída'}</p>
              <p className="text-muted">{node.objetivo}</p>
              {missao && <p className="mt-2 text-[13.5px]"><b>Caminho concluído:</b> {missao.finais[run.no]}</p>}
              <p className="mt-2 text-[13.5px]">{story.fim}</p>
            </div>
          ) : (
            <>
              <p className="text-[16px]"><b>Objetivo:</b> {node.objetivo}</p>
              {missao?.falhas[run.no] && <ContratempoMissao falha={missao.falhas[run.no]} />}
              {msg && <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}>{msg}</p>}
              {hint && <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Ajuda {hint.nivel}/5:</b> {hint.texto}</p>}
              <div className="grid gap-2">
                {visible.map(({ edge, bloqueio }) => (
                  <button key={edge.id} className="btn text-left justify-start min-w-0" style={{ whiteSpace: 'normal' }} disabled={!!bloqueio} title={bloqueio || undefined}
                    onClick={() => { setMsg(null); if (lineFor(edge.id) && edge.desafio) setOpen(edge); else go(edge.id) }}>
                    <Icon n={edge.viagem ? 'map' : edge.desafio?.modalidade === 'ouvir' ? 'ear' : edge.desafio?.modalidade === 'falar' ? 'chat' : edge.desafio ? 'book' : edge.dar || edge.montar ? 'bag' : 'door'} className="shrink-0" size={18} />
                    <span>{edge.texto}{edge.npc && PILOT_NPCS[edge.npc] ? <span className="block text-[12.5px] text-muted" style={missao ? { color: 'inherit', opacity: .85 } : undefined}>{PILOT_NPCS[edge.npc].nome}{paradeiroCurto(edge.npc, minuto)}</span> : null}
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

function Challenge({ edge, line, states, hasHelp, helpLevel, priorAssisted, priorErrors, onAssist, onWrong, onDone, onBack }: { edge: Edge; line: PilotLine; states: Map<string, UnitState>; hasHelp: boolean; helpLevel: number; priorAssisted: boolean; priorErrors: number; onAssist: () => void; onWrong: () => void; onDone: (assisted: boolean, tentativas: number, unidades: string[]) => void; onBack: () => void }) {
  const lvl = levelFor(line, app.global.langs[line.lingua]?.level, states)
  const v = line.nivel[lvl]
  const order = useMemo(() => shuffled(edge.id, v.opcoes.length), [edge.id, v.opcoes.length])
  const [baseErrors] = useState(priorErrors)
  const [helped, setHelped] = useState(helpLevel >= 4)
  const [showText, setShowText] = useState(line.modalidade !== 'ouvir' || helpLevel >= 4)
  const [wrong, setWrong] = useState<number[]>([])
  const [right, setRight] = useState(false)
  const [tapped, setTapped] = useState(false)
  const who = line.npc ? PILOT_NPCS[line.npc] : null
  const play = () => speak([{ text: v.fala, voice: line.npc ? `npc:${line.npc}` : undefined, language: line.lingua }], line.lingua).catch(() => {})
  useEffect(() => { if (line.modalidade !== 'ler') play() }, [edge.id])
  // em escuta, ver o texto já é ajuda: a evidência sai como assistida
  // abrir o painel de uma palavra (tradução, IA) também é ajuda; o registro persiste se o jogador voltar ou recarregar
  const assisted = priorAssisted || helped || tapped || (line.modalidade === 'ouvir' && showText)
  // tocar na palavra abre o painel do Ler (tradução, IA, raio-X) só quando a fala é da língua atual,
  // para não gravar palavra francesa no léxico alemão
  const tappable = line.lingua === app.global.current
  const glossFor = useMemo(() => glossForLine(line.lingua, v.fala, v.ensina), [line.lingua, v.fala])
  const last = wrong[wrong.length - 1]
  const units = v.ensina.map(unitById).filter(Boolean)

  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-muted">{who ? `${who.nome}, ${who.papel}` : line.modalidade === 'ler' ? 'Texto' : 'Você fala'} · {byCode(line.lingua).pt.toLowerCase()} · {line.modalidade} · {lvl}</p>
      <div className="card p-3">
        {showText ? (tappable ? <div onClickCapture={e => { if ((e.target as HTMLElement).closest?.('.w')) { setTapped(true); onAssist() } }} onKeyDownCapture={e => { if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).closest?.('.w')) { setTapped(true); onAssist() } }}><TapText text={v.fala} glossFor={glossFor as any} className="text-[17px] leading-snug" /></div> : <p lang={line.lingua} className="text-[17px] leading-snug">{v.fala}</p>)
          : <p className="text-muted">Escute com atenção.</p>}
        {helped && <p className="text-[13.5px] text-muted mt-1">{v.glosa}</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          {line.modalidade !== 'ler' && <button className="btn sm" onClick={play}><Icon n="sound" size={16} /> Ouvir de novo</button>}
          {!showText && <button className="btn sm ghost" onClick={() => { setShowText(true); if (line.modalidade === 'ouvir') onAssist() }}>Ver o texto</button>}
          {!helped && hasHelp && <button className="btn sm ghost" onClick={() => { setHelped(true); setShowText(true); onAssist() }}>Mostrar tradução</button>}
        </div>
        {showText && tappable && <p className="text-[12px] text-muted mt-1.5">Toque numa palavra para ver a tradução e pedir a explicação (conta como ajuda).</p>}
      </div>
      <p className="text-[15px]"><b>{v.pergunta}</b></p>
      <div className="grid gap-2">
        {order.map(i => (
          <button key={i} lang={line.modalidade === 'falar' ? line.lingua : undefined} style={{ whiteSpace: 'normal' }} className={'btn text-left justify-start min-w-0' + (right && i === v.certa ? ' y' : '')} disabled={(right && i !== v.certa) || wrong.includes(i)} aria-pressed={right && i === v.certa}
            onClick={() => { if (right) return; if (i === v.certa) setRight(true); else { setWrong([...wrong, i]); onWrong() } }}>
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
          <button className="btn justify-self-start" onClick={() => onDone(assisted, baseErrors + wrong.length + 1, v.ensina)}>Continuar</button>
        </div>
      )}
      {!right && <button className="btn sm ghost justify-self-start" onClick={onBack}>Voltar</button>}
    </div>
  )
}
