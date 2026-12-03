// Ciclo Ouvir → Digitar → Falar do mesmo item (I-32). Lógica pura: escolhe a próxima modalidade que o item
// ainda não provou e o próximo item a treinar. O histórico fica em l-<lang>/meta/speech (ver history.ts).

export type Mod = 'ouvir' | 'digitar' | 'falar'
export const MODS: Mod[] = ['ouvir', 'digitar', 'falar']
export const MOD_PT: Record<Mod, string> = { ouvir: 'Ouvir', digitar: 'Digitar', falar: 'Falar' }

/** Uma tentativa: s = 0–1 (ouvir: autoavaliação; digitar: cobertura do ditado; falar: cobertura do reconhecedor). self = autoavaliação de ritmo/fluidez na fala (0–2). */
export interface Try { m: Mod; s: number; d: string; self?: number; asr?: boolean }
export interface ItemRec { t: string; src?: string; h: Try[] }
export interface SpeechMeta { v: 1; items: Record<string, ItemRec> }

export const emptyMeta = (): SpeechMeta => ({ v: 1, items: {} })
export const MAX_ITEMS = 300
export const MAX_TRIES = 12
/** Limiar para considerar a modalidade provada. A fala sem reconhecedor (só autoavaliação) prova com "saiu natural". */
export const PASS = 0.9

/** Chave estável e curta para a frase (djb2 em base 36). */
export function keyOf(t: string): string {
  let h = 5381
  const s = t.trim().normalize('NFC')
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return 'k' + (h >>> 0).toString(36)
}

export function record(meta: SpeechMeta, t: string, tr: Try, src?: string): ItemRec {
  const k = keyOf(t)
  const rec = meta.items[k] || (meta.items[k] = { t, src, h: [] })
  rec.h = [...rec.h, { ...tr, s: Math.max(0, Math.min(1, +tr.s.toFixed(3))) }].slice(-MAX_TRIES)
  prune(meta)
  return rec
}

/** Mantém o documento pequeno: descarta os itens com tentativa mais antiga. */
export function prune(meta: SpeechMeta, max = MAX_ITEMS) {
  const ks = Object.keys(meta.items)
  if (ks.length <= max) return
  ks.sort((a, b) => lastDate(meta.items[a]).localeCompare(lastDate(meta.items[b])))
  ks.slice(0, ks.length - max).forEach(k => delete meta.items[k])
}
const lastDate = (r: ItemRec) => r.h.at(-1)?.d || ''

/** A modalidade está provada se uma das 3 últimas tentativas dela passou do limiar. */
export function proven(rec: ItemRec | undefined, m: Mod): boolean {
  if (!rec) return false
  return rec.h.filter(x => x.m === m).slice(-3).some(x => x.s >= PASS)
}

/** Próxima modalidade do item: a primeira ainda não provada na ordem Ouvir → Digitar → Falar; null quando as três estão provadas. */
export function nextMod(rec: ItemRec | undefined): Mod | null {
  return MODS.find(m => !proven(rec, m)) || null
}

export const stage = (rec: ItemRec | undefined) => MODS.filter(m => proven(rec, m)).length

/**
 * Escolhe o próximo item: primeiro os já começados e não concluídos (terminar o ciclo vale mais que abrir outro),
 * depois os novos na ordem do pool (que já vem do nível do aluno), e por fim, se tudo estiver concluído,
 * o concluído há mais tempo (revisão). `skip` evita repetir a frase que acabou de sair.
 */
export function pick<T extends { t: string }>(pool: T[], meta: SpeechMeta, skip?: string): (T & { mod: Mod }) | null {
  const c = pool.filter(p => p.t !== skip)
  if (!c.length) return pool[0] ? { ...pool[0], mod: nextMod(meta.items[keyOf(pool[0].t)]) || 'ouvir' } : null
  const rec = (p: T) => meta.items[keyOf(p.t)]
  const started = c.filter(p => rec(p) && nextMod(rec(p))).sort((a, b) => stage(rec(b)) - stage(rec(a)))
  if (started[0]) return { ...started[0], mod: nextMod(rec(started[0]))! }
  const fresh = c.find(p => !rec(p))
  if (fresh) return { ...fresh, mod: 'ouvir' }
  const old = [...c].sort((a, b) => lastDate(rec(a)!).localeCompare(lastDate(rec(b)!)))[0]
  return { ...old, mod: 'ouvir' }
}

/** Resumo para a UI. */
export function summary(meta: SpeechMeta) {
  const all = Object.values(meta.items)
  return { items: all.length, done: all.filter(r => !nextMod(r)).length, byMod: Object.fromEntries(MODS.map(m => [m, all.filter(r => proven(r, m)).length])) as Record<Mod, number> }
}
