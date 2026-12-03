// W08 · Fatia 6: cidade do idioma em 2.5D, com prédios e NPCs que entregam desafios (D-84).
// Spec: docs/specs/W08-gamificacao.md (seção "Fatia 6").
//
// [INSPIRADO EM: mentor-residencia, src/components/HospitalHub.tsx (fb5c43e): hospital isométrico em canvas, alas que
//  abrem as páginas, bonecos 2D que andam e balão de fala dos NPCs]
// [MELHORIA: lá os NPCs eram a turma simulada (rivais inventados com XP calculado do seu ritmo). Aqui cada NPC é um
//  morador da cidade que cumprimenta no idioma-alvo e entrega um desafio REAL, tirado do estado: missão do dia, combo
//  da semana, palavra sanguessuga, fera. O desafio só se cumpre com a evidência da aba para onde ele leva (D-35).]
// Puro: a parte de desenho fica em src/views/CityMap.tsx.

import { TRACK_PT, type Track } from './economy'
import type { QuestCheck } from './quests'
import type { Combo, BeastView } from './rpg'
import type { LeechView } from './leech'

/** Cumprimento curto em cada idioma (conteúdo no idioma-alvo; a UI segue em português). */
export const GREET: Record<string, string> = {
  de: 'Hallo!', en: 'Hello!', es: '¡Hola!', fr: 'Bonjour !', it: 'Ciao!', zh: '你好！', ja: 'こんにちは！', ko: '안녕하세요!',
  ar: 'مرحبا!', ru: 'Привет!', nl: 'Hallo!', sv: 'Hej!', no: 'Hei!', da: 'Hej!', fi: 'Hei!', sr: 'Zdravo!', hu: 'Szia!',
  cs: 'Ahoj!', pl: 'Cześć!', tr: 'Merhaba!', el: 'Γεια σου!', he: '!שלום', id: 'Halo!', vi: 'Xin chào!', th: 'สวัสดี!',
}
export const greet = (code: string) => GREET[code] || 'Hallo!'

export const GRID_W = 12, GRID_H = 8

export interface Station { id: string; label: string; sub: string; go: string; x: number; y: number; w: number; d: number; h: number; badge?: string; track?: Track }

export interface CityIn {
  due: number; newCards: number; beast: BeastView | null; quests: QuestCheck[] | null; combos: Combo[]; leech: LeechView | null
}

export function stations(x: CityIn): Station[] {
  const b = x.beast
  return [
    { id: 'arquivo', label: 'Arquivo', sub: x.due ? `${x.due} cards vencidos` : 'Cards em dia', go: 'cards', x: 0.8, y: 0.8, w: 2.2, d: 1.6, h: 1.4, badge: x.due ? `! ${x.due}` : undefined, track: 'vocab' },
    { id: 'biblioteca', label: 'Biblioteca', sub: 'Textos reais e graduados', go: 'ler', x: 4.9, y: 0.6, w: 2.2, d: 1.5, h: 1.8, track: 'ler' },
    { id: 'radio', label: 'Rádio', sub: 'Escuta com perguntas', go: 'ouvir', x: 9.0, y: 0.8, w: 2.0, d: 1.6, h: 1.2, track: 'ouvir' },
    { id: 'praca', label: 'Praça', sub: 'Falar e escrever', go: 'produzir', x: 0.8, y: 5.6, w: 2.4, d: 1.6, h: 0.9, track: 'falar' },
    { id: 'ginasio', label: 'Ginásio', sub: 'Treinar e jogos', go: 'treinar', x: 4.9, y: 5.8, w: 2.2, d: 1.4, h: 1.1 },
    {
      id: 'arena', label: 'Arena', sub: b ? (b.defeated ? `${b.def.name} caiu` : `${b.def.name} · ${Math.round(b.left)}/${b.hp} HP`) : 'Fera da semana', go: '#fera',
      x: 9.0, y: 5.6, w: 2.0, d: 1.8, h: 1.5, badge: b ? (b.defeated ? '★' : `${Math.round(b.left)} HP`) : undefined,
    },
  ]
}

export interface Npc { id: string; role: string; x: number; y: number; line: string; go: string; done: boolean; tint: number }

/** Para onde cada tipo de missão leva e quem a entrega. */
const QUEST_NPC: Record<string, { role: string; near: [number, number] }> = {
  patrulha: { role: 'Arquivista', near: [3.4, 2.7] }, atraso: { role: 'Arquivista', near: [3.4, 2.7] }, resgate: { role: 'Arquivista', near: [3.4, 2.7] },
  ler: { role: 'Bibliotecária', near: [6.0, 2.8] }, escuta: { role: 'Radialista', near: [8.6, 2.9] },
  falar: { role: 'Pregoeiro', near: [3.3, 5.0] }, escrever: { role: 'Escrivã', near: [2.0, 4.6] }, chefe: { role: 'Guarda da Arena', near: [8.6, 5.0] },
}
/** O chefe semanal mora na seção #chefe da Campanha; a fera, em #fera. */
const anchor = (go: string) => (go === 'campanha' ? '#chefe' : go)

/**
 * Moradores com desafio. Um por missão do dia (até 3), um para o primeiro combo aberto, a domadora se houver
 * sanguessuga aberta e o guarda da arena. Ordem e posição estáveis para o mesmo estado.
 */
export function npcs(code: string, x: CityIn): Npc[] {
  const hi = greet(code), out: Npc[] = [], used = new Set<string>()
  const place = (role: string, near: [number, number]) => {
    let [px, py] = near, n = 0
    while (used.has(`${px.toFixed(1)},${py.toFixed(1)}`) && n++ < 6) { px += 0.9; if (px > GRID_W - 1) { px = 1.5; py += 0.8 } }
    used.add(`${px.toFixed(1)},${py.toFixed(1)}`)
    return [px, py] as const
  }
  for (const q of x.quests || []) {
    const m = QUEST_NPC[q.kind] || { role: 'Viajante', near: [6, 4] as [number, number] }
    const [px, py] = place(m.role, m.near)
    out.push({ id: 'q-' + q.kind, role: m.role, x: px, y: py, line: q.done ? `${hi} Missão cumprida: ${q.label}.` : `${hi} ${q.label}. ${q.why}`, go: anchor(q.go), done: q.done, tint: out.length })
  }
  const c = x.combos.find(k => !k.done && !k.locked)
  if (c) {
    const [px, py] = place('Mestre de Combos', [6.0, 4.2])
    out.push({ id: 'c-' + c.id, role: 'Mestre de Combos', x: px, y: py, line: `${hi} Combo da semana: ${c.title} (${c.have}/${c.need}). ${c.next}.`, go: anchor(c.go), done: false, tint: out.length })
  }
  if (x.leech && x.leech.state === 'open' && x.leech.open.length) {
    const w = x.leech.open[0]
    const [px, py] = place('Domadora', [1.6, 3.6])
    out.push({ id: 'leech', role: 'Domadora', x: px, y: py, line: `${hi} A palavra «${w.lemma}» resiste. Ela cai quando você a lembra de primeira, 7 dias depois do último erro.`, go: 'cards', done: false, tint: out.length })
  }
  if (x.beast) {
    const b = x.beast
    const [px, py] = place('Guarda da Arena', [10.4, 4.4])
    out.push({
      id: 'guarda', role: 'Guarda da Arena', x: px, y: py, go: '#fera', done: b.defeated, tint: out.length,
      line: b.defeated ? `${hi} ${b.def.name} caiu nesta semana. A próxima chega na segunda.` : `${hi} ${b.def.name} tem ${Math.round(b.left)} de HP. É fraca contra ${TRACK_PT[b.def.weak]}.`,
    })
  }
  return out
}
