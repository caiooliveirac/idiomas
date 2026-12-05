// Validador anti-softlock (RPG-17/18 do backlog). Antes de uma quest entrar no jogo, humana ou proposta
// por LLM, ele explora todos os estados alcançáveis (nó, checkpoint, fatos, inventário) e reprova se:
// - a estrutura cita nó, item, coleção ou fato que não existe, ou viagem sem volta para casa;
// - uma conversa pede língua diferente da do lugar, ou um desafio linguístico não tem passagem assistida equivalente (nunca exigir proficiência acima da atual);
// - algum estado alcançável não tem caminho até um final, contando restaurar checkpoint e abandonar;
// - um NPC ausente (rotina, viagem, evento) deixa o jogador sem caminho;
// - perder ou vender um item não protegido deixa o jogador sem caminho;
// - um item aparece em quantidade maior do que as recompensas permitem (duplicação).
import { emptyInventory, type Catalog, type Inventory } from './items'
import { opIdOf, type Ctx, type QuestDef } from './quest'

export interface Report {
  ok: boolean
  erros: string[]
  estados: number
}

const MAX_STATES = 20000

interface Bag {
  counts: Int32Array
  ops: bigint
}

interface CState {
  no: number
  cp: number
  flags: bigint
  bagId: number
}

interface CCollection {
  opBit: bigint
  produtoIdx: number
  produtoUnico: boolean
  pecasIdx: number[]
  removePairs: [number, number][]
}

interface CEdge {
  para: number
  npc?: string
  npcIdx: number
  evento?: string
  hasEvento: boolean
  skillId?: string
  skillNivel: number
  reqFlags: bigint
  semFlags: bigint
  addFlags: bigint
  requer: [number, number][]
  hasOp: boolean
  opBit: bigint
  tomar: [number, number][]
  dar: [number, number][]
  tomarBadQty: boolean
  darBadQty: boolean
  montar?: CCollection
}

interface Compiled {
  nodeIds: string[]
  npcIds: string[]
  inicio: number
  isFin: Uint8Array
  isCheckpoint: Uint8Array
  edges: CEdge[][]
  itemNames: string[]
  itemInCat: Uint8Array
  itemProtegido: Uint8Array
  itemUnico: Uint8Array
  bags: Bag[]
  internBag(counts: Int32Array, ops: bigint): number
  initState: CState
  flagCount: number
}

// Compila o grafo uma vez por validação para índices inteiros e bitmasks, preservando
// exatamente a semântica de step/restaurar/abandonar/applyOp/montar sem alocar nem ordenar
// strings a cada transição.
function compile(def: QuestDef, cat: Catalog, inicial: Inventory): Compiled {
  const nodeIds = def.nos.map(n => n.id)
  const nodeIdx = new Map<string, number>()
  nodeIds.forEach((id, i) => nodeIdx.set(id, i))
  const finSet = new Set(def.fins)
  const isFin = new Uint8Array(nodeIds.length)
  const isCheckpoint = new Uint8Array(nodeIds.length)
  def.nos.forEach((n, i) => {
    if (finSet.has(n.id)) isFin[i] = 1
    if (n.checkpoint) isCheckpoint[i] = 1
  })

  const flagBits = new Map<string, bigint>()
  const flagBit = (f: string) => {
    let b = flagBits.get(f)
    if (b === undefined) { b = 1n << BigInt(flagBits.size); flagBits.set(f, b) }
    return b
  }
  const flagMask = (list?: string[]) => {
    let m = 0n
    if (list) for (const f of list) m |= flagBit(f)
    return m
  }

  const opBits = new Map<string, bigint>()
  const opBit = (id: string) => {
    let b = opBits.get(id)
    if (b === undefined) { b = 1n << BigInt(opBits.size); opBits.set(id, b) }
    return b
  }

  const itemIdx = new Map<string, number>()
  const itemNames: string[] = []
  const itemOf = (id: string) => {
    let i = itemIdx.get(id)
    if (i === undefined) { i = itemNames.length; itemNames.push(id); itemIdx.set(id, i) }
    return i
  }
  for (const [id, q] of Object.entries(inicial.items)) if (q > 0) itemOf(id)
  for (const c of def.colecoes || []) {
    itemOf(c.produto)
    for (const p of c.pecas) itemOf(p.item)
  }
  for (const n of def.nos) for (const e of n.saidas) {
    for (const m of [e.requer, e.tomar, e.dar]) if (m) for (const id of Object.keys(m)) itemOf(id)
  }

  const itemInCat = new Uint8Array(itemNames.length)
  const itemProtegido = new Uint8Array(itemNames.length)
  const itemUnico = new Uint8Array(itemNames.length)
  itemNames.forEach((id, i) => {
    const d = cat.get(id)
    if (!d) return
    itemInCat[i] = 1
    if (d.protegido) itemProtegido[i] = 1
    if (d.unico) itemUnico[i] = 1
  })

  const colMap = new Map<string, CCollection>()
  for (const c of def.colecoes || []) {
    const prod = itemOf(c.produto)
    const rem = new Map<number, number>()
    const pecasIdx: number[] = []
    for (const p of c.pecas) {
      const idx = itemOf(p.item)
      pecasIdx.push(idx)
      rem.set(idx, (rem.get(idx) || 0) + 1)
    }
    colMap.set(c.id, {
      opBit: opBit(`montar:${c.id}`),
      produtoIdx: prod,
      produtoUnico: itemUnico[prod] === 1,
      pecasIdx,
      removePairs: [...rem.entries()],
    })
  }

  const pairs = (m?: Record<string, number>): [number, number][] =>
    m ? Object.entries(m).map(([id, n]): [number, number] => [itemOf(id), n]).sort((a, b) => a[0] - b[0]) : []

  const edgeSig = (e: CEdge) =>
    `${e.para}|${e.npc || ''}|${e.evento || ''}|${e.skillId || ''}:${e.skillNivel}|${e.reqFlags.toString(36)}|${e.semFlags.toString(36)}|${e.addFlags.toString(36)}|${e.hasOp ? e.opBit.toString(36) : '-'}|${e.requer.map(x => x.join(':')).join(',')}|${e.tomar.map(x => x.join(':')).join(',')}|${e.dar.map(x => x.join(':')).join(',')}|${e.montar ? e.montar.opBit.toString(36) : ''}`

  const npcIdxMap = new Map<string, number>()
  const npcIds: string[] = []
  const npcOf = (id?: string) => {
    if (!id) return -1
    let i = npcIdxMap.get(id)
    if (i === undefined) { i = npcIds.length; npcIds.push(id); npcIdxMap.set(id, i) }
    return i
  }

  const edges: CEdge[][] = def.nos.map(n => {
    const seen = new Set<string>()
    const list: CEdge[] = []
    for (const e of n.saidas) {
      const hasOp = Boolean(e.tomar || e.dar)
      const tomar = pairs(e.tomar)
      const dar = pairs(e.dar)
      const ce: CEdge = {
        para: nodeIdx.get(e.para)!,
        npc: e.npc,
        npcIdx: npcOf(e.npc),
        evento: e.evento,
        hasEvento: Boolean(e.evento),
        skillId: e.skill?.id,
        skillNivel: e.skill?.nivel || 0,
        reqFlags: flagMask(e.flags),
        semFlags: flagMask(e.sem),
        addFlags: flagMask(e.marca),
        requer: pairs(e.requer),
        hasOp,
        opBit: hasOp ? opBit(opIdOf(def, e)) : 0n,
        tomar,
        dar,
        tomarBadQty: tomar.some(([, q]) => !(q > 0)),
        darBadQty: dar.some(([, q]) => !(q > 0)),
        montar: e.montar ? colMap.get(e.montar) : undefined,
      }
      // Passagens equivalentes no grafo (ex.: par normal + `-ajuda` com mesma op) produzem exatamente as mesmas transições.
      const sig = edgeSig(ce)
      if (!seen.has(sig)) { seen.add(sig); list.push(ce) }
    }
    return list
  })

  const bags: Bag[] = []
  const bagIndex = new Map<string, number>()
  const internBag = (counts: Int32Array, ops: bigint): number => {
    let key = ops.toString(36)
    for (let i = 0; i < counts.length; i++) if (counts[i]) key += `,${i}=${counts[i]}`
    let id = bagIndex.get(key)
    if (id === undefined) {
      id = bags.length
      bags.push({ counts, ops })
      bagIndex.set(key, id)
    }
    return id
  }

  const initCounts = new Int32Array(itemNames.length)
  for (const [id, q] of Object.entries(inicial.items)) if (q > 0) initCounts[itemOf(id)] = q
  let initOps = 0n
  for (const id of inicial.ops) {
    const b = opBits.get(id)
    if (b !== undefined) initOps |= b
  }
  const inicio = nodeIdx.get(def.inicio)!
  const initState: CState = { no: inicio, cp: inicio, flags: 0n, bagId: internBag(initCounts, initOps) }

  return { nodeIds, npcIds, inicio, isFin, isCheckpoint, edges, itemNames, itemInCat, itemProtegido, itemUnico, bags, internBag, initState, flagCount: flagBits.size }
}

function stepCompiled(c: Compiled, s: CState, e: CEdge, push: (no: number, cp: number, flags: bigint, bagId: number) => number): number {
  if ((s.flags & e.reqFlags) !== e.reqFlags) return -1
  if ((s.flags & e.semFlags) !== 0n) return -1
  const bag = c.bags[s.bagId]
  const baseCounts = bag.counts
  for (let i = 0; i < e.requer.length; i++) {
    const [idx, n] = e.requer[i]
    if (baseCounts[idx] < n) return -1
  }
  const opDone = !e.hasOp || (bag.ops & e.opBit) !== 0n
  if (!opDone) {
    for (let i = 0; i < e.tomar.length; i++) {
      const [idx, n] = e.tomar[i]
      if (baseCounts[idx] < n) return -1
    }
  }
  const col = e.montar
  if (col && (bag.ops & col.opBit) === 0n) {
    for (let i = 0; i < col.pecasIdx.length; i++) if (baseCounts[col.pecasIdx[i]] === 0) return -1
  }

  let curCounts = baseCounts
  let curOps = bag.ops
  let changed = false

  if (!opDone) {
    if (e.tomarBadQty || e.darBadQty) return -1
    curCounts = baseCounts.slice()
    for (let i = 0; i < e.tomar.length; i++) {
      const [idx, n] = e.tomar[i]
      curCounts[idx] -= n
    }
    for (let i = 0; i < e.dar.length; i++) {
      const [idx, n] = e.dar[i]
      curCounts[idx] = c.itemUnico[idx] ? 1 : curCounts[idx] + n
    }
    curOps |= e.opBit
    changed = true
  }

  if (col && (curOps & col.opBit) === 0n) {
    let complete = curCounts[col.produtoIdx] > 0
    if (!complete) {
      complete = true
      for (let i = 0; i < col.pecasIdx.length; i++) {
        if (curCounts[col.pecasIdx[i]] === 0) { complete = false; break }
      }
    }
    if (!complete) return -1
    for (let i = 0; i < col.removePairs.length; i++) {
      const [idx, n] = col.removePairs[i]
      if (curCounts[idx] < n) return -1
    }
    if (!changed) curCounts = curCounts.slice()
    for (let i = 0; i < col.removePairs.length; i++) {
      const [idx, n] = col.removePairs[i]
      curCounts[idx] -= n
    }
    curCounts[col.produtoIdx] = col.produtoUnico ? 1 : curCounts[col.produtoIdx] + 1
    curOps |= col.opBit
    changed = true
  }

  const para = e.para
  return push(para, c.isCheckpoint[para] ? para : s.cp, s.flags | e.addFlags, changed ? c.internBag(curCounts, curOps) : s.bagId)
}

interface Graph {
  states: CState[]
  revHead: Int32Array
  revFrom: Int32Array
  revTag: Int32Array
  seedIds: number[]
}

const BAG_STRIDE = 1048576 // 2^20
const TAG_EVENT = 0x10000

function explore(c: Compiled, seeds: CState[], ctx: Ctx): Graph {
  const absent = ctx.ausentes?.length ? new Set(ctx.ausentes) : null
  const activeEv = ctx.eventos?.length ? new Set(ctx.eventos) : null
  const skills = ctx.skills
  const activeEdges: CEdge[][] = c.edges.map(list => list.filter(e =>
    (!e.npc || !absent?.has(e.npc))
    && (!e.evento || Boolean(activeEv?.has(e.evento)))
    && (!e.skillId || (skills?.[e.skillId] || 0) >= e.skillNivel),
  ))

  const nNodes = c.nodeIds.length
  const flagSpace = c.flagCount <= 22 ? 2 ** c.flagCount : 0
  const useNumKey = flagSpace > 0 && nNodes * nNodes * flagSpace * BAG_STRIDE < Number.MAX_SAFE_INTEGER
  const index = new Map<number | string, number>()
  const states: CState[] = []
  const edgeFrom: number[] = []
  const edgeTo: number[] = []
  const edgeTag: number[] = []
  const push = (no: number, cp: number, flags: bigint, bagId: number): number => {
    const k: number | string = useNumKey && bagId < BAG_STRIDE
      ? (((no * nNodes + cp) * flagSpace + Number(flags)) * BAG_STRIDE) + bagId
      : `${no}:${cp}:${flags.toString(36)}:${bagId}`
    let id = index.get(k)
    if (id === undefined) {
      if (states.length >= MAX_STATES) throw new Error(`grafo grande demais (> ${MAX_STATES} estados)`)
      id = states.length
      index.set(k, id)
      states.push({ no, cp, flags, bagId })
    }
    return id
  }

  const seedIds = seeds.map(s => push(s.no, s.cp, s.flags, s.bagId))
  for (let head = 0; head < states.length; head++) {
    const s = states[head]
    if (!c.isFin[s.no]) {
      const es = activeEdges[s.no]
      for (let i = 0; i < es.length; i++) {
        const e = es[i]
        const nxt = stepCompiled(c, s, e, push)
        if (nxt >= 0) {
          edgeFrom.push(head)
          edgeTo.push(nxt)
          edgeTag.push((e.npcIdx + 1) | (e.hasEvento ? TAG_EVENT : 0))
        }
      }
      if (s.no !== s.cp) {
        edgeFrom.push(head); edgeTo.push(push(s.cp, s.cp, s.flags, s.bagId)); edgeTag.push(0)
      }
      if (s.no !== c.inicio || s.cp !== c.inicio) {
        edgeFrom.push(head); edgeTo.push(push(c.inicio, c.inicio, s.flags, s.bagId)); edgeTag.push(0)
      }
    }
  }

  // Índice reverso CSR (flat Int32Array): permite verificar alcance sem NPC ou sem evento
  // no próprio grafo já explorado sem alocar listas por estado nem reexplorar o espaço.
  const n = states.length
  const m = edgeFrom.length
  const revHead = new Int32Array(n + 1)
  for (let i = 0; i < m; i++) revHead[edgeTo[i] + 1]++
  for (let i = 0; i < n; i++) revHead[i + 1] += revHead[i]
  const cursor = revHead.slice()
  const revFrom = new Int32Array(m)
  const revTag = new Int32Array(m)
  for (let i = 0; i < m; i++) {
    const pos = cursor[edgeTo[i]]++
    revFrom[pos] = edgeFrom[i]
    revTag[pos] = edgeTag[i]
  }
  return { states, revHead, revFrom, revTag, seedIds }
}

function finishing(c: Compiled, g: Graph, excludeNpc = -1, excludeEvents = false): Uint8Array {
  const n = g.states.length
  const good = new Uint8Array(n)
  const queue = new Int32Array(n)
  let tail = 0
  for (let u = 0; u < n; u++) {
    if (c.isFin[g.states[u].no]) { good[u] = 1; queue[tail++] = u }
  }
  const skipNpcCode = excludeNpc >= 0 ? excludeNpc + 1 : -1
  const { revHead, revFrom, revTag } = g
  for (let head = 0; head < tail; head++) {
    const u = queue[head]
    const end = revHead[u + 1]
    for (let i = revHead[u]; i < end; i++) {
      const p = revFrom[i]
      if (good[p]) continue
      const tag = revTag[i]
      if (skipNpcCode > 0 && (tag & 0xffff) === skipNpcCode) continue
      if (excludeEvents && (tag & TAG_EVENT) !== 0) continue
      good[p] = 1
      queue[tail++] = p
    }
  }
  return good
}

function stuck(c: Compiled, seeds: CState[], ctx: Ctx): string[] {
  const g = explore(c, seeds, ctx)
  const good = finishing(c, g)
  const out = new Set<string>()
  for (let i = 0; i < seeds.length; i++) {
    if (!good[g.seedIds[i]]) out.add(c.nodeIds[seeds[i].no])
  }
  return [...out]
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
  const c = compile(def, cat, inicial)
  let g: Graph
  try {
    g = explore(c, [c.initState], {})
  } catch (e) {
    return { ok: false, erros: [String((e as Error).message)], estados: 0 }
  }
  const seeds = g.states
  const good = finishing(c, g)
  if (!good[0]) erros.push('nenhum final é alcançável a partir do início')
  const dead = new Set<string>()
  for (let u = 0; u < seeds.length; u++) if (!good[u]) dead.add(c.nodeIds[seeds[u].no])
  if (dead.size) erros.push(`softlock: sem caminho até o final a partir de ${[...dead].join(', ')}`)

  // NPC ausente em qualquer momento da quest: as transições disponíveis sem o NPC formam um subgrafo de g.
  for (let p = 0; p < c.npcIds.length; p++) {
    const goodWithout = finishing(c, g, p, false)
    const st = new Set<string>()
    for (let u = 0; u < seeds.length; u++) if (!c.isFin[seeds[u].no] && !goodWithout[u]) st.add(c.nodeIds[seeds[u].no])
    if (st.size) erros.push(`sem ${c.npcIds[p]}, o jogador fica preso em ${[...st].join(', ')}`)
  }

  // item não protegido perdido, vendido ou descartado em qualquer momento
  const lost: CState[] = []
  for (let u = 0; u < seeds.length; u++) {
    const s = seeds[u]
    if (c.isFin[s.no]) continue
    const bag = c.bags[s.bagId]
    const counts = bag.counts
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] === 0 || !c.itemInCat[i] || c.itemProtegido[i]) continue
      const nextCounts = counts.slice()
      nextCounts[i]--
      lost.push({ no: s.no, cp: s.cp, flags: s.flags, bagId: c.internBag(nextCounts, bag.ops) })
    }
  }
  if (lost.length) {
    const st = stuck(c, lost, {})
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
  for (const col of def.colecoes || []) teto[col.produto] = (teto[col.produto] || 0) + 1
  const tetoArr = new Int32Array(c.itemNames.length)
  for (let i = 0; i < c.itemNames.length; i++) tetoArr[i] = teto[c.itemNames[i]] || 0
  // rotas de skill e de evento: com todas abertas a quest também termina, nada duplica, e o evento
  // acabar no meio do caminho não prende ninguém (a skill não se perde; o evento, sim)
  const all = def.nos.flatMap(n => n.saidas)
  const skills = Object.fromEntries(all.filter(e => e.skill).map(e => [e.skill!.id, 99]))
  const eventos = [...new Set(all.map(e => e.evento).filter(Boolean) as string[])]
  let extra: CState[] = []
  if (Object.keys(skills).length || eventos.length) {
    try {
      const gFull = explore(c, [c.initState], { skills, eventos })
      extra = gFull.states
      const goodFull = finishing(c, gFull)
      const deadFull = new Set<string>()
      for (let u = 0; u < extra.length; u++) if (!goodFull[u]) deadFull.add(c.nodeIds[extra[u].no])
      if (deadFull.size) erros.push(`softlock com skills/eventos: sem caminho até o final a partir de ${[...deadFull].join(', ')}`)
      if (eventos.length) {
        const goodAfter = finishing(c, gFull, -1, true)
        const st = new Set<string>()
        for (let u = 0; u < extra.length; u++) if (!c.isFin[extra[u].no] && !goodAfter[u]) st.add(c.nodeIds[extra[u].no])
        if (st.size) erros.push(`quando o evento acaba, o jogador fica preso em ${[...st].join(', ')}`)
      }
    } catch (e) {
      erros.push(String((e as Error).message))
    }
  }
  const checkDup = (list: CState[]) => {
    for (let u = 0; u < list.length; u++) {
      const counts = c.bags[list[u].bagId].counts
      for (let i = 0; i < counts.length; i++) {
        if (counts[i] > tetoArr[i]) { erros.push(`duplicação: ${c.itemNames[i]} chega a ${counts[i]}`); break }
      }
    }
  }
  checkDup(seeds)
  checkDup(extra)

  return { ok: erros.length === 0, erros: [...new Set(erros)], estados: seeds.length }
}
