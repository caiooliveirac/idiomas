// Encontros (I-88, adendo do Meta) gerados pelo W11 no contrato do W01 (`encounterEvent`, D-32):
// um evento por tentativa com as palavras da frase-alvo em `items` (forma `norm`, a mesma do léxico).
// A atividade em si (dictation/shadowing/listen) já é registrada pelo W01 em Train.tsx; aqui só o encontro.
// O que o reconhecedor (ou o ditado digitado) não trouxe vai em meta.missed ("a|b|c"), sem mudar a semântica
// de `result` (o contrato fixa 'done' para encounter).
import { tokenize, norm } from '../text'
import { encounterEvent, type EventInput } from '../events'
import { units, type Report } from './compare'
import type { Mod } from './cycle'

const MODALITY: Record<Mod, 'listen' | 'write' | 'speak'> = { ouvir: 'listen', digitar: 'write', falar: 'speak' }
const VIA: Record<Mod, string> = { ouvir: 'listen', digitar: 'dictation', falar: 'shadowing' }

/**
 * Palavras da frase: [forma do léxico (norm), unidades da comparação], sem repetição. As unidades vêm de
 * `units()`, a mesma função do compare: "L'hôpital" vira ["l", "hôpital"] e "ที่" um único grupo com as marcas.
 */
export function sentenceWords(t: string, code: string): [string, string[]][] {
  const seen = new Set<string>(), out: [string, string[]][] = []
  for (const x of tokenize(t, code)) {
    if (!x.word) continue
    const lex = norm(x.t); if (!lex || seen.has(lex)) continue
    seen.add(lex); out.push([lex, units(x.t, code)])
  }
  return out
}

/** Encontro de uma tentativa. `report` (quando houve transcrição) marca as palavras que não apareceram. */
export function speechEncounter(target: string, code: string, mod: Mod, opts: { report?: Report; src?: string; stage?: string } = {}): EventInput | null {
  const words = sentenceWords(target, code)
  const r = opts.report
  const missed: string[] = []
  if (r) {
    const gone = new Set(r.unit === 'word' ? r.ops.filter(o => (o.op === 'miss' || o.op === 'sub') && o.ref).map(o => o.ref!) : r.missing)
    for (const [lex, us] of words) if (us.some(u => gone.has(u))) missed.push(lex)
  }
  const meta: Record<string, string | number | boolean> = { via: VIA[mod], w11: 1 }
  if (r) { meta.missed = missed.join('|'); meta.asr = mod === 'falar' }
  if (opts.stage) meta.stage = opts.stage
  return encounterEvent(words.map(w => w[0]), { item: 'frase:' + target.slice(0, 80), modality: MODALITY[mod], src: opts.src || 'treino', meta })
}
