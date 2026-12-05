// Validador anti-softlock (RPG-17/18 do backlog). Antes de uma quest entrar no jogo, humana ou proposta
// por LLM, ele explora todos os estados alcançáveis (nó, checkpoint, fatos, inventário) e reprova se:
// - a estrutura cita nó, item, coleção ou fato que não existe, ou viagem sem volta para casa;
// - uma conversa pede língua diferente da do lugar, ou um desafio linguístico não tem passagem assistida equivalente (nunca exigir proficiência acima da atual);
// - algum estado alcançável não tem caminho até um final, contando restaurar checkpoint e abandonar;
// - um NPC ausente (rotina, viagem, evento) deixa o jogador sem caminho;
// - perder ou vender um item não protegido deixa o jogador sem caminho;
// - um item aparece em quantidade maior do que as recompensas permitem (duplicação).
import { applyOp, emptyInventory, type Catalog, type Inventory } from './items'
import { abandonar, restaurar, start, step, type Ctx, type QuestDef, type Run } from './quest'

export interface Report {
  ok: boolean
  erros: string[]
  estados: number
}

const MAX_STATES = 20000

type S = { run: Run; inv: Inventory }

type StateKey = (s: S) => string

// step/restaurar/abandonar não mutam o inventário nem as flags de entrada. Muitas
// arestas e cenários de ausência reutilizam essas mesmas referências: canoniza uma
// vez por validação, sem mudar a chave ou colapsar estados distintos.
function stateKeys(): StateKey {
  const inventories = new WeakMap<Inventory, string>()
  const flags = new WeakMap<string[], string>()
  return s => {
    let bag = inventories.get(s.inv)
    if (bag === undefined) {
      const items = Object.entries(s.inv.items).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join(',')
      bag = items + '|' + [...s.inv.ops].sort().join(',')
      inventories.set(s.inv, bag)
    }
    let facts = flags.get(s.run.flags)
    if (facts === undefined) { facts = [...s.run.flags].sort().join(','); flags.set(s.run.flags, facts) }
    return [s.run.no, s.run.checkpoint, facts, bag].join('|')
  }
}

interface Graph {
  states: Map<string, S>
  next: Map<string, string[]>
}

function explore(def: QuestDef, cat: Catalog, seeds: S[], ctx: Ctx, keyOf: StateKey): Graph {
  const states = new Map<string, S>()
  const next = new Map<string, string[]>()
  const queue: string[] = []
  const push = (s: S) => {
    const k = keyOf(s)
    if (!states.has(k)) {
      if (states.size >= MAX_STATES) throw new Error(`grafo grande demais (> ${MAX_STATES} estados)`)
      states.set(k, s)
      queue.push(k)
    }
    return k
  }
  for (const s of seeds) push(s)
  for (let head = 0; head < queue.length; head++) {
    const k = queue[head]
    const s = states.get(k)!
    const out: string[] = []
    if (!s.run.terminada) {
      const node = def.nos.find(n => n.id === s.run.no)!
      for (const e of node.saidas) {
        const r = step(def, cat, s.run, s.inv, e.id, ctx)
        if (r.ok) out.push(push({ run: { ...r.run, evidencias: [], ajuda: {} }, inv: r.inv }))
      }
      out.push(push({ run: restaurar(s.run), inv: s.inv }))
      out.push(push({ run: abandonar(def, s.run), inv: s.inv }))
    }
    next.set(k, out)
  }
  return { states, next }
}

function finishing(g: Graph): Set<string> {
  const prev = new Map<string, string[]>()
  for (const [k, outs] of g.next) for (const o of outs) {
    const list = prev.get(o)
    if (list) list.push(k)
    else prev.set(o, [k])
  }
  const good = new Set<string>()
  const queue = [...g.states].filter(([, s]) => s.run.terminada).map(([k]) => k)
  for (const k of queue) good.add(k)
  for (let head = 0; head < queue.length; head++) {
    const k = queue[head]
    for (const p of prev.get(k) || []) if (!good.has(p)) { good.add(p); queue.push(p) }
  }
  return good
}

function stuck(def: QuestDef, cat: Catalog, seeds: S[], ctx: Ctx, keyOf: StateKey): string[] {
  const g = explore(def, cat, seeds, ctx, keyOf)
  const good = finishing(g)
  return [...new Set(seeds.filter(s => !good.has(keyOf(s))).map(s => s.run.no))]
}

function structure(def: QuestDef, cat: Catalog): string[] {
  const err: string[] = []
  const ids = new Set<string>()
  for (const n of def.nos) {
    if (ids.has(n.id)) err.push(`nó duplicado: ${n.id}`)
    ids.add(n.id)
  }
  if (!ids.has(def.inicio)) err.push(`início inexistente: ${def.inicio}`)
  for (const f of def.fins) if (!ids.has(f)) err.push(`final inexistente: ${f}`)
  const marked = new Set(def.nos.flatMap(n => n.saidas.flatMap(e => e.marca || [])))
  const edgeIds = new Set<string>()
  const item = (id: string, where: string) => { if (!cat.has(id)) err.push(`${where}: item ${id} não está no catálogo`) }
  for (const c of def.colecoes || []) {
    item(c.produto, `coleção ${c.id}`)
    for (const p of c.pecas) item(p.item, `coleção ${c.id}`)
  }
  for (const n of def.nos) {
    const fim = def.fins.includes(n.id)
    if (fim && n.regiao !== def.casa) err.push(`final ${n.id} fora de casa (${n.regiao} ≠ ${def.casa}): viagem sem volta`)
    if (!fim && (!n.ajuda || n.ajuda.length !== 5 || n.ajuda.some(t => !t.trim()))) err.push(`nó ${n.id} sem os 5 níveis de ajuda`)
    if (!fim && n.saidas.length === 0) err.push(`nó ${n.id} sem saída`)
    for (const e of n.saidas) {
      const w = `${n.id} → ${e.id}`
      if (edgeIds.has(e.id)) err.push(`passagem duplicada: ${e.id}`)
      edgeIds.add(e.id)
      if (!ids.has(e.para)) { err.push(`${w}: destino ${e.para} inexistente`); continue }
      for (const m of [e.requer, e.tomar, e.dar]) for (const id of Object.keys(m || {})) item(id, w)
      for (const f of e.flags || []) if (!marked.has(f)) err.push(`${w}: pede o fato "${f}", que nenhuma passagem revela`)
      if (e.montar && !def.colecoes?.some(c => c.id === e.montar)) err.push(`${w}: coleção ${e.montar} inexistente`)
      const to = def.nos.find(x => x.id === e.para)!
      if (e.viagem) {
        if (e.viagem.de !== n.regiao || e.viagem.para !== to.regiao) err.push(`${w}: viagem ${e.viagem.de}→${e.viagem.para} não bate com as regiões dos nós`)
      } else if (to.regiao !== n.regiao) err.push(`${w}: muda de região sem declarar viagem`)
      // rotas alternativas que dão o MESMO item precisam da mesma chave; rotas que dão itens diferentes
      // (comprar um cuco novo × achar o original) são escolhas com resultado diferente, não duplicação
      const mesmo = (x: typeof e) => Object.keys(x.dar || {}).some(id => id in (e.dar || {}))
      if (e.dar && n.saidas.some(x => x !== e && x.dar && x.para === e.para && mesmo(x) && (x.op || x.id) !== (e.op || e.id)))
        err.push(`${w}: rotas alternativas para ${e.para} pagam duas vezes: use a mesma chave em op`)
      // fala e escuta acontecem na língua do lugar; um bilhete ou uma receita podem vir de outra língua
      const oral = e.desafio && (e.desafio.modalidade === 'ouvir' || e.desafio.modalidade === 'falar')
      if (oral && !n.regiao.startsWith(`${e.desafio!.lingua}-`))
        err.push(`${w}: desafio em ${e.desafio!.lingua} numa região de outra língua (${n.regiao})`)
      if (e.desafio && !e.assistida && !n.saidas.some(x => x.assistida && x.para === e.para))
        err.push(`${w}: desafio de ${e.desafio.modalidade} sem passagem assistida para o mesmo destino`)
    }
  }
  return err
}

export function validate(def: QuestDef, cat: Catalog, inicial: Inventory = emptyInventory()): Report {
  const erros = structure(def, cat)
  if (erros.length) return { ok: false, erros, estados: 0 }
  const keyOf = stateKeys()
  let g: Graph
  try {
    g = explore(def, cat, [{ run: start(def), inv: inicial }], {}, keyOf)
  } catch (e) {
    return { ok: false, erros: [String((e as Error).message)], estados: 0 }
  }
  const seeds = [...g.states.values()]
  const good = finishing(g)
  if (!good.has(keyOf(seeds[0]))) erros.push('nenhum final é alcançável a partir do início')
  const dead = [...new Set([...g.states].filter(([k]) => !good.has(k)).map(([, s]) => s.run.no))]
  if (dead.length) erros.push(`softlock: sem caminho até o final a partir de ${dead.join(', ')}`)

  // NPC ausente em qualquer momento da quest
  const npcs = [...new Set(def.nos.flatMap(n => n.saidas.map(e => e.npc).filter(Boolean) as string[]))]
  const live = seeds.filter(s => !s.run.terminada)
  for (const npc of npcs) {
    const st = stuck(def, cat, live, { ausentes: [npc] }, keyOf)
    if (st.length) erros.push(`sem ${npc}, o jogador fica preso em ${st.join(', ')}`)
  }

  // item não protegido perdido, vendido ou descartado em qualquer momento
  const lost: S[] = []
  for (const [k, s] of g.states) {
    if (s.run.terminada) continue
    for (const id of Object.keys(s.inv.items)) {
      if (cat.get(id)?.protegido) continue
      const r = applyOp(s.inv, { id: `perda:${id}:${k}`, kind: 'descartar', remove: { [id]: 1 } }, cat)
      if (r.ok) lost.push({ run: s.run, inv: { ...r.inv, ops: s.inv.ops } })
    }
  }
  if (lost.length) {
    const st = stuck(def, cat, lost, {}, keyOf)
    if (st.length) erros.push(`perder um item não protegido prende o jogador em ${st.join(', ')}: proteja o item ou dê outra rota`)
  }

  // duplicação: nenhum estado pode ter mais de um item do que o início mais todas as recompensas somadas
  // rotas que compartilham a chave da recompensa pagam uma vez só: conta o maior pagamento de cada chave
  const porChave = new Map<string, Record<string, number>>()
  for (const n of def.nos) for (const e of n.saidas) {
    const k = e.op || e.id
    const acc = porChave.get(k) || {}
    for (const [id, q] of Object.entries(e.dar || {})) acc[id] = Math.max(acc[id] || 0, q)
    porChave.set(k, acc)
  }
  const teto: Record<string, number> = { ...inicial.items }
  for (const acc of porChave.values()) for (const [id, q] of Object.entries(acc)) teto[id] = (teto[id] || 0) + q
  for (const c of def.colecoes || []) teto[c.produto] = (teto[c.produto] || 0) + 1
  // rotas de skill e de evento: com todas abertas a quest também termina, nada duplica, e o evento
  // acabar no meio do caminho não prende ninguém (a skill não se perde; o evento, sim)
  const all = def.nos.flatMap(n => n.saidas)
  const skills = Object.fromEntries(all.filter(e => e.skill).map(e => [e.skill!.id, 99]))
  const eventos = [...new Set(all.map(e => e.evento).filter(Boolean) as string[])]
  let extra: S[] = []
  if (Object.keys(skills).length || eventos.length) {
    try {
      const gFull = explore(def, cat, [{ run: start(def), inv: inicial }], { skills, eventos }, keyOf)
      extra = [...gFull.states.values()]
      const goodFull = finishing(gFull)
      const deadFull = [...new Set([...gFull.states].filter(([k]) => !goodFull.has(k)).map(([, s]) => s.run.no))]
      if (deadFull.length) erros.push(`softlock com skills/eventos: sem caminho até o final a partir de ${deadFull.join(', ')}`)
      if (eventos.length) {
        const st = stuck(def, cat, extra.filter(s => !s.run.terminada), { skills }, keyOf)
        if (st.length) erros.push(`quando o evento acaba, o jogador fica preso em ${st.join(', ')}`)
      }
    } catch (e) {
      erros.push(String((e as Error).message))
    }
  }
  for (const s of [...seeds, ...extra]) for (const [id, q] of Object.entries(s.inv.items))
    if (q > (teto[id] || 0)) { erros.push(`duplicação: ${id} chega a ${q}`); break }

  return { ok: erros.length === 0, erros: [...new Set(erros)], estados: g.states.size }
}
