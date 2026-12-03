// Persistência do W07 no db do Artifact. Caminhos (sob data/users/<uid>/):
//   l-<lang>/scenes/<cena>   pacote de idioma gerado pelo Claude (os de de/ja/ar vêm no bundle)
//   l-<lang>/occl/<id>       conjunto de image occlusion (imagem + máscaras)
//   l-<lang>/mnemo/<cardId>  mnemônico visual de um card
//   visual/scenes/<id>       cena gerada pelo Claude, neutra de idioma (vale para todos os idiomas)
import * as db from '../store'
import { L, saveCard, bump } from '../../state'
import type { Card } from '../fsrs'
import { SCENES, sceneById } from '../../data/scenes'
import { builtinPack } from '../../data/scenes/packs'
import type { LangPack, Mnemo, OcclSet, Palace, Scene, VisRef } from './types'
import { validateScene } from './scene'
import { groupAnswer, planCards } from './occlusion'
import { logEvent } from '../events'
import { cardStatus, wordStatus } from '../lexicon'
import { sceneKnow, type Know } from './know'

const lp = (c: string, n: string) => `l-${c}/${n}`
const packs = new Map<string, LangPack | null>()
const occl = new Map<string, OcclSet | null>()
const mnemos = new Map<string, Mnemo | null>()
let gen: Scene[] | null = null

export async function genScenes(): Promise<Scene[]> {
  if (gen) return gen
  const xs = await db.list<Scene>('visual/scenes').catch(() => [] as Scene[])
  gen = xs.filter(s => !validateScene(s).length).sort((a, b) => (a.prov.date < b.prov.date ? 1 : -1))
  return gen
}
export const allScenes = () => [...SCENES, ...(gen || [])]
export const findScene = (id: string) => sceneById(id) || gen?.find(s => s.id === id)
export function saveGenScene(s: Scene) { gen = [s, ...(gen || []).filter(x => x.id !== s.id)]; db.put('visual/scenes/' + s.id, s); bump() }
export function delGenScene(id: string) { gen = (gen || []).filter(x => x.id !== id); db.del('visual/scenes/' + id); bump() }

export const packKey = (lang: string, scene: string) => lang + '/' + scene
export function packNow(lang: string, scene: string): LangPack | null | undefined {
  return builtinPack(lang, scene) || packs.get(packKey(lang, scene))
}
export async function loadPack(lang: string, scene: string): Promise<LangPack | null> {
  const b = builtinPack(lang, scene); if (b) return b
  const k = packKey(lang, scene)
  if (!packs.has(k)) packs.set(k, await db.get<LangPack>(lp(lang, 'scenes/' + scene)).catch(() => null))
  return packs.get(k) || null
}
export function savePack(p: LangPack) { packs.set(packKey(p.lang, p.scene), p); db.put(lp(p.lang, 'scenes/' + p.scene), p); bump() }

// ---------- oclusão ----------
export async function listOccl(lang: string): Promise<OcclSet[]> {
  const xs = await db.list<OcclSet>(lp(lang, 'occl')).catch(() => [] as OcclSet[])
  xs.forEach(s => occl.set(lang + '/' + s.id, s))
  return xs.sort((a, b) => b.updated - a.updated)
}
export async function getOccl(lang: string, id: string): Promise<OcclSet | null> {
  const k = lang + '/' + id
  if (!occl.has(k)) occl.set(k, await db.get<OcclSet>(lp(lang, 'occl/' + id)).catch(() => null))
  return occl.get(k) || null
}
export const occlNow = (lang: string, id: string) => occl.get(lang + '/' + id)

/** Grava o conjunto e sincroniza os cards: grupos que continuam mantêm card e histórico FSRS. */
export function saveOccl(lang: string, set: OcclSet): { created: number; kept: number; removed: number } {
  occl.set(lang + '/' + set.id, set)
  db.put(lp(lang, 'occl/' + set.id), set)
  const d = L(lang)
  const mine = d.cards.filter(c => c.vis?.k === 'occl' && c.vis.s === set.id).map(c => ({ id: c.id, g: (c.vis as { g: number }).g }))
  const plan = planCards(set.masks, mine)
  plan.keep.forEach(({ g, id }) => {
    const c = d.cards.find(x => x.id === id)!
    const ans = groupAnswer(set.masks, g)
    if (c.lemma !== ans || c.source !== set.title) { c.lemma = ans; c.word = ans.slice(0, 40); c.source = set.title; saveCard(c, lang) }
  })
  const now = Date.now()
  plan.create.forEach((g, i) => {
    const ans = groupAnswer(set.masks, g)
    const c: Card = { id: 'v' + now.toString(36) + i, word: ans.slice(0, 40), lemma: ans, front: '', pt: '', domain: 'visual', source: set.title, created: now + i, state: 'new', vis: { k: 'occl', s: set.id, g } }
    d.cards.push(c); saveCard(c, lang)
  })
  plan.remove.forEach(id => { d.cards = d.cards.filter(c => c.id !== id); db.del(lp(lang, 'cards/' + id)) })
  if (plan.create.length) logEvent({ kind: 'card_add', modality: 'recall', result: 'done', n: plan.create.length, src: 'cenas', item: set.id, meta: { tipo: 'oclusao' } }, lang)
  if (plan.remove.length) logEvent({ kind: 'card_delete', modality: 'recall', result: 'done', n: plan.remove.length, src: 'cenas', item: set.id, meta: { tipo: 'oclusao' } }, lang)
  bump()
  return { created: plan.create.length, kept: plan.keep.length, removed: plan.remove.length }
}
export function delOccl(lang: string, id: string) {
  const d = L(lang)
  d.cards.filter(c => c.vis?.k === 'occl' && c.vis.s === id).forEach(c => db.del(lp(lang, 'cards/' + c.id)))
  d.cards = d.cards.filter(c => !(c.vis?.k === 'occl' && c.vis.s === id))
  occl.delete(lang + '/' + id); db.del(lp(lang, 'occl/' + id)); bump()
}

// ---------- cards de cena ----------
export const visKey = (v: VisRef) => v.k === 'scene' ? `s:${v.s}:${v.o}` : `o:${v.s}:${v.g}`
/** Um card por objeto da cena ainda sem card. Produção antes de virar (Carpenter & Olson 2012: imagem sozinha dá falsa confiança). */
export function addSceneCards(lang: string, s: Scene, p: LangPack, keys = s.objects.map(o => o.k)): number {
  const d = L(lang), have = new Set(d.cards.filter(c => c.vis).map(c => visKey(c.vis!)))
  const now = Date.now(); let n = 0
  keys.forEach((k, i) => {
    const it = p.items[k], o = s.objects.find(x => x.k === k)
    const vis: VisRef = { k: 'scene', s: s.id, o: k }
    if (!it || !o || have.has(visKey(vis))) return
    const c: Card = { id: 'v' + now.toString(36) + i, word: it.lemma.slice(0, 40), lemma: it.w, front: '', pt: o.pt, translit: [it.reading, it.translit].filter(Boolean).join(' · ') || undefined, domain: 'visual', source: 'Cena: ' + s.pt, created: now + i, state: 'new', vis }
    d.cards.push(c); saveCard(c, lang); n++
  })
  if (n) logEvent({ kind: 'card_add', modality: 'recall', result: 'done', n, src: 'cenas', item: s.id, meta: { tipo: 'cena' } }, lang)
  bump(); return n
}
export const sceneCardCount = (lang: string, sceneId: string) => (L(lang)?.cards || []).filter(c => c.vis?.k === 'scene' && c.vis.s === sceneId).length

// ---------- mnemônicos ----------
export async function getMnemo(lang: string, cardId: string): Promise<Mnemo | null> {
  const k = lang + '/' + cardId
  if (!mnemos.has(k)) mnemos.set(k, await db.get<Mnemo>(lp(lang, 'mnemo/' + cardId)).catch(() => null))
  return mnemos.get(k) || null
}
export function saveMnemo(lang: string, cardId: string, m: Mnemo) { mnemos.set(lang + '/' + cardId, m); db.put(lp(lang, 'mnemo/' + cardId), m); bump() }

// ---------- palácio da memória (experimental) ----------
const palaces = new Map<string, Palace | null>()
export async function getPalace(lang: string, scene: string): Promise<Palace | null> {
  const k = lang + '/' + scene
  if (!palaces.has(k)) palaces.set(k, await db.get<Palace>(lp(lang, 'palace/' + scene)).catch(() => null))
  return palaces.get(k) || null
}
export function savePalace(p: Palace) { palaces.set(p.lang + '/' + p.scene, p); db.put(lp(p.lang, 'palace/' + p.scene), p, 400); bump() }
export function delPalace(lang: string, scene: string) { palaces.set(lang + '/' + scene, null); db.del(lp(lang, 'palace/' + scene)); bump() }

// ---------- "o que já sei" (fatia 3) ----------
/** Estado de cada objeto da cena no idioma aberto: card da cena e léxico (ver know.ts). */
export function sceneKnowNow(lang: string, s: Scene): Record<string, Know> {
  const d = L(lang)
  if (!d) return {}
  const cards = new Map((d.cards || []).filter(c => c.vis?.k === 'scene' && c.vis.s === s.id).map(c => [(c.vis as { o: string }).o, c]))
  return sceneKnow(s, packNow(lang, s.id), k => { const c = cards.get(k); return c ? cardStatus(c) : undefined }, w => wordStatus(d, w))
}
