// Janela "Aventura" (RPG-08/16/17/22/23/24, D-91): joga a missão-piloto e os capítulos dos vínculos
// (a vizinha Frau Keller e a cachorra Luna) dentro do modo Jogar.
// Diário com o objetivo, ações do lugar (com o motivo quando uma não dá), desafio com fala real na língua do
// lugar, ajuda escalonada, inventário, carteira e coleção com pistas. As regras moram em src/lib/rpg/;
// esta tela só desenha e salva. A evidência vai para o log W01 como roleplay_turn 'done' (zero XP, D-91).
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { GameWindow } from '../world3d/hud/Hud'
import { Icon } from '../world3d/hud/icons'
import { app, go as goView } from '../../state'
import * as db from '../../lib/store'
import { useHistorico } from './inventario/useHistorico'
import { LANTERNA_CAP1, LANTERNA_CAP2, LANTERNA_ID, FOTO_ID, LANTERNA_TERMOS } from '../../lib/rpg/packs/lanterna'
import { cenaDaVolta } from '../../lib/rpg/packs/lanternaVida'
import { momentoCurado } from '../../lib/rpg/revisao/adaptador'
import { ReencontroHistoria } from './revisao/ReencontroHistoria'
import { norm, tokenize } from '../../lib/text'
import { speak } from '../../lib/claude'
import { encounterEvent, flushEvents, logEvent, mergeEvents, readEvents, type LearningEvent, type Modality } from '../../lib/events'
import { TapText } from '../WordSheet'
import { glossForLine, unitStates, type UnitState } from '../../lib/rpg/curriculum'
import { count, type Inventory } from '../../lib/rpg/items'
import { progress } from '../../lib/rpg/collections'
import { abandonar, ajuda as nextHelp, nodeOf, options, restaurar, step, type Edge, type Run } from '../../lib/rpg/quest'
import { levelForCefr } from '../../lib/rpg/pilotLines'
import { loadAdventure, loadBonds, loadProvenance, loadRun, loadSkills, saveAdventure, saveBonds, saveProvenance, saveSkills } from '../../lib/rpg/save'
import { NIVEIS, SKILLS, nivel, praticar, proximo, type SkillLog, efetivos } from '../../lib/rpg/skills'
import { bonusClasse, type Classe } from '../../lib/rpg/classes'
import { loadClasse } from '../../lib/rpg/bancadaSave'
import { eventName, worldNow, WORLD_EVENTS } from '../../lib/rpg/calendar'
import { LUGARES, ondeEsta } from '../../lib/rpg/routines'

import { agoraDoJogo, CLOCK_EVENT, cleanRelogio, elenco, loadRelogio, loadMemoria, moradorPorId, registrarFavor, saveMemoria, relogioInicial } from '../../lib/rpg/npc'
import { registrar, type Provenance } from '../../lib/rpg/provenance'
import { lembrar } from '../../lib/rpg/bonds'
import { BONDS, MEMORIA_MUNDO, FATOS_MUNDO as FATOS, HISTORIAS, PILOT_ID, VISITANTES_MUNDO as VISITANTES, WORLD_CATALOG, WORLD_NPCS, storyOf, type StoryScene } from '../../lib/rpg/stories'
import { Notebook } from './tabs/Notebook'
import { Almanaque } from './tabs/Almanaque'
import { Challenge } from './Challenge'
import { ContratempoMissao, Missoes, edgeAssisted, edgeErrors, markEdgeAssisted, markEdgeError, missoesPara, resolveChallengeEdge, tituloMissoes } from './Missoes'
import { TRAVESSIA_ID } from '../../lib/rpg/packs/travessia-saint-claire'
import { MISSOES } from '../../lib/rpg/packs/missoes'
import { registrarEvidenciaLocal, type TentativaMissao } from '../../lib/rpg/packs/missoes/evidencia'
import { LUGARES_SAINT_CLAIRE } from '../../lib/rpg/packs/missoes/tipos'
import { useSessaoDiretor } from './useSessaoDiretor'
import { Aventuras } from './tabs/Aventuras'
import { Bag } from './tabs/Bag'
import { Neighbors } from './tabs/Neighbors'
import { Home } from './tabs/Home'
import { City } from './tabs/City'
import { BancadaTab } from './tabs/Bancada'
import { Threads, useArcos } from './Threads'
import { loadTravessiaRun } from '../../lib/world/story/travessia-save'
import { acompanhar, concluir, convidar, convites, disponiveis, encontrar, responder, saudacao, tick, type BondWorld, type Greeting } from '../../lib/rpg/bonds'
import './Adventure.css'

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

type Tab = 'aventuras' | 'diario' | 'cidade' | 'pessoas' | 'bolsa' | 'casa' | 'caderno' | 'oficio'
// o HUD pede uma aba ao abrir a Aventura (window 'idiomas:rpg-abrir', detail {aba}); a janela pode montar depois
let pedida: Tab | null = null
let pedidaInstancia: string | null = null
if (typeof window !== 'undefined') window.addEventListener('idiomas:rpg-abrir', e => { const detail = (e as CustomEvent).detail; const a = detail?.aba; pedidaInstancia = typeof detail?.aventura === 'string' ? detail.aventura : null; if (a === 'vizinhos') pedida = 'pessoas'; else if (['aventuras', 'diario', 'cidade', 'pessoas', 'bolsa', 'casa', 'caderno', 'oficio'].includes(a)) pedida = a })

export function Adventure({ lang, onClose, initialStoryId = PILOT_ID }: { lang: string; onClose: () => void; initialStoryId?: string }) {
  // O Diário francês abre a lista local, sem selecionar automaticamente uma missão.
  const [storyId, setStoryId] = useState(() => MISSOES.some(m => m.id === initialStoryId && m.lingua !== lang) ? PILOT_ID : initialStoryId)
  const [listaLocal, setListaLocal] = useState(lang === 'fr' && initialStoryId === PILOT_ID)
  const [visitId, setVisitId] = useState<string | null>(null)
  const level = levelOf(lang)
  const story = useMemo(() => storyOf(storyId, level) || storyOf(PILOT_ID, level)!, [storyId, level])
  const visit = useMemo(() => visitId ? storyOf(visitId, level) : null, [visitId, level])
  const def = story.def
  const lineFor = story.lineFor
  const missao = MISSOES.find(m => m.id === def.id)
  const [inv, setInv] = useState<Inventory | null>(null)
  const [runs, setRuns] = useState<Record<string, Run>>({})
  const run = runs[def.id]
  const diarioRef = useRef<HTMLDivElement>(null)
  const [mostrarMissoes, setMostrarMissoes] = useState(true)
  const [npcBusy, setNpcBusy] = useState<boolean | 'retry'>(false)
  const [saveError, setSaveError] = useState(false)
  const [retrySave, setRetrySave] = useState(0)
  const [bonds, setBonds] = useState<BondWorld | null>(null)
  const [greet, setGreet] = useState<Record<string, Greeting>>({})
  const [tab, setTab] = useState<Tab>(() => { const t = pedida || (initialStoryId !== PILOT_ID ? 'diario' : lang === 'de' ? 'aventuras' : 'diario'); pedida = null; return t })
  const [diretorBusy, setDiretorBusy] = useState(false)
  const [foco, setFoco] = useState<string | null>(() => { const id = pedidaInstancia; pedidaInstancia = null; return id })
  useEffect(() => {
    const abrir = () => { if (pedida && !diretorBusy) { setTab(pedida); setFoco(pedidaInstancia); pedida = null; pedidaInstancia = null } }
    addEventListener('idiomas:rpg-abrir', abrir)
    return () => removeEventListener('idiomas:rpg-abrir', abrir)
  }, [diretorBusy])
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
  const registro = useHistorico(inv, prov)
  const [inspecionar, setInspecionar] = useState<string>()
  const [reprises, setReprises] = useState<string[]>([])
  // eventos do dia, hora do dia e o que está aberto agora (calendar.worldNow): rotas a mais, nunca a única
  // o relógio anda com a janela aberta: a feira fecha, a noite chega, e as rotas mudam junto
  const [minuto, setMinuto] = useState(() => Math.floor(Date.now() / 60000))
  useEffect(() => { const t = setInterval(() => setMinuto(Math.floor(Date.now() / 60000)), 30_000); return () => clearInterval(t) }, [])
  const [clock, setClock] = useState(relogioInicial)
  useEffect(() => {
    if (!elenco(lang).length) { setClock(relogioInicial()); return }
    let live = true, changed = false
    const onClock = (event: Event) => {
      const detail = (event as CustomEvent).detail
      if (detail?.lang === lang) { changed = true; setClock(cleanRelogio(detail.clock)); setMinuto(Math.floor(Date.now() / 60000)) }
    }
    window.addEventListener(CLOCK_EVENT, onClock)
    void loadRelogio(lang).then(c => { if (live && !changed) { setClock(c); setMinuto(Math.floor(Date.now() / 60000)) } }).catch(() => {})
    return () => { live = false; window.removeEventListener(CLOCK_EVENT, onClock) }
  }, [lang])
  const minutoJogo = agoraDoJogo(clock, new Date(minuto * 60000)).getTime() / 60000
  const eventos = useMemo(() => worldNow(new Date(minutoJogo * 60000), reprises), [reprises, minutoJogo])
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
    let live = true
    setSaveError(false)
    db.flushDelayed()
    // A bolsa é global; primeiro resolva um eventual presente interrompido no elenco piloto.
    void db.idle().then(() => loadMemoria(lang)).then(loadTravessiaRun).then(() =>
      Promise.all([loadAdventure(def), loadSkills(), loadProvenance()])
    ).then(([x, sk, pv]) => {
      if (live) { skillsRef.current = sk; setSkills(sk); setProv(pv); setInv(x.inv); setRuns(rs => ({ ...rs, [def.id]: x.run })) }
    }).catch(() => { if (live) setSaveError(true) })
    return () => { live = false }
  }, [retrySave])
  useEffect(() => {
    if (!inv || run) return
    let active = true
    loadRun(def).then(r => { if (active) setRuns(rs => ({ [def.id]: r, ...rs })) })
    return () => { active = false }
  }, [def, inv, run])
  useEffect(() => {
    let active = true
    db.idle().then(() => Promise.all(missoesPara(lang).map(async m =>
      [m.id, await loadRun(storyOf(m.id, levelOf(m.lingua))!.def)] as const
    ))).then(entries => { if (active) setRuns(rs => ({ ...Object.fromEntries(entries), ...rs })) })
    return () => { active = false }
  }, [lang])
  useEffect(() => {
    if (tab === 'diario') diarioRef.current?.closest('.hud-win-b')?.scrollTo({ top: 0 })
  }, [storyId, tab, listaLocal])
  useEffect(() => {
    db.idle().then(loadBonds).then(w0 => {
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
    for (const l of ['de', 'fr']) readEvents(l, 'roleplay_turn').then(ev => setEvs(m => ({ ...m, [l]: mergeEvents(ev, m[l] || []) }))).catch(() => {})
  }, [])
  const states = useMemo(() => Object.fromEntries(Object.entries(evs).map(([l, ev]) => [l, unitStates(ev)])), [evs])
  const statesOf = (l: string) => states[l] || new Map<string, UnitState>()
  const playDiary = (id: string) => {
    if (MISSOES.some(m => m.id === id && m.lingua !== lang)) return
    setListaLocal(false)
    if (storyOf(id, level)?.visita) { setVisitId(id); return }
    setStoryId(id); setMsg(null); setHint(null); setOpen(null); setMostrarMissoes(false)
  }

  const diretor = useSessaoDiretor({
    recursos: inv && bonds ? { inv: inv, skills, bonds, prov } : null,
    classe, minuto: minutoJogo, nivel: levelOf(lang), superficie: lang === 'de' && (tab === 'cidade' || tab === 'aventuras') ? tab : null,
    onBusy: setDiretorBusy,
    onRecursos: r => {
      setInv(r.inv); skillsRef.current = r.skills; setSkills(r.skills); setBonds(r.bonds); setProv(r.prov)
      announceCompanions(r.bonds); window.dispatchEvent(new CustomEvent('idiomas:rpg-skills', { detail: r.skills }))
    },
    onEventos: eventos => setEvs(m => {
      const out = { ...m }
      for (const e of eventos) out[e.lang] = mergeEvents(out[e.lang] || [], [e])
      return out
    }),
  })

  if (visit?.visita) {
    const leave = () => setVisitId(null)
    const View = visit.visita.View
    return <Suspense fallback={<GameWindow title={visit.def.titulo} icon="scroll" onClose={leave}><p>Abrindo o capítulo…</p></GameWindow>}>
      <View story={visit} level={level} skills={ctx.skills} onLeave={leave} onProgress={done => arcos.passo(visit.id, done)} onLembrar={(n, f) => { if (bonds) commitBonds(lembrar(bonds, n, f)) }} onPraticar={e => praticarEdge(visit.def.id, e)} />
    </Suspense>
  }

  // ao trocar de história, o progresso dela chega um instante depois: até lá, nada de usar o run da anterior
  if (!inv || !run || !registro.hist || (missao && !bonds)) return <GameWindow title="Aventura" icon="scroll" onClose={onClose}>
    {saveError ? <div className="grid gap-2"><p className="text-muted">Não foi possível carregar a bolsa e a memória.</p><button className="btn sm" onClick={() => setRetrySave(n => n + 1)}>Tentar novamente</button></div> : <p className="text-muted">Abrindo o diário…</p>}
  </GameWindow>
  const node = nodeOf(def, run.no)
  const lanterna = def.id === LANTERNA_CAP1 || def.id === LANTERNA_CAP2
  const scene = def.id === LANTERNA_CAP2 && node.id === 'reencontro'
    ? cenaDaVolta(level, inv, prov, bonds, today())
    : story.sceneFor?.(node.id)
  const commit = (inv2: Inventory, run2: Run) => {
    setRuns(rs => ({ ...rs, [def.id]: run2 })); setInv(inv2); saveAdventure(def, inv2, run2)
    if (missao) db.flushDelayed()
  }

  const go = (edgeId: string, extra?: TentativaMissao) => {
    const r = step(def, PILOT_CATALOG, run, inv, edgeId, ctx)
    if (r.ok === false) { setMsg(r.motivo); return false }
    const e0 = nodeOf(def, run.no).saidas.find(x => x.id === edgeId)!
    const subiu = praticarEdge(def.id, e0)
    if (subiu.length) setTimeout(() => setMsg(m => `${m ? m + ' · ' : ''}${subiu.join(' ')}`), 0)
    const origem = { quando: today(), lugar: node.lugar, regiao: node.regiao, quest: def.id, titulo: def.titulo, evento: e0.evento, com: e0.npc }
    const pv = registrar(prov, inv, r.inv, PILOT_CATALOG, origem)
    if (pv !== prov) { setProv(pv); saveProvenance(pv) }
    // memória da passagem e conclusão do capítulo numa atualização só: a segunda não pode partir do estado antigo
    let w2 = bonds
    if (e0.lembra && w2) w2 = lembrar(w2, e0.lembra.npc, e0.lembra.fato, lanterna ? today() : undefined)
    if (r.evidencia) {
      const tentativas = extra?.tentativas ?? 1
      const independente = r.evidencia.tipo === 'independente' && tentativas === 1
      const e = missao?.lingua === 'fr'
        ? registrarEvidenciaLocal(def.id, r.evidencia, extra)
        : logEvent({
          kind: 'roleplay_turn', result: 'done', modality: MOD[r.evidencia.modalidade] || 'read', src: 'rpg',
          item: `${def.id}/${r.evidencia.edge.replace(/-ajuda$/, '')}`, hints: independente ? 0 : 1,
          meta: { rpg: def.id, tipo: independente ? 'independente' : 'assistida', tentativas, unidades: (extra?.unidades || []).join(',') },
        }, r.evidencia.lingua)
      if (e) setEvs(m => ({ ...m, [e.lang]: [...(m[e.lang] || []), e] }))
      if (missao) void flushEvents().catch(() => {})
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
    // A fala de consequência é canônica em bonds (Pessoas). Quando a ficha da
    // #425 estiver presente, o mesmo favor aparece também nos encontros da Cidade/3D.
    if (missao?.lingua === 'fr' && r.run.terminada && e0.lembra) {
      const { npc, fato } = e0.lembra
      if (moradorPorId(npc, lang)) {
        const descricao = MEMORIA_MUNDO[npc]?.[fato]?.pt || missao.finais[r.run.no]
        void loadMemoria(lang).then(m => saveMemoria(lang, registrarFavor(m, npc, { id: fato, descricao }, today()))).catch(() => {})
      }
    }
    if (r.inv !== inv) registro.registrar(inv, r.inv, { ...origem, acao: e0.acao === 'comprar' ? 'comprar' : e0.acao === 'trocar' ? 'trocar' : e0.acao === 'entregar' ? 'entregar' : e0.tomar || e0.montar ? 'usar' : 'obter' }, pv)
    // O nó e a posse devem sobreviver à recarga logo após a passagem.
    db.flushDelayed()
    return true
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
  const momento = momentoCurado({ quest: def.id, no: node.id })
  const visible = opts.filter(o => o.edge.id !== momento?.rotas.recuperacao).filter(o => !(o.edge.assistida && opts.some(x => x.edge.id === o.edge.id.replace(/-ajuda$/, ''))))
    .filter(o => {
      if (!lanterna) return true
      // Sommer já lembra da escolha; não faça o jogador recontar o que a cena sabe.
      // Os nós antigos permanecem no pack para retomar saves e as rotas do motor.
      if (node.id === 'reencontro') return o.edge.id === 'lanterna-reencontro-neutro'
      // As vias alternativas continuam disponíveis quando o atendimento não dá.
      const principal = o.edge.id === 'lanterna-pacote' ? 'lanterna-virar'
        : o.edge.id === 'lanterna-copia-arquivo' ? 'lanterna-ir-arquivo' : null
      return !principal || !opts.some(x => x.edge.id === principal && !x.bloqueio)
    })
  if (lanterna && node.id === 'arquivo') {
    // Propor uma hipótese é curiosidade, não um exercício obrigatório.
    visible.sort((a, b) => Number(b.edge.id === 'lanterna-voltar') - Number(a.edge.id === 'lanterna-voltar'))
  }
  const col = story.colecao && progress(inv, story.colecao)
  const euros = count(inv, 'euro')
  // Nos capítulos de prosa, o Diário é uma cena, não uma lista de todas as outras missões acima
  // dela. Os outros fios continuam a um toque e o gancho deste arco fica à vista ao concluir.
  const fioDoArco = (titulo: string) => !!story.arco && titulo.startsWith(story.arco.arc.titulo + ' · ')
  const cartoesMissoes = <Missoes lang={lang} runs={runs} inv={inv} expanded={mostrarMissoes} onToggle={() => setMostrarMissoes(v => !v)} onPlay={playDiary} />
  const outrasHistorias = (
    <>
      <div className="flex flex-wrap gap-2">
        {HISTORIAS.filter(h => (h.id !== TRAVESSIA_ID || lang === 'de' || lang === 'fr') && !MISSOES.some(m => m.id === h.id) && !arcos.fios.some(f => f.quest === h.id)).map(h => <button key={h.id} className="btn sm" aria-pressed={storyId === h.id} onClick={() => playDiary(h.id)}>{h.nome}</button>)}
        {(story.vinculo || story.arco) && <span className="text-[13px] text-muted self-center">Capítulo: {def.titulo}</span>}
      </div>
      <Threads fios={scene && run.terminada ? arcos.fios.filter(f => !fioDoArco(f.titulo)) : arcos.fios} atual={storyId} onPlay={playDiary} />
    </>
  )
  const listaDiario = <>{cartoesMissoes}{outrasHistorias}</>
  const tituloCena = scene && story.arco?.arc.capitulos.find(c => c.quest === def.id)?.titulo

  const conteudoDiario = def.id === TRAVESSIA_ID ? <div className="card p-4 grid gap-2"><b>{run.terminada ? 'Encomenda concluída' : 'A encomenda das mirabelas'}</b><p>{node.objetivo}</p>{!run.terminada && <p className="text-sm text-muted">Esta encomenda acontece nos lugares do Mundo (beta). Caminhe até a banca, viaje pela estrada, pelo atlas ou de trem e converse no destino.</p>}</div> : (<>
    {scene && <CenaNarrativa key={def.id + '/' + node.id} cena={scene} fonte={[LANTERNA_CAP1, LANTERNA_CAP2].includes(def.id) ? def.id + '/' + node.id : undefined} />}
    {def.id === LANTERNA_CAP1 && ['gravacao', 'recibo', 'fim_casa', 'fim_oficina'].includes(node.id) && (count(inv, LANTERNA_ID) > 0 || count(inv, FOTO_ID) > 0) &&
      <button className="btn ghost justify-self-start" onClick={() => { setInspecionar(count(inv, LANTERNA_ID) > 0 ? LANTERNA_ID : FOTO_ID); setTab('bolsa') }}><Icon n="bag" size={18} /> Inspecionar a lembrança na Bolsa</button>}
    {run.terminada ? (
      <div className="card p-4">
        <p className="display text-[20px] mb-1">{story.vinculo || story.arco ? 'Capítulo concluído' : 'Missão concluída'}</p>
        <p className="text-muted">{node.objetivo}</p>
        {missao && <p className="mt-2 text-[13.5px]"><b>Caminho concluído:</b> {missao.finais[run.no]}</p>}
        <p className="mt-2 text-[13.5px]">{story.fim}</p>
      </div>
    ) : (
      <>
        {(!lanterna || !scene) && <p className="text-[16px]">{!scene && <b>Objetivo: </b>}{node.objetivo}</p>}
        {missao?.falhas[run.no] && <ContratempoMissao falha={missao.falhas[run.no]} />}
        {msg && <p className="text-[14px] rounded-lg px-3 py-2" style={{ background: 'var(--soft, #f4efe6)' }}>{msg}</p>}
        {hint && <p className="text-[14px] rounded-lg px-3 py-2 border"><b>Ajuda {hint.nivel}/5:</b> {hint.texto}</p>}
        <div className="grid gap-2">
          {visible.map(({ edge, bloqueio }, i) => (
            <button key={edge.id} className={'btn text-left justify-start' + (lanterna && i === 0 && !bloqueio && !['escolha', 'pergunta', 'pista', 'resposta', 'segredo'].includes(node.id) ? ' y' : '')} style={{ whiteSpace: 'normal', paddingBlock: 8 }} disabled={!!bloqueio} title={bloqueio || undefined}
              onClick={() => { setMsg(null); if (lineFor(edge.id) && edge.desafio) setOpen(edge); else go(edge.id) }}>
              <Icon n={edge.viagem ? 'map' : edge.desafio?.modalidade === 'ouvir' ? 'ear' : edge.desafio?.modalidade === 'falar' ? 'chat' : edge.desafio ? 'book' : edge.dar || edge.montar ? 'bag' : edge.acao === 'perguntar' ? 'chat' : edge.acao === 'ouvir' ? 'ear' : edge.acao === 'ler' ? 'book' : 'door'} className="shrink-0" size={18} />
              <span className="min-w-0">{edge.texto}{!lanterna && edge.npc && PILOT_NPCS[edge.npc] ? <span className="block text-[12.5px] opacity-80">{PILOT_NPCS[edge.npc].nome}{paradeiroCurto(edge.npc, minutoJogo)}</span> : null}
                {bloqueio && <span className="block text-[12.5px] opacity-80">{bloqueio}</span>}</span>
            </button>
          ))}
        </div>
        {lanterna ? (
          <details className="text-[13px] text-muted">
            <summary className="cursor-pointer">Opções do Diário</summary>
            <div className="grid gap-2 mt-2">
              {!['pergunta', 'pista', 'resposta'].includes(node.id) && <button className="btn sm justify-self-start" onClick={() => { const h = nextHelp(def, run); setHint({ nivel: h.nivel, texto: h.texto }); commit(inv, h.run) }}>Pedir ajuda</button>}
              {run.checkpoint !== run.no && <button className="btn sm ghost justify-self-start" onClick={() => { setHint(null); commit(inv, restaurar(run)) }}>Voltar ao último ponto seguro</button>}
              <button className="text-[12.5px] underline justify-self-start" onClick={() => { setHint(null); commit(inv, abandonar(def, run)) }}>Recomeçar esta história do início (itens e descobertas ficam)</button>
            </div>
          </details>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 pt-1">
              <button className="btn sm" onClick={() => { const h = nextHelp(def, run); setHint({ nivel: h.nivel, texto: h.texto }); commit(inv, h.run) }}>Pedir ajuda</button>
              {run.checkpoint !== run.no && <button className="btn sm ghost" onClick={() => { setHint(null); commit(inv, restaurar(run)) }}>Voltar ao último ponto seguro</button>}
            </div>
            <button className="text-[12.5px] text-muted underline justify-self-start" onClick={() => { setHint(null); commit(inv, abandonar(def, run)) }}>Recomeçar esta história do início (itens e descobertas ficam)</button>
          </>
        )}
      </>
    )}
  </>)

  const tabTitulo: Record<Tab, string> = { aventuras: 'Aventura', diario: listaLocal ? 'Diário da Aventura' : tituloCena || def.titulo, cidade: 'Cidade', pessoas: 'Pessoas', bolsa: 'Bolsa', casa: 'Casa', caderno: 'Aprendi', oficio: 'Ofício' }
  return (
    <GameWindow title={tabTitulo[tab]} icon="scroll" wide onClose={() => { if (!diretorBusy && npcBusy !== true) onClose() }}
      sub={tab === 'aventuras' ? 'Freiburg · Diário de Aventuras' : tab === 'cidade' ? 'Freiburg · encontros e calendário' : tab === 'pessoas' ? 'Relações e lembranças' : tab === 'caderno' ? 'Conhecimento e prática' : tab === 'diario' ? listaLocal ? 'Saint-Claire · francês' : run.terminada ? 'Concluída' : lanterna ? node.lugar : `${REGION[node.regiao] || node.regiao} · ${LUGARES_SAINT_CLAIRE[node.lugar] || LUGARES[node.lugar]?.nome || node.lugar}` : undefined}
      actions={<span className="text-[13px] tabular-nums whitespace-nowrap" title="Carteira">€ {euros}</span>}>
      <div className="seg rola mb-3 rpg-tabbar aventura-tabs" role="group" aria-label="Abas da Aventura" style={{ overflowX: 'auto', whiteSpace: 'nowrap', maxWidth: '100%', display: 'flex' }}>
        {lang === 'de' && <button style={{ flex: '0 0 auto' }} disabled={diretorBusy || !!npcBusy} aria-pressed={tab === 'aventuras'} onClick={() => { setFoco(null); setTab('aventuras') }}>Aventuras</button>}
        <button style={{ flex: '0 0 auto' }} disabled={diretorBusy || !!npcBusy} aria-pressed={tab === 'diario'} onClick={() => setTab('diario')}>Diário</button>
        <button style={{ flex: '0 0 auto' }} disabled={diretorBusy || !!npcBusy} aria-pressed={tab === 'cidade'} onClick={() => setTab('cidade')}>Cidade</button>
        <button style={{ flex: '0 0 auto' }} disabled={diretorBusy || !!npcBusy} aria-pressed={tab === 'pessoas'} onClick={() => setTab('pessoas')}>Pessoas{bonds && convites(BONDS, bonds).length ? ' ·' : ''}</button>
        <button style={{ flex: '0 0 auto' }} disabled={diretorBusy || !!npcBusy} aria-pressed={tab === 'bolsa'} onClick={() => { setInspecionar(undefined); setTab('bolsa') }}>Bolsa</button>
        <button style={{ flex: '0 0 auto' }} disabled={diretorBusy || !!npcBusy} aria-pressed={tab === 'casa'} onClick={() => setTab('casa')}>Casa</button>
        <button style={{ flex: '0 0 auto' }} disabled={diretorBusy || !!npcBusy} aria-pressed={tab === 'oficio'} onClick={() => setTab('oficio')}>Ofício</button>
        <button style={{ flex: '0 0 auto' }} disabled={diretorBusy || !!npcBusy} aria-pressed={tab === 'caderno'} onClick={() => setTab('caderno')}>Aprendi</button>
      </div>

      {tab === 'aventuras' ? lang !== 'de' ? <p className="text-muted">O Diário de Aventuras está disponível na Freiburg do alemão.</p> : bonds ? (
        <Aventuras recursos={{ inv, skills, bonds, prov }} ctx={ctx} minuto={minutoJogo} statesOf={statesOf} diretor={diretor} foco={foco} />
      ) : <p className="text-muted">Abrindo o Diário de Aventuras…</p> : tab === 'cidade' ? <City
        lang={lang} inv={inv} onInv={setInv} onBusy={setNpcBusy}
        diretor={lang === 'de' ? diretor : undefined}
        onAventura={id => { setFoco(id); setTab('aventuras') }}
        onPlay={id => { playDiary(id); setTab('diario') }} /> : tab === 'oficio' ? <BancadaTab inv={inv} skills={skills} prov={prov} onInv={i2 => commit(i2, run)}
        onSkills={commitSkills} onProv={p2 => { setProv(p2); saveProvenance(p2) }} /> : tab === 'bolsa' ? <Bag registro={registro} inspecionar={inspecionar} onDireta={() => { onClose(); goView('cards') }} inv={inv} prov={prov} skills={skills} onLembrar={(n, f) => { if (bonds) commitBonds(lembrar(bonds, n, f)) }} onChange={(i, p, k) => { commit(i, run); if (p !== prov) { setProv(p); saveProvenance(p) } if (k !== skills) commitSkills(k) }} /> : tab === 'caderno' ? <div className="grid gap-5"><Almanaque lingua={lang} nivel={app.global.langs[lang]?.level || 'A0'} /><Notebook statesOf={statesOf} /></div> : tab === 'casa' ? <Home registro={registro} inv={inv} prov={prov} skills={skills} runLanterna={runs[LANTERNA_CAP2]} onInv={i => commit(i, run)} onLembrar={(n, f) => { if (bonds) commitBonds(lembrar(bonds, n, f)) }} /> : tab === 'pessoas' ? (
        <Neighbors w={bonds} greet={greet} current={storyId} lang={lang} inv={inv} prov={prov} onDireta={() => { onClose(); goView('cards') }}
          onPlay={id => { playDiary(id); setTab('diario') }}
          onChange={commitBonds} />
      ) : listaLocal ? (
        <div className="grid gap-3 min-w-0" ref={diarioRef}>
          {cartoesMissoes}
          <details className="border rounded-lg p-3">
            <summary className="text-[13.5px] cursor-pointer">Outras histórias e fios do Diário</summary>
            <div className="grid gap-3 mt-3">{outrasHistorias}</div>
          </details>
        </div>
      ) : open && lineFor(open.id) ? (
        <Challenge key={open.id} edge={open} line={lineFor(open.id)!} states={statesOf(lineFor(open.id)!.lingua)} hasHelp={opts.some(o => o.edge.id === open.id + '-ajuda' && !o.bloqueio)} helpLevel={run.ajuda[run.no] || 0}
          missionHelp={missao?.lingua === 'fr' && node.ajuda ? {
            text: node.ajuda[(run.ajuda[run.no] || 1) - 1],
            next: () => { const h = nextHelp(def, run); commit(inv, markEdgeAssisted(h.run, open.id)) },
          } : undefined}
          priorAssisted={edgeAssisted(run, open.id)} priorErrors={edgeErrors(run, open.id)}
          onAssist={() => { const next = markEdgeAssisted(run, open.id); if (next !== run) commit(inv, next) }}
          onWrong={() => commit(inv, markEdgeError(run, open.id))}
          onDone={(assisted, tentativas, unidades, formato) => go(resolveChallengeEdge(open.id, assisted, tentativas, opts.some(o => o.edge.id === open.id + '-ajuda')), { tentativas, unidades, formato })}
          onBack={() => setOpen(null)} />
      ) : (
        <div className="grid gap-3 min-w-0" ref={diarioRef}>
          {missao ? (
            <div className="grid gap-2">
              <button className="btn sm ghost justify-self-start" onClick={() => {
                if (lang === 'fr') { setListaLocal(true); setOpen(null); setHint(null); setMsg(null) }
                else playDiary(PILOT_ID)
                setMostrarMissoes(true)
              }}>← {tituloMissoes(lang)}</button>
              <p className="text-[13px] text-muted">{missao.tipo} · {missao.nome}</p>
            </div>
          ) : !scene && listaDiario}
          {tituloCena && <p className="text-[13px] text-muted">{story.arco!.arc.titulo}{lanterna && node.id === 'porta' && ' · história fictícia'}</p>}
          {WORLD_EVENTS.filter(e => e.regiao === node.regiao && (scene ? [node] : def.nos).some(n => n.saidas.some(x => x.evento === e.id))).map(e => eventos.includes(e.id)
            ? <p key={e.id} className="text-[13px] rounded-lg px-3 py-2 border"><b>{e.de}</b> na cidade{reprises.includes(e.id) ? ' (reprise)' : ''}: {e.muda.join(', ')}.</p>
            : <button key={e.id} className="btn sm ghost justify-self-start" onClick={() => setReprises(r => [...r, e.id])}>Visitar o {e.nome} em reprise</button>)}
          {momento && !run.terminada
            ? <ReencontroHistoria key={lang + '/' + momento.id} lang={lang} momento={momento} inv={inv} prov={prov}
                onRota={go} onDireta={() => { onClose(); goView('cards') }}>{conteudoDiario}</ReencontroHistoria>
            : conteudoDiario}
          {scene && run.terminada && <Threads fios={arcos.fios.filter(f => fioDoArco(f.titulo))} atual={storyId} onPlay={playDiary} />}
          {col && story.colecao && <p className="text-[12.5px] text-muted">Mapa: {col.tem.length}/{story.colecao.pecas.length} peças{col.faltam[0] && !run.terminada ? ` · próxima pista: ${col.faltam[0].pista}` : ''}</p>}
          {scene && <details className="border rounded-lg p-3">
            <summary className="text-[13.5px] cursor-pointer">Outras histórias e fios do Diário</summary>
            <div className="grid gap-3 mt-3">{listaDiario}</div>
          </details>}
        </div>
      )}
    </GameWindow>
  )
}

// Fala ou documento da história, não pergunta de exercício. Voz, tradução e palavras tocáveis
// reaproveitam as mesmas ferramentas do Diário, mas ler/ouvir a cena não emite roleplay_turn.
function CenaNarrativa({ cena, fonte }: { cena: StoryScene; fonte?: string }) {
  const cefr = app.global.langs[cena.lingua]?.level
  const [traducao, setTraducao] = useState(!/^[BC]/.test(cefr || ''))
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    ref.current?.closest('.hud-win-b')?.scrollTo({ top: 0 })
    if (fonte && cena.lingua === app.global.current) {
      const formas = tokenize(cena.fala, cena.lingua).filter(t => t.word).map(t => norm(t.t))
      // A inscrição é uma expressão inteira; conta também como exposição à expressão
      // quando ela realmente aparece (não só às palavras isoladas que a compõem).
      for (const t of LANTERNA_TERMOS) if (t.lingua === cena.lingua && cena.fala.toLowerCase().includes(t.forma.toLowerCase())) formas.push(norm(t.lema))
      const ev = encounterEvent(formas, {
        src: 'rpg:diario', item: fonte, modality: 'read',
        meta: { npc: cena.npc || '', tipo: 'exposicao', independente: false, contexto: fonte },
      })
      if (ev) logEvent(ev, cena.lingua)
    }
  }, [])
  return (
    <section ref={ref} aria-label="Cena da história" className="card p-3 grid gap-2">
      <p className="text-[13px] text-muted italic">{cena.contexto}</p>
      {cena.npc && <p className="font-semibold text-[13.5px]">{PILOT_NPCS[cena.npc]?.nome}</p>}
      <div style={{ whiteSpace: 'pre-line' }}>
        {cena.lingua === app.global.current
          ? <TapText text={cena.fala} glossFor={glossForLine(cena.lingua, cena.fala) as any} className="text-[17px] leading-snug" />
          : <p className="text-[17px] leading-snug" lang={cena.lingua}>{cena.fala}</p>}
      </div>
      {traducao && <p className="text-[13.5px] text-muted whitespace-pre-line">{cena.glosa}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn sm" onClick={() => speak([{ text: cena.fala, voice: cena.npc ? `npc:${cena.npc}` : undefined, language: cena.lingua }], cena.lingua).catch(() => {})}><Icon n="sound" size={16} /> Ouvir</button>
        <button className="btn sm ghost" aria-expanded={traducao} onClick={() => setTraducao(t => !t)}>{traducao ? 'Ocultar tradução' : 'Mostrar tradução'}</button>
      </div>
    </section>
  )
}
