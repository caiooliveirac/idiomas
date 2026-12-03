// W07 · Cenas visuais e image occlusion: tipos compartilhados.
// Coordenadas de cena em unidades da tela (w × h, padrão 800 × 500); coordenadas de máscara normalizadas 0–1.

/** Primitiva de desenho. Só números e cores: nada de markup cru, então o SVG gerado pelo Claude é seguro por construção. */
export type Prim =
  | ['r', number, number, number, number, string, number?]       // retângulo x y w h cor raio?
  | ['c', number, number, number, string]                         // círculo cx cy r cor
  | ['e', number, number, number, number, string]                 // elipse cx cy rx ry cor
  | ['p', string, string]                                         // polígono "x,y x,y …" cor
  | ['l', number, number, number, number, string, number?]       // linha x1 y1 x2 y2 cor espessura?

export type Rel = 'on' | 'under' | 'in' | 'above' | 'left_of' | 'right_of' | 'next_to'
export const RELS: Rel[] = ['on', 'under', 'in', 'above', 'left_of', 'right_of', 'next_to']
export const REL_PT: Record<Rel, string> = { on: 'em cima de', under: 'embaixo de', in: 'dentro de', above: 'acima de', left_of: 'à esquerda de', right_of: 'à direita de', next_to: 'ao lado de' }

export interface SceneObj { k: string; pt: string; shapes: Prim[]; kind?: 'obj' | 'person' | 'animal' | 'place' }
export interface Relation { a: string; rel: Rel; b: string }
export interface Action { who: string; verb: string; obj?: string }
export interface Provenance { by: 'claude-autor' | 'claude-gerado' | 'usuario'; date: string; note?: string }

export interface Scene {
  id: string; v: 1; pt: string; env: string; w: number; h: number
  bg: Prim[]; objects: SceneObj[]; relations: Relation[]; actions: Action[]; prov: Provenance
}

/** Vocabulário de uma cena num idioma. rel[i] descreve scene.relations[i]; act[i] descreve scene.actions[i]. */
export interface LangPack {
  lang: string; scene: string; v: 1
  items: Record<string, { w: string; lemma: string; translit?: string; reading?: string; forms?: string[] /* aceitas no Lembrar */ }>
  rel: string[]
  ins: { t: string; a: string }[]
  act: { t: string; a: string }[]
  prov: Provenance
}

export interface Box { x: number; y: number; w: number; h: number }

export interface Mask { id: string; shape: 'rect' | 'ellipse'; x: number; y: number; w: number; h: number; label: string; g: number }
export type OcclMode = 'ao' | 'oa' // ao: esconder todas, adivinhar uma · oa: esconder uma, adivinhar uma (nomes do image-occlusion-enhanced)
export interface OcclSet { id: string; title: string; img: string; iw: number; ih: number; masks: Mask[]; mode: OcclMode; created: number; updated: number; scene?: string
  /** maior grupo que já existiu: grupos apagados não são reaproveitados */
  maxG?: number }

/** Referência visual guardada no card do FSRS (campo opcional `vis`). */
export type VisRef = { k: 'scene'; s: string; o: string } | { k: 'occl'; s: string; g: number }

export interface Mnemo { caption: string; shapes: Prim[]; w: number; h: number; keyword?: string }

/** Palácio da memória (experimental): uma cena vira o palácio; a rota passa pelos objetos (loci), 1 palavra por locus. */
export interface PalaceStop { o: string; card: string; word: string; pt?: string; story?: string }
export interface Palace { scene: string; lang: string; stops: PalaceStop[]; created: number; walks: number }
