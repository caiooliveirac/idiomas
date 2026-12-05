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
import { STATE_NAME, UNITS, glossForLine, unitById, unitStates, type UnitState } from '../../lib/rpg/curriculum'
import { count, type Inventory } from '../../lib/rpg/items'
import { progress } from '../../lib/rpg/collections'
import { abandonar, ajuda as nextHelp, nodeOf, options, restaurar, step, type Edge, type ChallengeAttempt } from '../../lib/rpg/quest'
import { MAP_COLLECTION } from '../../lib/rpg/pilot'
import { levelFor, levelForCefr, shuffled, type PilotLine } from '../../lib/rpg/pilotLines'
import { loadBonds, saveBonds, type ItemProvenance } from '../../lib/rpg/save'
import { BONDS, PILOT_ID, WORLD_CATALOG, WORLD_NPCS, storyOf } from '../../lib/rpg/stories'
import { acompanhar, concluir, convidar, convites, disponiveis, encontrar, responder, saudacao, tick, type BondWorld, type Greeting } from '../../lib/rpg/bonds'
import { LUNA_GREETINGS } from '../../lib/rpg/luna'
import { FAIR_CATALOG } from '../../lib/rpg/fair'
import { useAdventure } from './useAdventure'

const PILOT_CATALOG = WORLD_CATALOG
const PILOT_NPCS = WORLD_NPCS
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
// avisa o mundo 3D (thread do mundo/HUD) que um companheiro passou a seguir ou deixou de seguir o jogador
const announceCompanions = (w: BondWorld) => window.dispatchEvent(new CustomEvent('idiomas:rpg-companheiros', { detail: BONDS.filter(b => w.bonds[b.id]?.companheiro).map(b => b.id) }))

const REGION: Record<string, string> = { 'de-altstadt': 'Freiburg', 'fr-saint-claire': 'Saint-Claire (França)' }

const levelOf = (lingua: string) => levelForCefr(app.global.langs[lingua]?.level)

export function Adventure({ lang, onClose }: { lang: string; onClose: () => void }) {
  const [storyId, setStoryId] = useState(PILOT_ID)
  const story = useMemo(() => storyOf(storyId, levelOf('de')) || storyOf(PILOT_ID, levelOf('de'))!, [storyId])
  const def = story.def
  const lineFor = story.lineFor
  const { snapshot: st, commit, busy, error, reload } = useAdventure(def)
  const [bondError, setBondError] = useState('')
  const [bonds, setBonds] = useState<BondWorld | null>(null)
  const [greet, setGreet] = useState<Record<string, Greeting>>({})
  const [tab, setTab] = useState<'diario' | 'vizinhos' | 'bolsa' | 'caderno'>('diario')
  const [hint, setHint] = useState<{ nivel: number; texto: string } | null>(null)
  const [open, setOpen] = useState<Edge | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  // domínio por unidade, por língua: o log lido ao abrir mais o que se faz nesta sessão, pela mesma regra
  // de unitStates (dois dias diferentes sem ajuda), para o crescimento A0→B1 valer já durante o jogo
  const [evs, setEvs] = useState<Record<string, LearningEvent[]>>({})
  useEffect(() => {
    loadBonds().then(w0 => {
      const d = today()
      let w = tick(w0, d)
      // a saudação sai do que o NPC lembra antes deste encontro; o convite do dia fica registrado
      setGreet(Object.fromEntries(BONDS.map(b => [b.id, saudacao(w, b.id, d).tipo])))
      for (const c of convites(BONDS, w)) w = convidar(w, c.bond.id, c.capitulo.id)
      for (const b of BONDS) w = encontrar(w, b.id, d)
      return saveBonds(w).then(() => { setBonds(w); announceCompanions(w) })
    }).catch(() => setBondError('Não foi possível abrir os vínculos. Feche e abra o diário para tentar de novo.'))
  }, [])
  const commitBonds = async (w: BondWorld) => {
    try {
      await saveBonds(w)
      setBonds(w); announceCompanions(w); setBondError('')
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
  const { inv, run } = st
  const node = nodeOf(def, run.no)

  const go = async (edgeId: string, extra?: { tentativas: number; unidades: string[]; leu: boolean }) => {
    const r = step(def, PILOT_CATALOG, run, inv, edgeId)
    if (r.ok === false) { setMsg(r.motivo); return }
    // A janela oferece seleção escrita. Só o áudio sem transcrição sustenta uma evidência de escuta.
    if (r.evidencia) {
      r.evidencia.modalidade = r.evidencia.modalidade === 'ouvir' && !extra?.leu ? 'ouvir' : 'ler'
      if ((extra?.tentativas ?? 1) > 1) r.evidencia.tipo = 'assistida'
    }
    if (r.run.attempts) {
      r.run.attempts = { ...r.run.attempts }
      delete r.run.attempts[edgeId.replace(/-ajuda$/, '')]
    }
    if (!await commit(r.inv, r.run, edgeId)) { setOpen(null); return }
    if (r.evidencia) {
      const e = logEvent({
        kind: 'roleplay_turn', result: 'done', modality: r.evidencia.modalidade === 'ouvir' ? 'listen' : 'read', src: 'rpg',
        item: `${def.id}/${r.evidencia.edge.replace(/-ajuda$/, '')}`, hints: r.evidencia.tipo === 'assistida' ? 1 : 0,
        // independente só na 1ª tentativa sem ajuda; errar antes de acertar conta como prática assistida
        meta: { rpg: def.id, formato: 'selecao', tipo: r.evidencia.tipo === 'independente' && (extra?.tentativas ?? 1) === 1 ? 'independente' : 'assistida', tentativas: extra?.tentativas ?? 1, unidades: (extra?.unidades || []).join(',') },
      }, r.evidencia.lingua)
      if (e) setEvs(m => ({ ...m, [e.lang]: [...(m[e.lang] || []), e] }))
    }
    const ganho = Object.entries(r.inv.items).map(([id, n]) => [id, n - count(inv, id)] as const).filter(([, d]) => d > 0)
    setMsg(ganho.length ? 'Você recebeu: ' + ganho.map(([id, d]) => `${d > 1 ? d + '× ' : ''}${PILOT_CATALOG.get(id)?.glosa}`).join(', ') : null)
    setHint(null); setOpen(null)
    if (r.run.terminada && story.vinculo && bonds) {
      await commitBonds(concluir(bonds, story.vinculo.bond, story.vinculo.capitulo))
      setGreet(g => ({ ...g, [story.vinculo!.bond.id]: 'depois-capitulo' }))
    }
  }

  const why = (b: string | null) => b && b.replace(/^falta (\S+)$/, (_, id) => id === 'euro' ? 'dinheiro insuficiente' : `falta ${PILOT_CATALOG.get(id)?.glosa || id}`)
  const opts = options(def, run, inv).map(o => ({ ...o, bloqueio: why(o.bloqueio) }))
  // a passagem "-ajuda" não vira botão próprio: ela é o caminho do desafio quando você pede ajuda
  const visible = opts.filter(o => !(o.edge.assistida && opts.some(x => x.edge.id === o.edge.id.replace(/-ajuda$/, ''))))
  const col = story.colecao && progress(inv, story.colecao)
  const euros = count(inv, 'euro')

  return (
    <GameWindow title={def.titulo} icon="scroll" wide onClose={onClose}
      sub={run.terminada ? 'Concluída' : `${REGION[node.regiao] || node.regiao} · ${node.lugar}`}
      actions={<span className="text-[13px] tabular-nums" title="Carteira">€ {euros}</span>}>
      {error && <p role="alert">{error}</p>}
      {bondError && <p role="alert">{bondError}</p>}
      <fieldset disabled={busy} className="min-w-0">
      <div className="seg mb-3">
        <button aria-pressed={tab === 'diario'} onClick={() => setTab('diario')}>Diário</button>
        <button aria-pressed={tab === 'vizinhos'} onClick={() => setTab('vizinhos')}>Vizinhos{bonds && convites(BONDS, bonds).length ? ' ·' : ''}</button>
        <button aria-pressed={tab === 'bolsa'} onClick={() => setTab('bolsa')}>Bolsa</button>
        <button aria-pressed={tab === 'caderno'} onClick={() => setTab('caderno')}>Aprendi</button>
      </div>

      {tab === 'bolsa' ? <Bag inv={inv} provenance={st.provenance} /> : tab === 'caderno' ? <Notebook statesOf={statesOf} /> : tab === 'vizinhos' ? (
        <Neighbors w={bonds} greet={greet} current={storyId}
          onPlay={id => { setStoryId(id); setTab('diario'); setMsg(null); setHint(null); setOpen(null) }}
          onChange={commitBonds} />
      ) : open && node.saidas.some(e => e.id === open.id) ? (
        <Challenge key={open.id} edge={open} attempt={run.attempts?.[open.id]}
          remember={attempt => commit(inv, { ...run, attempts: { ...run.attempts, [open.id]: attempt } })} line={lineFor(open.id)!} states={statesOf(lineFor(open.id)!.lingua)} hasHelp={opts.some(o => o.edge.id === open.id + '-ajuda' && !o.bloqueio)} helpLevel={run.ajuda[run.no] || 0}
          onDone={(assisted, tentativas, unidades, leu) => go(assisted && opts.some(o => o.edge.id === open.id + '-ajuda') ? open.id + '-ajuda' : open.id, { tentativas, unidades, leu })}
          onBack={() => setOpen(null)} />
      ) : (
        <div className="grid gap-3">
          {story.vinculo && <button className="btn sm ghost justify-self-start" onClick={() => setStoryId(PILOT_ID)}>Voltar à missão do mapa</button>}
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
                    <span>{edge.texto}{edge.npc && PILOT_NPCS[edge.npc] ? <span className="text-muted"> · {PILOT_NPCS[edge.npc].nome}</span> : null}
                      {bloqueio && <span className="block text-[12.5px] text-muted">{bloqueio}</span>}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button className="btn sm" onClick={async () => { const h = nextHelp(def, run); if (await commit(inv, h.run)) setHint({ nivel: h.nivel, texto: h.texto }) }}>Pedir ajuda</button>
                {run.checkpoint !== run.no && <button className="btn sm ghost" onClick={() => { setHint(null); commit(inv, restaurar(run)) }}>Voltar ao último ponto seguro</button>}
                <button className="btn sm ghost" onClick={() => { setHint(null); commit(inv, abandonar(def, run)) }}>Recomeçar a missão (nada se perde)</button>
              </div>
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

function Notebook({ statesOf }: { statesOf: (l: string) => Map<string, UnitState> }) {
  return (
    <div className="grid gap-4">
      {(['de', 'fr'] as const).map(l => {
        const st = statesOf(l)
        const us = UNITS.filter(u => u.lingua === l)
        const done = us.filter(u => st.get(u.id) === 'dominada').length
        return (
          <section key={l}>
            <h3 className="display text-[17px] mb-1">{l === 'de' ? 'Alemão' : 'Francês'} · {done}/{us.length} reconhecidas em dois dias</h3>
            <p className="text-[12.5px] text-muted mb-2">O caderno acompanha as expressões que você reconhece ao ler ou ouvir. Acertar sem ajuda em dois dias permite avançar a conversa.</p>
            <ul className="grid gap-1.5">
              {us.map(u => {
                const s = st.get(u.id) || 'nova'
                return <li key={u.id} className="flex gap-2 items-baseline"><Icon n={s === 'dominada' ? 'star' : s === 'nova' ? 'lock' : 'check'} size={15} />
                  <span><b className="text-[12px] text-muted mr-1">{u.faixa}</b>Expressões para {u.consigo} <span className="text-muted text-[12.5px]">· {s === 'dominada' ? 'reconhecida em dois dias' : STATE_NAME[s]}</span></span></li>
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function Bag({ inv, provenance }: { inv: Inventory; provenance: Record<string, ItemProvenance> }) {
  const items = Object.entries(inv.items)
  const col = progress(inv, MAP_COLLECTION)
  return (
    <div className="grid gap-4">
      <section>
        <h3 className="display text-[17px] mb-2">Bolsa</h3>
        {items.length === 0 ? <p className="text-muted">Vazia. Explore e converse para encontrar coisas.</p> : (
          <ul className="grid gap-1.5">
            {items.map(([id, n]) => {
              const d = WORLD_CATALOG.get(id) ?? FAIR_CATALOG.get(id)
              const origin = provenance[id]
              return <li key={id} className="flex gap-2 items-baseline"><b>{id === 'euro' ? `€ ${n}` : n > 1 ? `${n}×` : '·'}</b><span>{d?.nome ?? id}{origin && <small className="block text-muted">{origin.place} · {new Date(origin.at).toLocaleDateString('pt-BR')}</small>}</span><span className="text-muted text-[13px]">{d?.glosa}{d?.protegido ? ' · item de missão' : ''}</span></li>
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
        {col.completa && <p className="mt-2 text-[13.5px]">Coleção completa. O mapa montado está na bolsa.</p>}
      </section>
    </div>
  )
}

// Vizinhos (RPG-23): quem você conhece, o que lembram de você e os capítulos que eles propõem.
// Recusar não custa nada e não volta como cobrança; o que foi recusado dá para pedir depois.
function Neighbors({ w, greet, current, onPlay, onChange }: { w: BondWorld | null; greet: Record<string, Greeting>; current: string; onPlay: (questId: string) => void; onChange: (w: BondWorld) => Promise<boolean> }) {
  if (!w) return <p className="text-muted">Batendo na porta…</p>
  return (
    <div className="grid gap-4">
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
                  <button className="btn" onClick={async () => { if (await onChange(responder(w, b.id, convite.id, 'aceitar'))) onPlay(convite.quest) }}>Aceitar</button>
                  <button className="btn ghost" onClick={() => onChange(responder(w, b.id, convite.id, 'recusar'))}>Agora não</button>
                </div>
              </div>
            )}
            {andamento.map(c => <button key={c.id} className="btn justify-start" disabled={current === c.quest} onClick={() => onPlay(c.quest)}><Icon n="scroll" size={18} /> Continuar: {c.titulo}</button>)}
            {pedir.map(c => <button key={c.id} className="btn ghost justify-start" onClick={async () => { if (await onChange(responder(w, b.id, c.id, 'aceitar'))) onPlay(c.quest) }}><Icon n="chat" size={18} /> Propor a {who?.nome}: {c.titulo}</button>)}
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
