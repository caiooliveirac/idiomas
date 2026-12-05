// Um único save por idioma para Cidade e Mundo. Sem debounce nestas ações discretas.
// O diário de entrega (na própria memória) permite completar uma gravação interrompida
// entre o inventário global e a memória: applyOp é idempotente e o snapshot anterior
// só é substituído quando a remoção terminou.
import * as db from '../../store'
import { cleanInventory, INV_PATH, BONDS_PATH } from '../save'
import { WORLD_CATALOG } from '../stories'
import { moradorPorId } from './elenco'
import { cleanMemoriaMundo, memoriaVazia, memoriaDe, registrarConversa } from './memoria'
import { cleanRelogio } from './relogio'
import { aplicarPresente, prepararPresente, idEntrega, type EntregaNpc } from './interacoes'
import type { Inventory } from '../items'
import type { MemoriaMundo, Morador, RelogioEstado } from './types'

export const relogioPath = (lang: string) => `l-${lang}/rpg/npc/relogio`
export const memoriaPath = (lang: string) => `l-${lang}/rpg/npc/memoria`
export const CLOCK_EVENT = 'idiomas:rpg-relogio'

// Uma fila única também cobre desmontar a vista e abrir a outra enquanto o banco remoto
// ainda está gravando. O store.setNow lança falhas, ao contrário do fallback local de put.
let pending: Promise<unknown> = Promise.resolve()
function serial<T>(f: () => Promise<T>): Promise<T> {
  const next = pending.then(f)
  pending = next.catch(() => {})
  return next
}

function avisarRelogio(lang: string, clock: RelogioEstado) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CLOCK_EVENT, { detail: { lang, clock } }))
}

export async function loadRelogio(lang: string): Promise<RelogioEstado> {
  await pending
  await db.idle()
  const raw = await db.get(relogioPath(lang))
  if (raw !== null) return cleanRelogio(raw)
  // t2 gravava o mesmo deslocamento com outro nome. Nunca importar o relógio global de t3:
  // aquele documento não informa a língua/região de origem.
  const antigo = await db.get(`l-${lang}/rpg/npc-clock`)
  return cleanRelogio({ avancoMin: antigo?.offsetMin })
}

export async function saveRelogio(lang: string, estado: RelogioEstado, _debounceMs = 0): Promise<boolean> {
  const clock = cleanRelogio(estado)
  return serial(async () => {
    await db.setNow(relogioPath(lang), clock)
    avisarRelogio(lang, clock)
    return true
  })
}

export async function saveMemoria(lang: string, mundo: MemoriaMundo, _debounceMs = 0): Promise<boolean> {
  const clean = cleanMemoriaMundo(mundo, lang)
  return serial(async () => {
    await db.setNow(memoriaPath(lang), clean)
    return true
  })
}

// Importa somente fatos com ID canônico. O elenco provisório de t2 não foi publicado.
function migrarMemoria(raw: unknown, lang: string): MemoriaMundo {
  const old = raw as { porNpc?: Record<string, any> } | null
  if (!old?.porNpc || typeof old.porNpc !== 'object') return memoriaVazia()
  const npcs = Object.fromEntries(Object.entries(old.porNpc).flatMap(([id, m]) => {
    if (!moradorPorId(id, lang) || !m || typeof m !== 'object') return []
    const notas = Array.isArray(m.notas) ? m.notas : []
    return [[id, {
      nomeJogador: m.nomeJogador,
      favores: notas.filter(n => n?.tipo === 'favor').map(n => ({ id: n.detalhe, descricao: n.rotuloPt, dia: typeof n.quando === 'string' ? n.quando.slice(0, 10) : '' })),
      presentes: Array.isArray(m.itensRecebidos) ? m.itensRecebidos.map((p: any) => ({
        item: p?.itemId, rotulo: p?.nomeDe, dia: typeof p?.quando === 'string' ? p.quando.slice(0, 10) : '',
      })) : [],
      ultimaConversa: m.ultimaConversa && { assunto: m.ultimaConversa.tituloPt, dia: typeof m.ultimaConversa.quando === 'string' ? m.ultimaConversa.quando.slice(0, 10) : '' },
    }]]
  }))
  return cleanMemoriaMundo({ v: 1, npcs }, lang)
}

function entregaValida(raw: unknown, lang: string): EntregaNpc | null {
  const e = raw as EntregaNpc | null
  if (!e || typeof e !== 'object' || typeof e.npcId !== 'string' || typeof e.itemId !== 'string' ||
    !moradorPorId(e.npcId, lang) || !WORLD_CATALOG.has(e.itemId) || e.itemId === 'euro' || WORLD_CATALOG.get(e.itemId)?.protegido ||
    typeof e.opId !== 'string' || !e.opId.startsWith(`npc-gift:${e.npcId}:${e.itemId}:`) ||
    !/^\d+$/.test(e.opId.slice(e.opId.lastIndexOf(':') + 1)) ||
    typeof e.dia !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.dia)) return null
  const d = new Date(e.dia + 'T00:00:00Z')
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== e.dia) return null
  return e
}

async function completarEntrega(lang: string, memoria: MemoriaMundo, inv: Inventory, entrega: EntregaNpc) {
  const npc = moradorPorId(entrega.npcId, lang)!
  const r = aplicarPresente(memoria, inv, WORLD_CATALOG, npc, entrega)
  if (!r.ok) throw new Error(r.motivo)
  if (r.inv !== inv) await db.setNow(INV_PATH, r.inv, true)
  await db.setNow(memoriaPath(lang), cleanMemoriaMundo(r.memoria, lang))
  return { memoria: r.memoria, inv: r.inv }
}

/** Leitura nunca converte falha de rede em save vazio. Recupera também entrega interrompida. */
async function loadMemoryState(lang: string): Promise<{ memoria: MemoriaMundo; inv?: Inventory }> {
  await db.idle()
  const raw = await db.get(memoriaPath(lang))
  if (raw === null) {
    let memoria = migrarMemoria(await db.get(`l-${lang}/rpg/npc-memory`), lang)
    // t3 escrevia uma marca de conversa alemã em bonds. Importa somente essa marca,
    // não capítulos, pontos, datas de vínculo ou afetos; o documento antigo fica intacto.
    if (lang === 'de') {
      const oldBonds = await db.get(BONDS_PATH)
      for (const npcId of Object.keys(oldBonds?.bonds || {})) {
        if (!moradorPorId(npcId, lang) || memoriaDe(memoria, npcId).ultimaConversa) continue
        const bond = oldBonds?.bonds[npcId]
        if (typeof bond?.visto === 'string' && Array.isArray(bond.memoria) &&
            bond.memoria.some((n: any) => typeof n?.fato === 'string' && n.fato.startsWith('conversa-praca:')))
          memoria = registrarConversa(memoria, npcId, 'Encontro na praça', bond.visto)
      }
    }
    return { memoria }
  }
  const memoria = cleanMemoriaMundo(raw, lang)
  const entrega = entregaValida(raw?.entregaPendente, lang)
  if (!entrega) return { memoria }
  db.flushDelayed()
  await db.idle()
  const inv = cleanInventory(await db.get(INV_PATH))
  if (!inv.ops.includes(entrega.opId) && (entrega.opId !== idEntrega(inv, entrega.npcId, entrega.itemId) || !(inv.items[entrega.itemId] >= 1))) {
    await db.setNow(memoriaPath(lang), memoria)
    return { memoria, inv }
  }
  return completarEntrega(lang, memoria, inv, entrega)
}

export async function loadMemoria(lang: string): Promise<MemoriaMundo> {
  return (await serial(() => loadMemoryState(lang))).memoria
}

export async function loadEstadoNpc(lang: string) {
  const [relogio, m] = await Promise.all([loadRelogio(lang), serial(() => loadMemoryState(lang))])
  return { relogio, ...m }
}

/** Uma única entrega por vez no cliente. Não confirma sucesso antes das duas gravações. */
export async function salvarPresente(lang: string, memoria: MemoriaMundo, inv: Inventory, npc: Morador, itemId: string, d: Date) {
  return serial(async () => {
    db.flushDelayed() // não deixar o save antigo de rpg/inv sobrescrever a remoção
    await db.idle()
    const atual = cleanInventory(await db.get(INV_PATH))
    // Uma vista antiga (ou toque duplicado) não pode repor nem remover outro exemplar.
    const entrega = prepararPresente(inv, npc, itemId, d)
    if (atual.ops.length !== inv.ops.length || !atual.ops.every((op, i) => op === inv.ops[i]) || atual.ops.includes(entrega.opId))
      throw new Error('A bolsa mudou. Reabra a ficha antes de presentear.')
    if (Object.keys(atual.items).length !== Object.keys(inv.items).length ||
        Object.entries(atual.items).some(([id, n]) => inv.items[id] !== n))
      throw new Error('A bolsa mudou. Reabra a ficha antes de presentear.')
    const anterior = cleanMemoriaMundo(memoria, lang)
    const r = aplicarPresente(anterior, atual, WORLD_CATALOG, npc, entrega)
    if (!r.ok || r.inv === atual || r.memoria === anterior) throw new Error('Não foi possível entregar o item.')
    await db.setNow(memoriaPath(lang), { ...anterior, entregaPendente: entrega })
    return completarEntrega(lang, anterior, atual, entrega)
  })
}
