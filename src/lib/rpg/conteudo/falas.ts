// Falas do jogo como lista plana, para duas perguntas que não precisam de navegador nem de crédito:
// 1) que falas já têm mp3 dirigido (audio/<lang>/npc/script.json, chave <pack>/<fala>/<faixa> ou
//    memoria/<npc>/<fato>) e quais mudaram de texto depois do áudio pago (o mp3 deixa de tocar);
// 2) se cada fala contém ao menos um chunk de cada unidade que diz ensinar (regra 2 de
//    docs/rpg-arquiteto-falas.md), na fala ou nas opções.
import type { StoryPack } from '../stories'
import type { PilotLevel } from '../pilot'
import { hasChunk, unitById } from '../curriculum'

export interface FalaPlana {
  chave: string // a mesma do roteiro de voz: <pack>/<fala>/<faixa> ou memoria/<npc>/<fato>
  pack: string
  lingua: string
  npc?: string
  texto: string
  opcoes?: string[]
  ensina?: string[]
}

export interface Clip { key?: string; de: string; file: string }

export function falasDoJogo(packs: readonly StoryPack[]): FalaPlana[] {
  const out = new Map<string, FalaPlana>()
  for (const p of packs) {
    const quests = [...new Set([
      ...(p.diario || []).map(h => h.id),
      ...(p.bonds || []).flatMap(b => b.capitulos.map(c => c.quest)),
      ...(p.arcos || []).flatMap(a => a.capitulos.map(c => c.quest)),
    ])]
    for (const q of quests) {
      const s = p.story(q, 'A0')
      for (const n of s?.def.nos || []) for (const e of n.saidas) {
        const l = s!.lineFor(e.id)
        if (!l) continue
        for (const faixa of ['A0', 'B1'] as PilotLevel[]) {
          const v = l.nivel[faixa]
          const chave = `${p.id}/${l.id}/${faixa}`
          if (v && !out.has(chave)) out.set(chave, { chave, pack: p.id, lingua: l.lingua, npc: l.npc, texto: v.fala, opcoes: v.opcoes, ensina: v.ensina })
        }
      }
    }
    for (const [npc, m] of Object.entries(p.memoria || {})) for (const [fato, f] of Object.entries(m)) {
      const chave = `memoria/${npc}/${fato}`
      const lingua = 'de' in f ? 'de' : 'fr'
      if (!out.has(chave)) out.set(chave, { chave, pack: p.id, lingua, npc, texto: (f as Record<string, string>)[lingua] })
    }
  }
  return [...out.values()]
}

export interface Cobertura { pack: string; total: number; comMp3: number; mudou: string[]; semMp3: string[] }

/** Por pacote: falas com mp3 que ainda bate, com mp3 de texto antigo (mudou) e sem mp3. */
export function coberturaAudio(falas: readonly FalaPlana[], clips: readonly Clip[]): Cobertura[] {
  const porChave = new Map(clips.filter(c => c.key).map(c => [c.key!, c]))
  const por = new Map<string, Cobertura>()
  for (const f of falas) {
    const c = por.get(f.pack) || por.set(f.pack, { pack: f.pack, total: 0, comMp3: 0, mudou: [], semMp3: [] }).get(f.pack)!
    c.total++
    const clip = porChave.get(f.chave)
    if (!clip) c.semMp3.push(f.chave)
    else if (clip.de !== f.texto) c.mudou.push(f.chave)
    else c.comMp3++
  }
  return [...por.values()].sort((a, b) => a.pack.localeCompare(b.pack))
}

/** Falas cujo texto (ou opções) não contém nenhum chunk de uma unidade que dizem ensinar. */
export function semChunk(falas: readonly FalaPlana[]): string[] {
  const out: string[] = []
  for (const f of falas) for (const u of f.ensina || []) {
    const unit = unitById(u)
    if (!unit) { out.push(`${f.chave}: unidade ${u} inexistente`); continue }
    if (!unit.chunks.some(c => [f.texto, ...(f.opcoes || [])].some(t => hasChunk(t, c.t)))) out.push(`${f.chave}: nenhum chunk de ${u}`)
  }
  return out
}
