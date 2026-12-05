// Janela "Aventura" (RPG-08/16/17/22/24, D-91): joga a missão-piloto dentro do modo Jogar.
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
import { abandonar, ajuda as nextHelp, nodeOf, options, restaurar, step, type Edge } from '../../lib/rpg/quest'
import { MAP_COLLECTION, PILOT_CATALOG, PILOT_NPCS, pilotQuest } from '../../lib/rpg/pilot'
import { levelFor, levelForCefr, lineFor, shuffled } from '../../lib/rpg/pilotLines'
import { useAdventure } from './useAdventure'
import { FAIR_CATALOG } from '../../lib/rpg/fair'

const REGION: Record<string, string> = { 'de-altstadt': 'Freiburg', 'fr-saint-claire': 'Saint-Claire (França)' }

const levelOf = (lingua: string) => levelForCefr(app.global.langs[lingua]?.level)

export function Adventure({ lang, onClose }: { lang: string; onClose: () => void }) {
  const def = useMemo(() => pilotQuest(levelOf('de')), [])
  const { snapshot: st, commit, busy, error, reload } = useAdventure(def)
  const [tab, setTab] = useState<'diario' | 'bolsa' | 'caderno'>('diario')
  const [hint, setHint] = useState<{ nivel: number; texto: string } | null>(null)
  const [open, setOpen] = useState<Edge | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  // domínio por unidade, por língua: o log lido ao abrir mais o que se faz nesta sessão, pela mesma regra
  // de unitStates (dois dias diferentes sem ajuda), para o crescimento A0→B1 valer já durante o jogo
  const [evs, setEvs] = useState<Record<string, LearningEvent[]>>({})
  useEffect(() => {
    for (const l of ['de', 'fr']) readEvents(l, 'roleplay_turn').then(ev => setEvs(m => ({ ...m, [l]: [...ev, ...(m[l] || [])] }))).catch(() => {})
  }, [])
  const states = useMemo(() => Object.fromEntries(Object.entries(evs).map(([l, ev]) => [l, unitStates(ev)])), [evs])
  const statesOf = (l: string) => states[l] || new Map<string, UnitState>()

  if (!st) return <GameWindow title="Aventura" icon="scroll" onClose={onClose}>{error ? <p role="alert">{error} <button className="btn sm" onClick={reload}>Tentar de novo</button></p> : <p>Abrindo o diário…</p>}</GameWindow>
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
  }

  const why = (b: string | null) => b && b.replace(/^falta (\S+)$/, (_, id) => id === 'euro' ? 'dinheiro insuficiente' : `falta ${PILOT_CATALOG.get(id)?.glosa || id}`)
  const opts = options(def, run, inv).map(o => ({ ...o, bloqueio: why(o.bloqueio) }))
  // a passagem "-ajuda" não vira botão próprio: ela é o caminho do desafio quando você pede ajuda
  const visible = opts.filter(o => !(o.edge.assistida && opts.some(x => x.edge.id === o.edge.id.replace(/-ajuda$/, ''))))
  const col = progress(inv, MAP_COLLECTION)
  const euros = count(inv, 'euro')

  return (
    <GameWindow title={def.titulo} icon="scroll" wide onClose={onClose}
      sub={run.terminada ? 'Concluída' : `${REGION[node.regiao] || node.regiao} · ${node.lugar}`}
      actions={<span className="text-[13px] tabular-nums" title="Carteira">€ {euros}</span>}>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy} className="min-w-0">
      <div className="seg mb-3">
        <button aria-pressed={tab === 'diario'} onClick={() => setTab('diario')}>Diário</button>
        <button aria-pressed={tab === 'bolsa'} onClick={() => setTab('bolsa')}>Bolsa</button>
        <button aria-pressed={tab === 'caderno'} onClick={() => setTab('caderno')}>Aprendi</button>
      </div>

      {tab === 'bolsa' ? <Bag inv={inv} /> : tab === 'caderno' ? <Notebook statesOf={statesOf} /> : open ? (
        <Challenge edge={open} states={statesOf(lineFor(open.id)!.lingua)} hasHelp={opts.some(o => o.edge.id === open.id + '-ajuda' && !o.bloqueio)} helpLevel={run.ajuda[run.no] || 0}
          onDone={(assisted, tentativas, unidades, leu) => go(assisted && opts.some(o => o.edge.id === open.id + '-ajuda') ? open.id + '-ajuda' : open.id, { tentativas, unidades, leu })}
          onBack={() => setOpen(null)} />
      ) : (
        <div className="grid gap-3">
          {run.terminada ? (
            <div className="card p-4">
              <p className="display text-[20px] mb-1">Missão concluída</p>
              <p className="text-muted">{node.objetivo}</p>
              <p className="mt-2 text-[13.5px]">Desbloqueado: exposição do mapa na sua casa e uma pista para a próxima rota.</p>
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
          <p className="text-[12.5px] text-muted">Mapa: {col.tem.length}/{MAP_COLLECTION.pecas.length} peças{col.faltam[0] && !run.terminada ? ` · próxima pista: ${col.faltam[0].pista}` : ''}</p>
        </div>
      )}
      </fieldset>
    </GameWindow>
  )
}

function Challenge({ edge, states, hasHelp, helpLevel, onDone, onBack }: { edge: Edge; states: Map<string, UnitState>; hasHelp: boolean; helpLevel: number; onDone: (assisted: boolean, tentativas: number, unidades: string[], leu: boolean) => void; onBack: () => void }) {
  const line = lineFor(edge.id)!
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
      <p className="text-[13px] text-muted">{who ? `${who.nome}, ${who.papel}` : line.modalidade === 'ler' ? 'Texto' : ''} · {line.lingua === 'de' ? 'alemão' : 'francês'} · {line.modalidade} · {lvl}</p>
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
              const d = FAIR_CATALOG.get(id)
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
