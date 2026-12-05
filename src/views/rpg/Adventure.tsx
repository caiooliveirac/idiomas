// Janela "Aventura" (RPG-08/16/17/22/23/24, D-91): joga a missão-piloto e os capítulos dos vínculos
// (a vizinha Frau Keller e a cachorra Luna) dentro do modo Jogar.
// Diário com o objetivo, ações do lugar (com o motivo quando uma não dá), desafio com fala real na língua do
// lugar, ajuda escalonada, inventário, carteira e coleção com pistas. As regras moram em src/lib/rpg/;
// esta tela só desenha e salva. A evidência vai para o log W01 como roleplay_turn 'done' (zero XP, D-91).
import { useEffect, useMemo, useRef, useState } from 'react'
import { GameWindow } from '../world3d/hud/Hud'
import { Icon } from '../world3d/hud/icons'
import { app } from '../../state'
import * as db from '../../lib/store'
import { logEvent, mergeEvents, readEvents, type LearningEvent, type Modality } from '../../lib/events'
import { unitStates, type UnitState } from '../../lib/rpg/curriculum'
import { count, type Inventory } from '../../lib/rpg/items'
import { progress } from '../../lib/rpg/collections'
import { abandonar, ajuda as nextHelp, nodeOf, options, restaurar, step, type Edge, type Run } from '../../lib/rpg/quest'
import { levelForCefr } from '../../lib/rpg/pilotLines'
import { loadAdventure, loadBonds, loadProvenance, loadRun, loadSkills, saveAdventure, saveBonds, saveProvenance, saveSkills } from '../../lib/rpg/save'
import { NIVEIS, SKILLS, nivel, praticar, proximo, type SkillLog, efetivos } from '../../lib/rpg/skills'
import { bonusClasse, type Classe } from '../../lib/rpg/classes'
import { loadClasse } from '../../lib/rpg/bancadaSave'
import { eventName, worldNow, WORLD_EVENTS } from '../../lib/rpg/calendar'
import { ondeEsta } from '../../lib/rpg/routines'
import { registrar, type Provenance } from '../../lib/rpg/provenance'
import { lembrar } from '../../lib/rpg/bonds'
import { BONDS, FATOS_MUNDO as FATOS, HISTORIAS, PILOT_ID, VISITANTES_MUNDO as VISITANTES, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../../lib/rpg/stories'
import { Notebook } from './tabs/Notebook'
import { Almanaque } from './tabs/Almanaque'
import { Challenge } from './Challenge'
import { useSessaoDiretor } from './useSessaoDiretor'
import { Aventuras } from './tabs/Aventuras'
import { Bag } from './tabs/Bag'
import { Neighbors } from './tabs/Neighbors'
import { Home } from './tabs/Home'
import { City } from './tabs/City'
import { BancadaTab } from './tabs/Bancada'
import { Threads, useArcos } from './Threads'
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

type Tab = 'aventuras' | 'diario' | 'cidade' | 'pessoas' | 'bolsa' | 'casa' | 'caderno' | 'oficio'
// o HUD pede uma aba ao abrir a Aventura (window 'idiomas:rpg-abrir', detail {aba}); a janela pode montar depois
let pedida: Tab | null = null
let pedidaInstancia: string | null = null
if (typeof window !== 'undefined') window.addEventListener('idiomas:rpg-abrir', e => { const detail = (e as CustomEvent).detail; const a = detail?.aba; pedidaInstancia = typeof detail?.aventura === 'string' ? detail.aventura : null; if (a === 'vizinhos') pedida = 'pessoas'; else if (['aventuras', 'diario', 'cidade', 'pessoas', 'bolsa', 'casa', 'caderno', 'oficio'].includes(a)) pedida = a })

export function Adventure({ lang, onClose }: { lang: string; onClose: () => void }) {
  const [storyId, setStoryId] = useState(PILOT_ID)
  const story = useMemo(() => storyOf(storyId, levelOf('de')) || storyOf(PILOT_ID, levelOf('de'))!, [storyId])
  const def = story.def
  const lineFor = story.lineFor
  const [st, setSt] = useState<{ inv: Inventory; run: Run } | null>(null)
  const [bonds, setBonds] = useState<BondWorld | null>(null)
  const [greet, setGreet] = useState<Record<string, Greeting>>({})
  const [tab, setTab] = useState<Tab>(() => { const t = pedida || (lang === 'de' ? 'aventuras' : 'diario'); pedida = null; return t })
  const [diretorBusy, setDiretorBusy] = useState(false)
  const [foco, setFoco] = useState<string | null>(() => { const id = pedidaInstancia; pedidaInstancia = null; return id })
  useEffect(() => {
    const abrir = () => { if (pedida && !diretorBusy) { setTab(pedida); setFoco(pedidaInstancia); pedida = null; pedidaInstancia = null } }
    addEventListener('idiomas:rpg-abrir', abrir)
    return () => removeEventListener('idiomas:rpg-abrir', abrir)
  }, [diretorBusy])
  const [skills, setSkills] = useState<SkillLog>({})
  // toda gravação de skill avisa o HUD (useOficio) para o nível do ofício não ficar velho
  const gravarSkills = (k: SkillLog) => { setSkills(k); saveSkills(k); window.dispatchEvent(new CustomEvent('idiomas:rpg-skills', { detail: k })) }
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
  const ctx = useMemo(() => ({ eventos, skills: efetivos(skills, st?.inv.items, classe ? bonusClasse(classe, skills) : {}), companheiros, ausentes: Object.entries(VISITANTES).filter(([, ev]) => !eventos.includes(ev)).map(([npc]) => npc) }), [eventos, skills, st?.inv, classe, companheiros])
  const [hint, setHint] = useState<{ nivel: number; texto: string } | null>(null)
  const [open, setOpen] = useState<Edge | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  // domínio por unidade, por língua: o log lido ao abrir mais o que se faz nesta sessão, pela mesma regra
  // de unitStates (dois dias diferentes sem ajuda), para o crescimento A0→B1 valer já durante o jogo
  const [evs, setEvs] = useState<Record<string, LearningEvent[]>>({})
  // skills e procedência chegam junto com o inventário: nenhuma ação roda antes, para não salvar por cima
  // de um registro ainda não lido
  useEffect(() => {
    db.flushDelayed()
    db.idle().then(() => Promise.all([loadAdventure(def), loadSkills(), loadProvenance()])).then(([x, sk, pv]) => { setSkills(sk); setProv(pv); setSt({ inv: x.inv, run: x.run }) })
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

  const diretor = useSessaoDiretor({
    recursos: st && bonds ? { inv: st.inv, skills, bonds, prov } : null,
    classe, minuto, nivel: levelOf(lang), superficie: lang === 'de' && (tab === 'cidade' || tab === 'aventuras') ? tab : null,
    onBusy: setDiretorBusy,
    onRecursos: r => {
      setSt(s => s && { ...s, inv: r.inv }); setSkills(r.skills); setBonds(r.bonds); setProv(r.prov)
      announceCompanions(r.bonds); window.dispatchEvent(new CustomEvent('idiomas:rpg-skills', { detail: r.skills }))
    },
    onEventos: eventos => setEvs(m => {
      const out = { ...m }
      for (const e of eventos) out[e.lang] = mergeEvents(out[e.lang] || [], [e])
      return out
    }),
  })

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
      gravarSkills(sk)
      if (subiu.length) setTimeout(() => setMsg(m => `${m ? m + ' · ' : ''}${subiu.map(x => `${x.nome} subiu para ${nivel(sk, x.id)}.`).join(' ')}`), 0)
    }
    const pv = registrar(prov, inv, r.inv, PILOT_CATALOG, { quando: today(), lugar: nodeOf(def, run.no).lugar, regiao: nodeOf(def, run.no).regiao, quest: def.id, titulo: def.titulo, evento: e0.evento, com: e0.npc })
    if (pv !== prov) { setProv(pv); saveProvenance(pv) }
    // memória da passagem e conclusão do capítulo numa atualização só: a segunda não pode partir do estado antigo
    let w2 = bonds
    if (e0.lembra && w2) w2 = lembrar(w2, e0.lembra.npc, e0.lembra.fato)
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
    arcos.passo(def.id, r.run.terminada)
    if (r.run.terminada && story.vinculo && w2) {
      w2 = concluir(w2, story.vinculo.bond, story.vinculo.capitulo)
      setGreet(g => ({ ...g, [story.vinculo!.bond.id]: 'depois-capitulo' }))
    }
    if (w2 && w2 !== bonds) commitBonds(w2)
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
    <GameWindow title={tab === 'aventuras' ? 'Aventura' : tab === 'cidade' ? 'Cidade' : tab === 'pessoas' ? 'Pessoas' : tab === 'caderno' ? 'Aprendi' : def.titulo} icon="scroll" wide onClose={() => { if (!diretorBusy) onClose() }}
      sub={tab === 'aventuras' ? 'Freiburg · Diário de Aventuras' : tab === 'cidade' ? 'Freiburg · encontros e calendário' : tab === 'pessoas' ? 'Relações e lembranças' : tab === 'caderno' ? 'Conhecimento e prática' : run.terminada ? 'Concluída' : `${REGION[node.regiao] || node.regiao} · ${node.lugar}`}
      actions={<span className="text-[13px] tabular-nums" title="Carteira">€ {euros}</span>}>
      <div className="seg mb-3 aventura-tabs" style={{ overflowX: 'auto', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        {lang === 'de' && <button disabled={diretorBusy} aria-pressed={tab === 'aventuras'} onClick={() => { setFoco(null); setTab('aventuras') }}>Aventuras</button>}
        <button disabled={diretorBusy} aria-pressed={tab === 'diario'} onClick={() => setTab('diario')}>Diário</button>
        <button disabled={diretorBusy} aria-pressed={tab === 'cidade'} onClick={() => setTab('cidade')}>Cidade</button>
        <button disabled={diretorBusy} aria-pressed={tab === 'pessoas'} onClick={() => setTab('pessoas')}>Pessoas{bonds && convites(BONDS, bonds).length ? ' ·' : ''}</button>
        <button disabled={diretorBusy} aria-pressed={tab === 'bolsa'} onClick={() => setTab('bolsa')}>Bolsa</button>
        <button disabled={diretorBusy} aria-pressed={tab === 'casa'} onClick={() => setTab('casa')}>Casa</button>
        <button disabled={diretorBusy} aria-pressed={tab === 'oficio'} onClick={() => setTab('oficio')}>Ofício</button>
        <button disabled={diretorBusy} aria-pressed={tab === 'caderno'} onClick={() => setTab('caderno')}>Aprendi</button>
      </div>

      {tab === 'aventuras' ? lang !== 'de' ? <p className="text-muted">O Diário de Aventuras está disponível na Freiburg do alemão.</p> : bonds ? (
        <Aventuras recursos={{ inv, skills, bonds, prov }} ctx={ctx} minuto={minuto} statesOf={statesOf} diretor={diretor} foco={foco} />
      ) : <p className="text-muted">Abrindo o Diário de Aventuras…</p> : tab === 'cidade' ? <City
        diretor={lang === 'de' ? diretor : undefined}
        onAventura={id => { setFoco(id); setTab('aventuras') }}
        onPlay={id => { setStoryId(id); setTab('diario'); setMsg(null); setHint(null); setOpen(null) }} /> : tab === 'oficio' ? <BancadaTab inv={inv} skills={skills} prov={prov} onInv={i2 => commit(i2, run)}
        onSkills={s2 => { gravarSkills(s2) }} onProv={p2 => { setProv(p2); saveProvenance(p2) }} /> : tab === 'bolsa' ? <Bag inv={inv} prov={prov} skills={skills} onLembrar={(n, f) => { if (bonds) commitBonds(lembrar(bonds, n, f)) }} onChange={(i, p, k) => { commit(i, run); if (p !== prov) { setProv(p); saveProvenance(p) } if (k !== skills) gravarSkills(k) }} /> : tab === 'caderno' ? <div className="grid gap-5"><Almanaque lingua={lang} nivel={app.global.langs[lang]?.level || 'A0'} /><Notebook statesOf={statesOf} /></div> : tab === 'casa' ? <Home inv={inv} prov={prov} skills={skills} onInv={i => commit(i, run)} /> : tab === 'pessoas' ? (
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
            {(story.vinculo || story.arco) && <span className="text-[13px] text-muted self-center">Capítulo: {def.titulo}</span>}
          </div>
          <Threads fios={arcos.fios} atual={storyId} onPlay={id => { setStoryId(id); setMsg(null); setHint(null) }} />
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
                    <span>{edge.texto}{edge.npc && PILOT_NPCS[edge.npc] ? <span className="block text-[12.5px] text-muted">{PILOT_NPCS[edge.npc].nome}{paradeiroCurto(edge.npc, minuto)}</span> : null}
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
