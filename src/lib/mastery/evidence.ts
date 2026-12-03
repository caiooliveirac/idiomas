// W09 · Adaptador: eventos do W01 (src/lib/events.ts) → evidências de domínio. Puro e testado.
// Mapa (spec §3), confirmado contra o schema real do W01:
//   review (grade)                 → rcl em w:<lema do card>; grade ≥ 2 = acerto; com hints → rec.
//                                    Se a revisão veio ≥ 21 d depois da anterior, também ret.
//   mark_word (meta.on = true)     → cmp falha em w:<forma> (marcou como desconhecida lendo).
//   encounter (read/listen)        → cmp acerto fraco (w = 0,3) só para lemas que já são itens (cards),
//                                    menos os que foram marcados como desconhecidos no mesmo texto.
//   output_recast (meta.cats/used) → prd em c:<categoria>: cats = erros, used = usadas certas. Acerto em
//                                    modalidade nova (fala depois de escrita, por ex.) também conta trf.
//   demais kinds                   → sem evidência de domínio (exposição ou atividade sem nota).
import type { LearningEvent } from '../events'
import type { Evidence } from './types'
import { norm } from '../text'

export const RET_DAYS = 21
export const ENCOUNTER_W = 0.3
export const splitList = (v: unknown) => String(v ?? '').split('|').map(s => s.trim()).filter(Boolean)

export interface EvidenceCtx { lemmaOfCard: (id: string) => string | undefined; isItem?: (item: string) => boolean }

export function fromEvents(evs: LearningEvent[], ctx: EvidenceCtx): Evidence[] {
  const out: Evidence[] = []
  const sorted = [...evs].sort((a, b) => a.t - b.t)
  // palavras marcadas como desconhecidas por texto (estado final), para não contar acerto no encounter do mesmo texto
  const marked = new Map<string, Set<string>>()
  for (const e of sorted) if (e.kind === 'mark_word' && e.item) {
    const txt = String(e.meta?.text || ''); const s = marked.get(txt) || new Set<string>()
    if (e.meta?.on === false) s.delete(norm(e.item)); else s.add(norm(e.item))
    marked.set(txt, s)
  }
  const okMods = new Map<string, Set<string>>()
  for (const e of sorted) {
    switch (e.kind) {
      case 'review': {
        const lemma = e.item ? ctx.lemmaOfCard(e.item) : undefined
        if (!lemma || !e.grade) break
        const item = 'w:' + norm(lemma), ok = e.grade >= 2
        out.push({ t: e.t, item, level: e.hints ? 'rec' : 'rcl', ok, hints: e.hints, modality: e.modality })
        if (!e.hints && e.rv && e.rv.elapsed >= RET_DAYS) out.push({ t: e.t, item, level: 'ret', ok, modality: e.modality })
        break
      }
      case 'mark_word':
        if (e.item && e.meta?.on !== false && (e.src === 'ler' || e.meta?.on === true)) out.push({ t: e.t, item: 'w:' + norm(e.item), level: 'cmp', ok: false, modality: e.modality })
        break
      case 'encounter': {
        if (!ctx.isItem) break
        const skip = marked.get(String(e.item || '')) || new Set<string>()
        for (const f of e.items || []) { const item = 'w:' + norm(f); if (!skip.has(norm(f)) && ctx.isItem(item)) out.push({ t: e.t, item, level: 'cmp', ok: true, w: ENCOUNTER_W, modality: e.modality }) }
        break
      }
      case 'output_recast': {
        for (const c of splitList(e.meta?.cats)) out.push({ t: e.t, item: 'c:' + c, level: 'prd', ok: false, modality: e.modality })
        for (const c of splitList(e.meta?.used)) {
          const item = 'c:' + c, mods = okMods.get(item) || new Set<string>()
          out.push({ t: e.t, item, level: 'prd', ok: true, modality: e.modality })
          if (mods.size && !mods.has(e.modality)) out.push({ t: e.t, item, level: 'trf', ok: true, modality: e.modality })
          mods.add(e.modality); okMods.set(item, mods)
        }
        break
      }
    }
  }
  return out
}

/** Tentativas para a métrica de acerto na 1ª tentativa (por tópico = domínio do card). */
export function attempts(evs: LearningEvent[], topicOfCard: (id: string) => string | undefined) {
  return evs.filter(e => e.kind === 'review' && e.item && e.grade).map(e => ({ t: e.t, item: e.item!, topic: topicOfCard(e.item!) || 'geral', ok: e.grade! >= 2, hints: e.hints }))
}

/** Primeiro registro de recast com categorias no log: erros do gapEx anteriores a ele entram como evidência legada. */
export const legacyCutoff = (evs: LearningEvent[]) => evs.filter(e => e.kind === 'output_recast' && e.meta?.cats !== undefined).reduce((m, e) => Math.min(m, e.t), Infinity)

/** Momento da última falha (Errei) de cada card, para a recência dos vizinhos confundíveis. */
export function lastFailures(evs: LearningEvent[]) {
  const m = new Map<string, number>()
  for (const e of evs) if (e.kind === 'review' && e.item && e.grade === 1) m.set(e.item, Math.max(m.get(e.item) || 0, e.t))
  return m
}
