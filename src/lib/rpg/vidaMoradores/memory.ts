// Memória limitada dos moradores, encontros (dizer o nome, conversar, favor, dar item do rpg/inv)
// e propagação de comentários entre conhecidos (relações).
// Regras (RPG-03 / RPG-23 / D-84): sem medidor de afeto, sem compra de afeto (euro proibido),
// itens críticos de missão (protegido) nunca são doáveis, e nada paga XP.
import * as db from '../../store'
import { applyOp, count, type Catalog, type Inventory, type ItemDef } from '../items'
import { formatGameStamp } from './clock'
import type {
  FalaGlosa,
  FofocaRecebida,
  MemoriaMorador,
  MemoriaNota,
  MoradorPerfil,
  NpcMemoryStore,
  PresenteRecebido,
  SaudacaoMorador,
} from './types'

export const MEMORIA_LIMITE = 10
export const PRESENTES_LIMITE = 6
export const FOFOCAS_LIMITE = 4
export const memoryPath = (lang: string) => `l-${lang}/rpg/npc-memory`

export const emptyMemoryStore = (): NpcMemoryStore => ({ v: 1, porNpc: {} })

export const emptyMemoriaMorador = (): MemoriaMorador => ({
  favoresFeitos: [],
  itensRecebidos: [],
  ouviuDeOutros: [],
  notas: [],
})

export function memoriaDe(store: NpcMemoryStore, npcId: string): MemoriaMorador {
  return store.porNpc[npcId] || emptyMemoriaMorador()
}

function withMemoria(store: NpcMemoryStore, npcId: string, mem: MemoriaMorador): NpcMemoryStore {
  return { ...store, porNpc: { ...store.porNpc, [npcId]: mem } }
}

function pushNota(notas: readonly MemoriaNota[], nota: MemoriaNota): MemoriaNota[] {
  const filtered = notas.filter(n => !(n.tipo === nota.tipo && n.detalhe === nota.detalhe))
  return [...filtered, nota].slice(-MEMORIA_LIMITE)
}

/** Valida e limpa o registro de memória vindo do banco/localStorage. */
export function cleanMemoryStore(raw: unknown): NpcMemoryStore {
  const v = raw as NpcMemoryStore | null
  if (!v || typeof v !== 'object' || typeof v.porNpc !== 'object' || !v.porNpc) return emptyMemoryStore()
  const porNpc: Record<string, MemoriaMorador> = {}
  for (const [id, m] of Object.entries(v.porNpc)) {
    if (!m || typeof m !== 'object') continue
    const mm = m as Partial<MemoriaMorador>
    porNpc[id] = {
      nomeJogador: typeof mm.nomeJogador === 'string' && mm.nomeJogador.trim() ? mm.nomeJogador.trim().slice(0, 32) : undefined,
      ultimaConversa: mm.ultimaConversa && typeof mm.ultimaConversa.assuntoId === 'string' && typeof mm.ultimaConversa.tituloPt === 'string'
        ? { assuntoId: mm.ultimaConversa.assuntoId, tituloPt: mm.ultimaConversa.tituloPt, quando: String(mm.ultimaConversa.quando || '') }
        : undefined,
      favoresFeitos: Array.isArray(mm.favoresFeitos) ? mm.favoresFeitos.filter((x): x is string => typeof x === 'string') : [],
      itensRecebidos: Array.isArray(mm.itensRecebidos)
        ? mm.itensRecebidos.filter((x): x is PresenteRecebido => !!x && typeof x.itemId === 'string' && typeof x.nomeDe === 'string').slice(-PRESENTES_LIMITE)
        : [],
      ouviuDeOutros: Array.isArray(mm.ouviuDeOutros)
        ? mm.ouviuDeOutros.filter((x): x is FofocaRecebida => !!x && typeof x.deNpcId === 'string' && typeof x.falaDe === 'string').slice(-FOFOCAS_LIMITE)
        : [],
      notas: Array.isArray(mm.notas)
        ? mm.notas.filter((x): x is MemoriaNota => !!x && typeof x.rotuloPt === 'string' && typeof x.tipo === 'string').slice(-MEMORIA_LIMITE)
        : [],
    }
  }
  return { v: 1, porNpc }
}

/** Encontra todos os moradores do elenco que têm relação direta (ida ou volta) com `npc`. */
export function conhecidosDe(npc: MoradorPerfil, elenco: readonly MoradorPerfil[]): MoradorPerfil[] {
  const ids = new Set<string>(npc.relacoes.map(r => r.para))
  for (const outro of elenco) {
    if (outro.id !== npc.id && outro.relacoes.some(r => r.para === npc.id)) ids.add(outro.id)
  }
  ids.delete(npc.id)
  return elenco.filter(m => ids.has(m.id))
}

function propagarFofoca(
  store: NpcMemoryStore,
  origem: MoradorPerfil,
  elenco: readonly MoradorPerfil[],
  tipo: 'favor' | 'presente',
  quando: string,
  detalhe: { resumoPt: string; falaDeSie: string; falaDeDu: string; falaPt: string; itemDe?: string; key: string },
): { store: NpcMemoryStore; avisados: string[] } {
  let next = store
  const avisados: string[] = []
  for (const conh of conhecidosDe(origem, elenco)) {
    const m = memoriaDe(next, conh.id)
    const falaDe = conh.tratamento === 'du' ? detalhe.falaDeDu : detalhe.falaDeSie
    const entrada: FofocaRecebida = {
      deNpcId: origem.id,
      deNpcNome: origem.nome,
      tipo,
      resumoPt: detalhe.resumoPt,
      falaDe,
      falaPt: detalhe.falaPt,
      itemDe: detalhe.itemDe,
      quando,
    }
    const ouviuDeOutros = [...m.ouviuDeOutros.filter(x => !(x.deNpcId === origem.id && x.tipo === tipo)), entrada].slice(-FOFOCAS_LIMITE)
    const notas = pushNota(m.notas, {
      tipo: 'ouviu',
      quando,
      detalhe: detalhe.key,
      rotuloPt: detalhe.resumoPt,
      itemDe: detalhe.itemDe,
      outroNpcId: origem.id,
    })
    next = withMemoria(next, conh.id, { ...m, ouviuDeOutros, notas })
    avisados.push(conh.id)
  }
  return { store: next, avisados }
}

/** Saudação em alemão adaptada à memória: primeira vez → pergunta nome; depois usa nome, agradece favor e comenta item. */
export function saudacaoDoMorador(store: NpcMemoryStore, npc: MoradorPerfil, _agora?: Date): SaudacaoMorador {
  const m = memoriaDe(store, npc.id)
  const du = npc.tratamento === 'du'
  const nome = m.nomeJogador
  const ultimoItem = m.itensRecebidos[m.itensRecebidos.length - 1]
  const fezFavor = m.favoresFeitos.length > 0
  const ultimaFofoca = m.ouviuDeOutros[m.ouviuDeOutros.length - 1]
  const fofoca = ultimaFofoca
    ? { sobreNpcId: ultimaFofoca.deNpcId, sobreNome: ultimaFofoca.deNpcNome, de: ultimaFofoca.falaDe, pt: ultimaFofoca.falaPt }
    : undefined

  // Qual evento mais recente guia o destaque da saudação: presente > favor > nome
  const ultimaAcaoDireta = [...m.notas].reverse().find(n => n.tipo === 'presente' || n.tipo === 'favor')

  if (!nome && !ultimoItem && !fezFavor && !m.ultimaConversa) {
    return {
      motivo: 'primeira',
      de: du ? 'Hallo! Ich kenne dich noch nicht. Wie heißt du?' : 'Guten Tag! Ich kenne Sie noch nicht. Wie heißen Sie?',
      pt: du ? 'Oi! Eu ainda não te conheço. Como você se chama?' : 'Bom dia/Olá! Eu ainda não o(a) conheço. Como o(a) senhor(a) se chama?',
      fofoca,
    }
  }

  if (ultimoItem && (!fezFavor || ultimaAcaoDireta?.tipo === 'presente')) {
    const de = nome
      ? (du
        ? `Hallo, ${nome}! Ich freue mich immer noch über ${ultimoItem.nomeDe}!`
        : `Guten Tag, ${nome}! Ich freue mich immer noch über ${ultimoItem.nomeDe}.`)
      : (du
        ? `Hallo! Danke noch mal für ${ultimoItem.nomeDe}! Wie heißt du eigentlich?`
        : `Guten Tag! Vielen Dank noch mal für ${ultimoItem.nomeDe}. Wie heißen Sie eigentlich?`)
    const pt = nome
      ? `Olá, ${nome}! Eu ainda fico muito feliz com ${ultimoItem.glosaPt} (${ultimoItem.nomeDe}).`
      : `Olá! Obrigado(a) de novo por ${ultimoItem.glosaPt} (${ultimoItem.nomeDe}). Como você se chama mesmo?`
    return { motivo: 'presente', de, pt, fofoca }
  }

  if (fezFavor) {
    const de = nome
      ? (du
        ? `Hallo, ${nome}! Danke noch mal für deine Hilfe neulich!`
        : `Guten Tag, ${nome}! Vielen Dank noch mal für Ihre Hilfe!`)
      : (du
        ? 'Hallo! Danke noch mal für deine Hilfe! Wie heißt du eigentlich?'
        : 'Guten Tag! Vielen Dank noch mal für Ihre Hilfe! Wie heißen Sie eigentlich?')
    const pt = nome
      ? `Olá, ${nome}! Muito obrigado(a) de novo pela sua ajuda!`
      : 'Olá! Muito obrigado(a) de novo pela sua ajuda! Como você se chama mesmo?'
    return { motivo: 'favor', de, pt, fofoca }
  }

  if (nome) {
    const de = du
      ? `Hallo, ${nome}! Schön, dich wiederzusehen.`
      : `Guten Tag, ${nome}! Schön, Sie wiederzusehen.`
    const pt = du
      ? `Oi, ${nome}! Que bom te ver de novo.`
      : `Olá, ${nome}! Que bom vê-lo(a) novamente.`
    return { motivo: 'nome', de, pt, fofoca }
  }

  return {
    motivo: 'conhecido',
    de: du ? 'Hallo! Schön, dass du wieder da bist. Wie heißt du eigentlich?' : 'Guten Tag! Schön, dass Sie wieder da sind. Wie heißen Sie eigentlich?',
    pt: 'Olá! Que bom ver você de volta. Como você se chama mesmo?',
    fofoca,
  }
}

/** Diz (ou atualiza) o nome do jogador para este morador. */
export function dizerNome(
  store: NpcMemoryStore,
  npc: MoradorPerfil,
  nomeBruto: string,
  agora: Date,
): { ok: true; store: NpcMemoryStore; resposta: FalaGlosa } | { ok: false; motivo: string } {
  const nome = nomeBruto.trim().replace(/\s+/g, ' ').slice(0, 32)
  if (!nome) return { ok: false, motivo: 'Digite um nome curto antes de se apresentar.' }
  const quando = formatGameStamp(agora)
  const m = memoriaDe(store, npc.id)
  const notas = pushNota(m.notas, {
    tipo: 'nome',
    quando,
    detalhe: 'nome',
    rotuloPt: `Sabe que você se chama ${nome}`,
  })
  const next = withMemoria(store, npc.id, { ...m, nomeJogador: nome, notas })
  const du = npc.tratamento === 'du'
  const resposta: FalaGlosa = du
    ? { de: `Freut mich, ${nome}! Ich bin ${npc.nome}. Ich merke mir deinen Namen!`, pt: `Prazer, ${nome}! Eu sou ${npc.nome}. Vou lembrar do seu nome!` }
    : { de: `Sehr erfreut, ${nome}! Ich bin ${npc.nome}. Schön, Sie kennenzulernen.`, pt: `Muito prazer, ${nome}! Eu sou ${npc.nome}. Que bom conhecê-lo(a).` }
  return { ok: true, store: next, resposta }
}

/** Conversa sobre um dos assuntos A1–A2 do morador e registra na memória limitada. */
export function conversarAssunto(
  store: NpcMemoryStore,
  npc: MoradorPerfil,
  assuntoId: string,
  agora: Date,
): { ok: true; store: NpcMemoryStore; resposta: FalaGlosa } | { ok: false; motivo: string } {
  const assunto = npc.assuntos.find(a => a.id === assuntoId)
  if (!assunto) return { ok: false, motivo: 'Assunto não encontrado.' }
  const quando = formatGameStamp(agora)
  const m = memoriaDe(store, npc.id)
  const notas = pushNota(m.notas, {
    tipo: 'conversa',
    quando,
    detalhe: assunto.id,
    rotuloPt: `Última conversa: ${assunto.tituloPt.toLowerCase()}`,
  })
  const next = withMemoria(store, npc.id, {
    ...m,
    ultimaConversa: { assuntoId: assunto.id, tituloPt: assunto.tituloPt, quando },
    notas,
  })
  return {
    ok: true,
    store: next,
    resposta: { de: assunto.respostaDe, pt: assunto.respostaPt },
  }
}

/** Ajusta o pronome (Sie/du) da frase de comentário ao tratamento de quem está falando. */
function adaptarTratamento(frase: string, para: 'Sie' | 'du'): string {
  if (para === 'du') {
    return frase
      .replace(/\bSie sich\b/g, 'du dir')
      .replace(/\bSie\b/g, 'du')
      .replace(/\bhaben\b/g, 'hast')
      .replace(/\bwaren\b/g, 'warst')
  }
  return frase
    .replace(/\bdu dir\b/g, 'Sie sich')
    .replace(/\bdu\b/g, 'Sie')
    .replace(/\bhast\b/g, 'haben')
    .replace(/\bwarst\b/g, 'waren')
}

/** Faz o favor ligado a um objetivo do morador, grava na memória e avisa os conhecidos (relações). */
export function fazerFavor(
  store: NpcMemoryStore,
  npc: MoradorPerfil,
  elenco: readonly MoradorPerfil[],
  agora: Date,
): { store: NpcMemoryStore; resposta: FalaGlosa; jaFeito: boolean; avisados: string[] } {
  const m = memoriaDe(store, npc.id)
  const jaFeito = m.favoresFeitos.includes(npc.favor.id)
  const quando = formatGameStamp(agora)
  const favoresFeitos = jaFeito ? m.favoresFeitos : [...m.favoresFeitos, npc.favor.id]
  const notas = pushNota(m.notas, {
    tipo: 'favor',
    quando,
    detalhe: npc.favor.id,
    rotuloPt: `Você fez um favor: ${npc.favor.tituloPt.toLowerCase()}`,
  })
  let next = withMemoria(store, npc.id, { ...m, favoresFeitos, notas })
  const prop = propagarFofoca(next, npc, elenco, 'favor', quando, {
    key: `favor:${npc.id}`,
    resumoPt: `Soube que você ajudou ${npc.nome} (${npc.favor.tituloPt.toLowerCase()})`,
    falaDeSie: adaptarTratamento(npc.favor.fofocaDe, 'Sie'),
    falaDeDu: adaptarTratamento(npc.favor.fofocaDe, 'du'),
    falaPt: npc.favor.fofocaPt,
  })
  next = prop.store
  const nome = m.nomeJogador
  const de = nome ? `${nome}, ${npc.favor.agradecimentoDe.charAt(0).toLowerCase()}${npc.favor.agradecimentoDe.slice(1)}` : npc.favor.agradecimentoDe
  return {
    store: next,
    resposta: { de, pt: npc.favor.agradecimentoPt },
    jaFeito,
    avisados: prop.avisados,
  }
}

/** Itens do inventário único `rpg/inv` que podem ser dados como presente (sem euro e sem itens protegidos de missão). */
export function itensPresenteaveis(inv: Inventory, cat: Catalog): { def: ItemDef; qty: number }[] {
  const out: { def: ItemDef; qty: number }[] = []
  for (const [id, qty] of Object.entries(inv.items)) {
    if (qty <= 0 || id === 'euro') continue
    const def = cat.get(id)
    if (!def || def.protegido) continue
    out.push({ def, qty })
  }
  return out.sort((a, b) => a.def.glosa.localeCompare(b.def.glosa, 'pt'))
}

/** Entrega 1 unidade de um item de `rpg/inv` ao morador, remove do inventário, grava memória e avisa conhecidos. */
export function darItemAoMorador(
  store: NpcMemoryStore,
  inv: Inventory,
  cat: Catalog,
  npc: MoradorPerfil,
  itemId: string,
  elenco: readonly MoradorPerfil[],
  agora: Date,
): { ok: true; store: NpcMemoryStore; inv: Inventory; resposta: FalaGlosa; avisados: string[] } | { ok: false; motivo: string } {
  if (itemId === 'euro') return { ok: false, motivo: 'Dinheiro não é presente: aqui não se compra amizade.' }
  const def = cat.get(itemId)
  if (!def) return { ok: false, motivo: `Item desconhecido: ${itemId}` }
  if (def.protegido) return { ok: false, motivo: `${def.glosa} é item de missão e fica protegido na bolsa.` }
  if (count(inv, itemId) < 1) return { ok: false, motivo: `Você não tem ${def.glosa} na bolsa.` }

  // id único por entrega (permite presentear mais tarde se tiver outro exemplar, mas idempotente no mesmo op)
  const opId = `npc-gift:${npc.id}:${itemId}:${agora.getTime()}:${inv.ops.length}`
  const res = applyOp(inv, { id: opId, kind: 'trocar', remove: { [itemId]: 1 } }, cat)
  if (res.ok === false) return { ok: false, motivo: res.motivo }

  const quando = formatGameStamp(agora)
  const m = memoriaDe(store, npc.id)
  const presente: PresenteRecebido = { itemId: def.id, nomeDe: def.nome, glosaPt: def.glosa, quando }
  const itensRecebidos = [...m.itensRecebidos, presente].slice(-PRESENTES_LIMITE)
  const notas = pushNota(m.notas, {
    tipo: 'presente',
    quando,
    detalhe: `${def.id}:${quando}`,
    rotuloPt: `Você deu ${def.glosa} (${def.nome})`,
    itemDe: def.nome,
  })
  let next = withMemoria(store, npc.id, { ...m, itensRecebidos, notas })

  const prop = propagarFofoca(next, npc, elenco, 'presente', quando, {
    key: `presente:${npc.id}:${def.id}`,
    resumoPt: `Soube que você deu ${def.glosa} (${def.nome}) para ${npc.nome}`,
    falaDeSie: `${npc.nome} hat mir erzählt, dass Sie ${def.nome} geschenkt haben — was für eine schöne Geste!`,
    falaDeDu: `${npc.nome} hat mir erzählt, dass du ${def.nome} geschenkt hast — das war echt lieb!`,
    falaPt: `${npc.nome} me contou que você deu ${def.glosa} (${def.nome}) de presente — que gesto bonito!`,
    itemDe: def.nome,
  })
  next = prop.store

  const du = npc.tratamento === 'du'
  const nome = m.nomeJogador
  const de = du
    ? `Oh, ${def.nome}! Vielen Dank${nome ? `, ${nome}` : ''}! Ich freue mich riesig über dieses Geschenk.`
    : `Oh, ${def.nome}! Herzlichen Dank${nome ? `, ${nome}` : ''}! Das ist eine wunderbare Überraschung.`
  const pt = `Oh, ${def.glosa} (${def.nome})! Muito obrigado(a)${nome ? `, ${nome}` : ''}! Que surpresa ótima.`
  return { ok: true, store: next, inv: res.inv, resposta: { de, pt }, avisados: prop.avisados }
}

export async function loadMemory(lang: string): Promise<NpcMemoryStore> {
  await db.idle()
  return cleanMemoryStore(await db.get(memoryPath(lang)))
}

export function saveMemory(lang: string, store: NpcMemoryStore): Promise<boolean> {
  return db.put(memoryPath(lang), cleanMemoryStore(store), 0)
}
