// Memória limitada do jogador por morador, saudações adaptativas e comentários por relação (RPG-03, RPG-28).
// Não substitui nem duplica bonds.ts (arcos de capítulos): guarda o que cada morador comum lembra
// do jogador (nome, favores recentes, presentes dados, última conversa e encontros).
// Puro e determinístico: sem rede, sem IA e sem XP (D-84).
import { activeEvents, iso, momento } from '../calendar'
import { NPC_REFERENCIAS } from '../stories'
import { moradorPorId } from './elenco'
import type {
  ComentarioRelacao,
  FalaNpc,
  MemoriaMundo,
  MemoriaNpc,
  Morador,
  RegistroFavor,
  RegistroPresente,
  SaudacaoNpc,
  UltimoEventoMemoria,
} from './types'

export const MAX_FAVORES = 5
export const MAX_PRESENTES = 5
export const MAX_NOME_LEN = 40
export const MAX_TEXTO_LEN = 120

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/
const diaValido = (dia: string) => {
  if (!ISO_RE.test(dia)) return false
  const data = new Date(dia + 'T00:00:00Z')
  return Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === dia
}
const idValido = (id: string) => /^[a-z0-9][a-z0-9-]{0,63}$/.test(id) && !Object.hasOwn(Object.prototype, id)
const EVENTOS_VALIDOS = new Set<UltimoEventoMemoria>(['apresentacao', 'conversa', 'favor', 'presente'])

export const memoriaNpcVazia = (): MemoriaNpc => ({
  favores: [],
  presentes: [],
  encontros: 0,
})

export const memoriaVazia = (): MemoriaMundo => ({ v: 1, npcs: {} })

const limparTexto = (x: unknown, max: number): string =>
  typeof x === 'string' ? x.trim().replace(/\s+/g, ' ').slice(0, max) : ''

const diaIso = (dia: string | Date): string =>
  dia instanceof Date ? iso(dia) : limparTexto(dia, 10)

const normalizarBusca = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const slugId = (s: string): string =>
  normalizarBusca(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'favor'

const hash = (s: string): number => {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}

/** Saneia a memória de um único morador. */
export function cleanMemoriaNpc(raw: unknown): MemoriaNpc {
  const v = raw as Partial<MemoriaNpc> | null | undefined
  if (!v || typeof v !== 'object' || Array.isArray(v)) return memoriaNpcVazia()

  const nomeJogador = limparTexto(v.nomeJogador, MAX_NOME_LEN) || undefined

  const favores: RegistroFavor[] = Array.isArray(v.favores)
    ? v.favores
        .map(f => {
          if (!f || typeof f !== 'object') return null
          const descricao = limparTexto((f as Partial<RegistroFavor>).descricao, MAX_TEXTO_LEN)
          const dia = limparTexto((f as Partial<RegistroFavor>).dia, 10)
          if (!descricao || !diaValido(dia)) return null
          const id = limparTexto((f as Partial<RegistroFavor>).id, 60) || slugId(descricao)
          return { id, descricao, dia }
        })
        .filter((x): x is RegistroFavor => x !== null)
        .slice(-MAX_FAVORES)
    : []

  const presentes: RegistroPresente[] = Array.isArray(v.presentes)
    ? v.presentes
        .map(p => {
          if (!p || typeof p !== 'object') return null
          const item = limparTexto((p as Partial<RegistroPresente>).item, MAX_TEXTO_LEN)
          const dia = limparTexto((p as Partial<RegistroPresente>).dia, 10)
          if (!item || !diaValido(dia)) return null
          const rotulo = limparTexto((p as Partial<RegistroPresente>).rotulo, MAX_TEXTO_LEN) || undefined
          return { item, ...(rotulo ? { rotulo } : {}), gostou: (p as Partial<RegistroPresente>).gostou === true, dia }
        })
        .filter((x): x is RegistroPresente => x !== null)
        .slice(-MAX_PRESENTES)
    : []

  let ultimaConversa: MemoriaNpc['ultimaConversa']
  if (v.ultimaConversa && typeof v.ultimaConversa === 'object') {
    const dia = limparTexto(v.ultimaConversa.dia, 10)
    const assunto = limparTexto(v.ultimaConversa.assunto, MAX_TEXTO_LEN)
    if (diaValido(dia) && assunto) ultimaConversa = { dia, assunto }
  }

  const encontros =
    typeof v.encontros === 'number' && Number.isFinite(v.encontros) && v.encontros >= 0
      ? Math.min(Number.MAX_SAFE_INTEGER, Math.floor(v.encontros))
      : 0

  const ultimoEvento =
    typeof v.ultimoEvento === 'string' && EVENTOS_VALIDOS.has(v.ultimoEvento as UltimoEventoMemoria)
      ? (v.ultimoEvento as UltimoEventoMemoria)
      : undefined

  return {
    ...(nomeJogador ? { nomeJogador } : {}),
    favores,
    presentes,
    ...(ultimaConversa ? { ultimaConversa } : {}),
    encontros,
    ...(ultimoEvento ? { ultimoEvento } : {}),
  }
}

const temConteudo = (m: MemoriaNpc): boolean =>
  Boolean(m.nomeJogador || m.favores.length || m.presentes.length || m.ultimaConversa || m.encontros > 0)

/** Saneia o mapa completo de memórias lido do banco; entrada corrompida vira estado vazio. */
export function cleanMemoriaMundo(raw: unknown, lang?: string): MemoriaMundo {
  const v = raw as Partial<MemoriaMundo> | null | undefined
  if (!v || typeof v !== 'object' || Array.isArray(v)) return memoriaVazia()
  if (!v.npcs || typeof v.npcs !== 'object' || Array.isArray(v.npcs)) return memoriaVazia()

  const npcs: Record<string, MemoriaNpc> = {}
  for (const [id, item] of Object.entries(v.npcs)) {
    const key = limparTexto(id, 64)
    if (!idValido(key) || (lang && !moradorPorId(key, lang) && NPC_REFERENCIAS[key]?.lingua !== lang)) continue
    const clean = cleanMemoriaNpc(item)
    if (temConteudo(clean)) npcs[key] = clean
  }
  return { v: 1, npcs }
}

/** Lê a memória de um morador específico (devolve estado vazio se ainda não houver registro). */
export function memoriaDe(mundo: MemoriaMundo, npcId: string): MemoriaNpc {
  return Object.hasOwn(mundo.npcs, npcId) ? mundo.npcs[npcId] : memoriaNpcVazia()
}

const comMemoria = (mundo: MemoriaMundo, npcId: string, mem: MemoriaNpc): MemoriaMundo => ({
  v: 1,
  npcs: { ...mundo.npcs, [npcId]: mem },
})

/** Registra o nome que o jogador disse ao morador. */
export function apresentar(mundo: MemoriaMundo, npcId: string, nome: string): MemoriaMundo {
  const id = limparTexto(npcId, 64)
  const nomeLimpo = limparTexto(nome, MAX_NOME_LEN)
  if (!idValido(id) || !nomeLimpo) return mundo
  const prev = memoriaDe(mundo, id)
  return comMemoria(mundo, id, {
    ...prev,
    nomeJogador: nomeLimpo,
    encontros: Math.max(1, prev.encontros),
    ultimoEvento: 'apresentacao',
  })
}

/** Registra uma conversa com o morador no dia do jogo informado. */
export function registrarConversa(
  mundo: MemoriaMundo,
  npcId: string,
  assunto: string,
  dia: string | Date,
): MemoriaMundo {
  const id = limparTexto(npcId, 64)
  const assuntoLimpo = limparTexto(assunto, MAX_TEXTO_LEN)
  const d = diaIso(dia)
  if (!idValido(id) || !assuntoLimpo || !diaValido(d)) return mundo
  const prev = memoriaDe(mundo, id)
  return comMemoria(mundo, id, {
    ...prev,
    ultimaConversa: { dia: d, assunto: assuntoLimpo },
    encontros: Math.min(Number.MAX_SAFE_INTEGER, prev.encontros + 1),
    ultimoEvento: 'conversa',
  })
}

/**
 * Registra um favor feito pelo jogador ao morador.
 * Mantém no máximo MAX_FAVORES registros (os mais antigos saem).
 */
export function registrarFavor(
  mundo: MemoriaMundo,
  npcId: string,
  favor: string | { id?: string; descricao: string },
  dia: string | Date,
): MemoriaMundo {
  const id = limparTexto(npcId, 64)
  const descricao = limparTexto(typeof favor === 'string' ? favor : favor?.descricao, MAX_TEXTO_LEN)
  const d = diaIso(dia)
  if (!idValido(id) || !descricao || !diaValido(d)) return mundo
  const favorId = limparTexto(typeof favor === 'string' ? '' : favor?.id, 60) || slugId(descricao)
  const prev = memoriaDe(mundo, id)
  const semRepetido = prev.favores.filter(f => !(f.id === favorId && f.dia === d))
  const favores = [...semRepetido, { id: favorId, descricao, dia: d }].slice(-MAX_FAVORES)
  return comMemoria(mundo, id, {
    ...prev,
    favores,
    encontros: Math.min(Number.MAX_SAFE_INTEGER, prev.encontros + 1),
    ultimoEvento: 'favor',
  })
}

function batePreferencia(item: string, rotulo: string | undefined, npc?: Morador): boolean {
  if (!npc || !npc.preferencias.length) return false
  const candidatos = [item, rotulo].filter((x): x is string => Boolean(x)).map(normalizarBusca)
  return npc.preferencias.some(pref => {
    const p = normalizarBusca(pref)
    return candidatos.some(c => c.length >= 2 && (p.includes(c) || c.includes(p)))
  })
}

/**
 * Registra um item presenteado pelo jogador ao morador.
 * Mantém no máximo MAX_PRESENTES registros (os mais antigos saem).
 */
export function registrarPresente(
  mundo: MemoriaMundo,
  npcId: string,
  presente: string | { item: string; rotulo?: string; gostou?: boolean },
  dia: string | Date,
  npc?: Morador,
): MemoriaMundo {
  const id = limparTexto(npcId, 64)
  const item = limparTexto(typeof presente === 'string' ? presente : presente?.item, MAX_TEXTO_LEN)
  const d = diaIso(dia)
  if (!idValido(id) || !item || !diaValido(d)) return mundo
  const rotulo = typeof presente === 'string' ? undefined : limparTexto(presente?.rotulo, MAX_TEXTO_LEN) || undefined
  const gostou =
    typeof presente === 'object' && typeof presente.gostou === 'boolean'
      ? presente.gostou
      : batePreferencia(item, rotulo, npc ?? moradorPorId(id))

  const prev = memoriaDe(mundo, id)
  const registro: RegistroPresente = { item, ...(rotulo ? { rotulo } : {}), gostou, dia: d }
  const presentes = [...prev.presentes, registro].slice(-MAX_PRESENTES)
  return comMemoria(mundo, id, {
    ...prev,
    presentes,
    encontros: Math.min(Number.MAX_SAFE_INTEGER, prev.encontros + 1),
    ultimoEvento: 'presente',
  })
}

const CUMPRIMENTO = {
  manha: { du: 'Guten Morgen', Sie: 'Guten Morgen', pt: 'Bom dia' },
  tarde: { du: 'Hallo', Sie: 'Guten Tag', pt: 'Boa tarde' },
  noite: { du: 'Guten Abend', Sie: 'Guten Abend', pt: 'Boa noite' },
} as const

function escolherFala(npc: Morador, d: Date): FalaNpc {
  const ev = new Set(activeEvents(d))
  const mom = momento(d)
  const deFestival = npc.falas.filter(f => f.evento && ev.has(f.evento))
  const doMomento = npc.falas.filter(f => !f.evento && f.momento === mom)
  const comuns = npc.falas.filter(f => !f.evento && !f.momento)
  const pool = deFestival.length ? deFestival : doMomento.length ? doMomento : comuns.length ? comuns : npc.falas.filter(f => !f.evento)
  return pool[hash(`${iso(d)}:${d.getHours()}:${npc.id}`) % pool.length] ?? { de: '', pt: '' }
}

function extrairMemoria(npcId: string, memoria: MemoriaNpc | MemoriaMundo | null | undefined): MemoriaNpc | null {
  if (!memoria) return null
  if ('npcs' in memoria && memoria.npcs && typeof memoria.npcs === 'object') {
    return Object.hasOwn(memoria.npcs, npcId) ? memoria.npcs[npcId] : null
  }
  return memoria as MemoriaNpc
}

/**
 * Devolve uma saudação determinística (alemão A1–A2 + glosa em português) que varia conforme
 * a hora do dia e o que o morador lembra do jogador:
 * primeira vez / agradece favor / comenta presente / lembra o nome / conhecido.
 */
export function saudacao(
  npc: Morador,
  memoria: MemoriaNpc | MemoriaMundo | null | undefined,
  d: Date,
): SaudacaoNpc {
  const mem = extrairMemoria(npc.id, memoria)
  const c = CUMPRIMENTO[momento(d)]
  const oi = npc.tratamento === 'du' ? c.du : c.Sie
  const oiPt = c.pt
  const fala = escolherFala(npc, d)

  if (!mem || !temConteudo(mem)) {
    return {
      motivo: 'primeira-vez',
      de:
        npc.tratamento === 'du'
          ? `${oi}! Ich bin ${npc.nome}. Wie heißt du? ${fala.de}`
          : `${oi}! Ich bin ${npc.nome}. Wie heißen Sie? ${fala.de}`,
      pt: `${oiPt}! Eu sou ${npc.nome}. Como você se chama? ${fala.pt}`,
    }
  }

  const chamada = mem.nomeJogador ? `, ${mem.nomeJogador}` : ''
  const ultFavor = mem.favores[mem.favores.length - 1]
  const ultPresente = mem.presentes[mem.presentes.length - 1]

  const mostrarPresente =
    Boolean(ultPresente) &&
    (mem.ultimoEvento === 'presente' ||
      (mem.ultimoEvento !== 'favor' && (!ultFavor || ultPresente.dia >= ultFavor.dia)))

  if (mostrarPresente && ultPresente) {
    const label = ultPresente.rotulo || ultPresente.item
    const de = ultPresente.gostou
      ? npc.tratamento === 'du'
        ? `${oi}${chamada}! Danke noch einmal für das Geschenk! Das mag ich sehr.`
        : `${oi}${chamada}! Danke noch einmal für das Geschenk! Das gefällt mir sehr.`
      : npc.tratamento === 'du'
        ? `${oi}${chamada}! Danke noch einmal für dein nettes Geschenk.`
        : `${oi}${chamada}! Danke noch einmal für Ihr nettes Geschenk.`
    const pt = ultPresente.gostou
      ? `${oiPt}${chamada}! Agradeço de novo pelo presente — eu gosto muito dele! (${label})`
      : `${oiPt}${chamada}! Agradeço de novo pelo presente. (${label})`
    return { motivo: 'presente', de, pt }
  }

  const mostrarFavor =
    Boolean(ultFavor) &&
    (mem.ultimoEvento === 'favor' || !mostrarPresente)

  if (mostrarFavor && ultFavor) {
    const de =
      npc.tratamento === 'du'
        ? `${oi}${chamada}! Danke noch einmal für deine Hilfe. ${fala.de}`
        : `${oi}${chamada}! Danke noch einmal für Ihre Hilfe. ${fala.de}`
    const pt = `${oiPt}${chamada}! Agradeço mais uma vez pela ajuda (${ultFavor.descricao}). ${fala.pt}`
    return { motivo: 'favor', de, pt }
  }

  if (mem.nomeJogador) {
    const de =
      npc.tratamento === 'du'
        ? `${oi}, ${mem.nomeJogador}! Schön, dich wiederzusehen. ${fala.de}`
        : `${oi}, ${mem.nomeJogador}! Schön, Sie wiederzusehen. ${fala.de}`
    const pt = `${oiPt}, ${mem.nomeJogador}! Que bom ver você de novo. ${fala.pt}`
    return { motivo: 'nome', de, pt }
  }

  const de =
    npc.tratamento === 'du'
      ? `${oi}! Schön, dich wiederzusehen. ${fala.de}`
      : `${oi}! Schön, Sie wiederzusehen. ${fala.de}`
  return {
    motivo: 'conhecido',
    de,
    pt: `${oiPt}! Que bom ver você de novo. ${fala.pt}`,
  }
}

/**
 * Relações: verifica se alguém ligado a `npc` recebeu um favor ou presente registrado em `memoriaGeral`
 * e devolve um comentário determinístico (priorizando o evento mais recente, desempate pela ordem de `npc.relacoes`).
 */
export function comentaSobre(
  npc: Morador,
  memoriaGeral: MemoriaMundo | null | undefined,
  lang: string = npc.lingua,
): ComentarioRelacao | null {
  if (!memoriaGeral || !memoriaGeral.npcs) return null
  const candidatos: { dia: string; ordem: number; comentario: ComentarioRelacao }[] = []

  npc.relacoes.forEach((rel, ordem) => {
    const mem = memoriaDe(memoriaGeral, rel.com)
    if (!mem) return
    const ultFavor = mem.favores[mem.favores.length - 1]
    const ultPresente = mem.presentes[mem.presentes.length - 1]
    if (!ultFavor && !ultPresente) return

    const alvo = moradorPorId(rel.com, lang)
    if (!alvo) return

    const escolherPresente =
      Boolean(ultPresente) &&
      (!ultFavor ||
        ultPresente.dia > ultFavor.dia ||
        (ultPresente.dia === ultFavor.dia && mem.ultimoEvento === 'presente'))

    if (escolherPresente && ultPresente) {
      const label = ultPresente.rotulo || ultPresente.item
      const de = ultPresente.gostou
        ? npc.tratamento === 'du'
          ? `${alvo.nome} hat sich sehr über dein Geschenk gefreut!`
          : `${alvo.nome} hat sich sehr über Ihr Geschenk gefreut!`
        : npc.tratamento === 'du'
          ? `${alvo.nome} hat mir von deinem Geschenk erzählt — wie aufmerksam!`
          : `${alvo.nome} hat mir von Ihrem Geschenk erzählt — wie aufmerksam!`
      const pt = ultPresente.gostou ? `${alvo.nome} ficou muito feliz com seu presente! (${label})` : `${alvo.nome} me contou do seu presente. Que atencioso! (${label})`
      candidatos.push({
        dia: ultPresente.dia,
        ordem,
        comentario: {
          sobreNpc: alvo.id,
          sobreNome: alvo.nome,
          relacao: rel.tipo,
          motivo: 'presente',
          de,
          pt,
        },
      })
      return
    }

    if (ultFavor) {
      const de =
        npc.tratamento === 'du'
          ? `${alvo.nome} hat mir erzählt, dass du geholfen hast. Echt nett von dir!`
          : `${alvo.nome} hat mir erzählt, dass Sie geholfen haben. Sehr nett von Ihnen!`
      const pt = `${alvo.nome} (${rel.nota}) me contou que você ajudou (${ultFavor.descricao}). Muito gentil da sua parte!`
      candidatos.push({
        dia: ultFavor.dia,
        ordem,
        comentario: {
          sobreNpc: alvo.id,
          sobreNome: alvo.nome,
          relacao: rel.tipo,
          motivo: 'favor',
          de,
          pt,
        },
      })
    }
  })

  if (!candidatos.length) return null
  candidatos.sort((a, b) => b.dia.localeCompare(a.dia) || a.ordem - b.ordem)
  return candidatos[0].comentario
}
