// Janela "Aventura" (RPG-08/16/17/22/24, D-91): joga a missão-piloto dentro do modo Jogar.
// Diário com o objetivo, ações do lugar (com o motivo quando uma não dá), desafio com fala real na língua do
// lugar, ajuda escalonada, inventário, carteira e coleção com pistas. As regras moram em src/lib/rpg/;
// esta tela só desenha e salva. A evidência vai para o log W01 como roleplay_turn 'done' (zero XP, D-91).
import { useEffect, useMemo, useState } from 'react'
import { GameWindow } from '../world3d/hud/Hud'
import { Icon } from '../world3d/hud/icons'
import { app } from '../../state'
import { speak } from '../../lib/claude'
import { logEvent, type Modality } from '../../lib/events'
import { count, type Inventory } from '../../lib/rpg/items'
import { progress } from '../../lib/rpg/collections'
import { abandonar, ajuda as nextHelp, nodeOf, options, restaurar, step, type Edge, type Run } from '../../lib/rpg/quest'
import { MAP_COLLECTION, PILOT_CATALOG, PILOT_NPCS, pilotQuest } from '../../lib/rpg/pilot'
import { levelForCefr, lineFor, shuffled } from '../../lib/rpg/pilotLines'
import { loadAdventure, saveAdventure } from '../../lib/rpg/save'

const MOD: Record<string, Modality> = { ouvir: 'listen', ler: 'read', falar: 'speak', escrever: 'write' }
const REGION: Record<string, string> = { 'de-altstadt': 'Freiburg', 'fr-saint-claire': 'Saint-Claire (França)' }

const levelOf = (lingua: string) => levelForCefr(app.global.langs[lingua]?.level)

export function Adventure({ lang, onClose }: { lang: string; onClose: () => void }) {
  const def = useMemo(() => pilotQuest(levelOf('de')), [])
  const [st, setSt] = useState<{ inv: Inventory; run: Run } | null>(null)
  const [tab, setTab] = useState<'diario' | 'bolsa'>('diario')
  const [hint, setHint] = useState<{ nivel: number; texto: string } | null>(null)
  const [open, setOpen] = useState<Edge | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => { loadAdventure(def).then(x => setSt({ inv: x.inv, run: x.run })) }, [def])

  if (!st) return <GameWindow title="Aventura" icon="scroll" onClose={onClose}><p className="text-muted">Abrindo o diário…</p></GameWindow>
  const { inv, run } = st
  const node = nodeOf(def, run.no)
  const commit = (inv2: Inventory, run2: Run) => { setSt({ inv: inv2, run: run2 }); saveAdventure(def, inv2, run2) }

  const go = (edgeId: string, extra?: { tentativas: number }) => {
    const r = step(def, PILOT_CATALOG, run, inv, edgeId)
    if (r.ok === false) { setMsg(r.motivo); return }
    if (r.evidencia) {
      logEvent({
        kind: 'roleplay_turn', result: 'done', modality: MOD[r.evidencia.modalidade] || 'read', src: 'rpg',
        item: `${def.id}/${r.evidencia.edge.replace(/-ajuda$/, '')}`, hints: r.evidencia.tipo === 'assistida' ? 1 : 0,
        meta: { rpg: def.id, tipo: r.evidencia.tipo, tentativas: extra?.tentativas ?? 1, nivel: levelOf(r.evidencia.lingua) },
      }, r.evidencia.lingua)
    }
    const ganho = Object.entries(r.inv.items).map(([id, n]) => [id, n - count(inv, id)] as const).filter(([, d]) => d > 0)
    setMsg(ganho.length ? 'Você recebeu: ' + ganho.map(([id, d]) => `${d > 1 ? d + '× ' : ''}${PILOT_CATALOG.get(id)?.glosa}`).join(', ') : null)
    setHint(null); setOpen(null)
    commit(r.inv, r.run)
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
      <div className="seg mb-3" role="tablist">
        <button role="tab" aria-selected={tab === 'diario'} className={tab === 'diario' ? 'on' : ''} onClick={() => setTab('diario')}>Diário</button>
        <button role="tab" aria-selected={tab === 'bolsa'} className={tab === 'bolsa' ? 'on' : ''} onClick={() => setTab('bolsa')}>Bolsa e coleção</button>
      </div>

      {tab === 'bolsa' ? <Bag inv={inv} /> : open ? (
        <Challenge edge={open} hasHelp={opts.some(o => o.edge.id === open.id + '-ajuda' && !o.bloqueio)} helpLevel={run.ajuda[run.no] || 0}
          onDone={(assisted, tentativas) => go(assisted && opts.some(o => o.edge.id === open.id + '-ajuda') ? open.id + '-ajuda' : open.id, { tentativas })}
          onBack={() => setOpen(null)} />
      ) : (
        <div className="grid gap-3">
          {run.terminada ? (
            <div className="card p-4">
              <p className="display text-[20px] mb-1">O mapa está na parede.</p>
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
                <button className="btn sm" onClick={() => { const h = nextHelp(def, run); setHint({ nivel: h.nivel, texto: h.texto }); commit(inv, h.run) }}>Pedir ajuda</button>
                {run.checkpoint !== run.no && <button className="btn sm ghost" onClick={() => { setHint(null); commit(inv, restaurar(run)) }}>Voltar ao último ponto seguro</button>}
                <button className="btn sm ghost" onClick={() => { setHint(null); commit(inv, abandonar(def, run)) }}>Recomeçar a missão (nada se perde)</button>
              </div>
            </>
          )}
          <p className="text-[12.5px] text-muted">Mapa: {col.tem.length}/{MAP_COLLECTION.pecas.length} peças{col.faltam[0] && !run.terminada ? ` · próxima pista: ${col.faltam[0].pista}` : ''}</p>
        </div>
      )}
    </GameWindow>
  )
}

function Challenge({ edge, hasHelp, helpLevel, onDone, onBack }: { edge: Edge; hasHelp: boolean; helpLevel: number; onDone: (assisted: boolean, tentativas: number) => void; onBack: () => void }) {
  const line = lineFor(edge.id)!
  const v = line.nivel[levelOf(line.lingua)]
  const order = useMemo(() => shuffled(edge.id, v.opcoes.length), [edge.id, v.opcoes.length])
  const [helped, setHelped] = useState(helpLevel >= 4)
  const [showText, setShowText] = useState(line.modalidade !== 'ouvir')
  const [wrong, setWrong] = useState<number[]>([])
  const who = line.npc ? PILOT_NPCS[line.npc] : null
  const play = () => speak([{ text: v.fala, voice: line.npc ? `npc:${line.npc}` : undefined, language: line.lingua }], line.lingua).catch(() => {})
  useEffect(() => { if (line.modalidade !== 'ler') play() }, [edge.id])
  // em escuta, ver o texto já é ajuda: a evidência sai como assistida
  const assisted = helped || (line.modalidade === 'ouvir' && showText)

  return (
    <div className="grid gap-3">
      <p className="text-[13px] text-muted">{who ? `${who.nome}, ${who.papel}` : line.modalidade === 'ler' ? 'Texto' : ''} · {line.lingua === 'de' ? 'alemão' : 'francês'} · {line.modalidade}</p>
      <div className="card p-3">
        {showText ? <p lang={line.lingua} className="text-[17px] leading-snug">{v.fala}</p> : <p className="text-muted">Escute com atenção.</p>}
        {helped && <p className="text-[13.5px] text-muted mt-1">{v.glosa}</p>}
        <div className="flex flex-wrap gap-2 mt-2">
          {line.modalidade !== 'ler' && <button className="btn sm" onClick={play}><Icon n="sound" size={16} /> Ouvir de novo</button>}
          {!showText && <button className="btn sm ghost" onClick={() => setShowText(true)}>Ver o texto</button>}
          {!helped && hasHelp && <button className="btn sm ghost" onClick={() => { setHelped(true); setShowText(true) }}>Mostrar tradução</button>}
        </div>
      </div>
      <p className="text-[15px]"><b>{v.pergunta}</b></p>
      <div className="grid gap-2">
        {order.map(i => (
          <button key={i} lang={line.modalidade === 'falar' ? line.lingua : undefined} className="btn text-left justify-start" disabled={wrong.includes(i)}
            onClick={() => {
              if (i === v.certa) onDone(assisted, wrong.length + 1)
              else setWrong([...wrong, i])
            }}>
            <span>{v.opcoes[i]}{helped && v.opcoesGlosa && <span className="block text-[12.5px] text-muted">{v.opcoesGlosa[i]}</span>}</span>
          </button>
        ))}
      </div>
      {wrong.length > 0 && <p className="text-[13.5px]">Não foi isso. Tente de novo{hasHelp && !helped ? ', ou peça a tradução' : ''}: errar aqui não tira nada.</p>}
      <button className="btn sm ghost justify-self-start" onClick={onBack}>Voltar</button>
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
