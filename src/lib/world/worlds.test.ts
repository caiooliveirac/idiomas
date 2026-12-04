// W21 (D-85): planta da cidade, falas e licença do kit 3D.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { DE_WORLD, worldFor, colliders, resolve, placeNpcs, nearest, doorOf } from './worlds'
import { stations, npcs, greet, type CityIn } from '../game/city'
import { MISSIONS } from '../../data/missions'
import { LANGS } from '../languages'
import kit from './kit.json'
import hdList from './hd-buildings.json'

const city: CityIn = {
  due: 4, newCards: 2, combos: [{ id: 'triade', title: 'Tríade', have: 1, need: 3, next: 'Leia um texto', go: 'ler', done: false, locked: false } as never],
  beast: { def: { name: 'Vergissmeinnicht', weak: 'ouvir', lore: '' }, hp: 100, left: 60, defeated: false } as never,
  quests: [
    { kind: 'ler', label: 'Ler um texto', why: 'Input do dia', go: 'ler', done: false } as never,
    { kind: 'falar', label: 'Falar 2 min', why: 'Produção', go: 'produzir', done: true } as never,
    { kind: 'chefe', label: 'Chefe', why: 'Semana', go: 'campanha', done: false } as never,
  ],
  leech: { state: 'open', open: [{ lemma: 'Verantwortung' }] } as never,
}

describe('mundo alemão', () => {
  const st = stations(city)

  it('tem uma porta para cada prédio da Campanha', () => {
    const inWorld = new Set([...DE_WORLD.buildings.map(b => b.station), ...DE_WORLD.props.map(p => p.station)].filter(Boolean))
    for (const s of st) expect(inWorld.has(s.id), s.id).toBe(true)
  })

  it('só oferece missões que existem', () => {
    const ids = new Set(MISSIONS.map(m => m.id))
    for (const m of DE_WORLD.missionNpcs) expect(ids.has(m.mission), m.mission).toBe(true)
    for (const b of DE_WORLD.buildings) if (b.mission) expect(ids.has(b.mission), b.mission).toBe(true)
  })

  it('prédios não se sobrepõem e cabem no mapa', () => {
    const { boxes } = colliders(DE_WORLD, DE_WORLD.decor)
    for (let i = 0; i < boxes.length; i++) {
      const a = boxes[i]
      expect(a.x0).toBeGreaterThan(-DE_WORLD.W / 2); expect(a.x1).toBeLessThan(DE_WORLD.W / 2)
      expect(a.z0).toBeGreaterThan(-DE_WORLD.D / 2); expect(a.z1).toBeLessThan(DE_WORLD.D / 2)
      for (let j = i + 1; j < boxes.length; j++) {
        const b = boxes[j], overlap = a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1
        const nm = (k: number) => DE_WORLD.buildings[k]?.id ?? `casa de fundo ${k}`
        expect(overlap, `${nm(i)} × ${nm(j)}`).toBe(false)
      }
    }
  })

  it('sem o pacote HD não sobra obstáculo invisível dos enfeites', () => {
    const lite = colliders(DE_WORLD), full = colliders(DE_WORLD, DE_WORLD.decor)
    expect(lite.boxes.length).toBe(DE_WORLD.buildings.length)
    expect(full.boxes.length + full.circles.length).toBeGreaterThan(lite.boxes.length + lite.circles.length)
    const [x, z] = resolve(DE_WORLD, lite, -6.2, 5.4)
    expect(Math.hypot(x + 6.2, z - 5.4)).toBeLessThan(1e-6)
  })

  it('portas, início e moradores de missão ficam em chão livre', () => {
    const col = colliders(DE_WORLD, DE_WORLD.decor)
    const free = (x: number, z: number) => { const [rx, rz] = resolve(DE_WORLD, col, x, z); return Math.hypot(rx - x, rz - z) < 1e-6 }
    expect(free(DE_WORLD.spawn.x, DE_WORLD.spawn.z)).toBe(true)
    for (const b of DE_WORLD.buildings) { const d = doorOf(b); expect(free(d.x, d.z), b.id).toBe(true) }
    for (const m of DE_WORLD.missionNpcs) expect(free(m.x, m.z), m.mission).toBe(true)
  })

  it('resolve tira o boneco de dentro de um prédio', () => {
    const col = colliders(DE_WORLD), b = DE_WORLD.buildings[0]
    const [x, z] = resolve(DE_WORLD, col, b.x, b.z)
    const box = col.boxes[0]
    expect(x <= box.x0 || x >= box.x1 || z <= box.z0 || z >= box.z1).toBe(true)
  })

  it('coloca cada NPC da Campanha sem empilhar, com nome alemão e fala no idioma-alvo', () => {
    const list = npcs('de', city), placed = placeNpcs(DE_WORLD, list)
    expect(placed.length).toBe(list.length)
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
      expect(Math.hypot(placed[i].x - placed[j].x, placed[i].z - placed[j].z), `${placed[i].npc.id} × ${placed[j].npc.id}`).toBeGreaterThan(1)
    }
    const lines = placed.map(p => DE_WORLD.say(p.npc, { lemma: 'Verantwortung', beast: 'Vergissmeinnicht', weak: 'ouvir', left: 60, text: 'Die Notaufnahme' }))
    expect(lines.join(' ')).toMatch(/Verantwortung/)
    expect(lines.join(' ')).toMatch(/Vergissmeinnicht mit 60 Lebenspunkten/)
    expect(lines.join(' ')).toMatch(/„Die Notaufnahme“/)
    // nenhuma fala alemã carrega o rótulo em português do desafio
    for (const l of lines) expect(l).not.toMatch(/Ler um texto|Falar 2 min|Missão cumprida/)
    // missão cumprida muda a fala
    const done = placed.find(p => p.npc.done)!
    expect(DE_WORLD.say(done.npc, {})).toMatch(/Gut gesprochen/)
  })

  it('o mais perto vence e nada fora do alcance', () => {
    const list = npcs('de', city), placed = placeNpcs(DE_WORLD, list)
    const m = DE_WORLD.missionNpcs[0]
    expect(nearest(DE_WORLD, placed, st, m.x + 0.5, m.z)).toMatchObject({ kind: 'mission', id: m.mission })
    const arq = DE_WORLD.buildings.find(b => b.station === 'arquivo')!, d = doorOf(arq)
    const n = nearest(DE_WORLD, [], st, d.x, d.z)
    expect(n).toMatchObject({ kind: 'station', id: 'arquivo' })
    expect(nearest(DE_WORLD, [], st, 0, 23 - 1.5)).toBe(null)
  })
})

describe('pacote HD (site)', () => {
  const people = hdList.filter(h => 'kind' in h && h.kind === 'person')
  const houses = hdList.filter(h => !('kind' in h) || h.kind !== 'person')

  it('cada casa citada na planta existe na lista do Objaverse, com autor para o crédito CC-BY', () => {
    const ids = new Set(houses.map(h => h.id))
    for (const b of DE_WORLD.buildings) if (b.hd) expect(ids.has(b.hd.id), b.hd.id).toBe(true)
    for (const d of DE_WORLD.decor || []) if (d.house) expect(ids.has(d.id), d.id).toBe(true)
    for (const h of houses) { expect(h.author).toBeTruthy(); expect(h.uid).toMatch(/^[0-9a-f]{32}$/) }
    const cr = readFileSync(new URL('../../../public/world/CREDITS.md', import.meta.url), 'utf8')
    for (const h of houses) expect(cr, h.id).toContain(h.title)
  })

  it('as pessoas realistas são CC0, com quatro aparências ou mais, e não usam o uid de uma casa', () => {
    expect(people.map(p => p.id).sort()).toEqual(['alt', 'dress', 'man', 'shirt', 'suit', 'woman'])
    const ids = new Set(houses.map(h => h.id))
    const cr = readFileSync(new URL('../../../public/world/CREDITS.md', import.meta.url), 'utf8')
    for (const p of people) {
      expect(ids.has(p.id), p.id).toBe(false)
      expect(p.author).toBeTruthy()
      expect(p.uid).toMatch(/^mh-[a-z0-9-]+$/)
      expect(p.license).toBe('CC0-1.0')
      expect(cr, p.id).toContain(p.title)
      expect(cr, p.id).toContain(p.uid)
    }
  })

  it('o gender do MakeHuman é 0 para mulher e 1 para homem, igual à pele e à roupa', () => {
    for (const p of people) {
      const skin = String(p.skin)
      const male = skin.includes('_male.')
      const female = skin.includes('_female.')
      expect(male !== female, p.id).toBe(true)
      expect(p.gender, p.id).toBe(male ? 1 : 0)
      for (const c of p.clothes) {
        if (c.startsWith('male_')) expect(male, `${p.id} ${c}`).toBe(true)
        if (c.startsWith('female_')) expect(female, `${p.id} ${c}`).toBe(true)
      }
    }
  })
})

describe('outros idiomas', () => {
  it('todos os 25 abrem uma cidade; só o alemão tem cenário próprio por enquanto', () => {
    for (const l of LANGS) {
      const w = worldFor(l.code, greet(l.code), '#c0c0c0')
      expect(w.code).toBe(l.code)
      expect(w.buildings.length).toBeGreaterThan(3)
      expect(w.full).toBe(l.code === 'de')
    }
  })
  it('a cidade genérica não mostra placa em alemão', () => {
    const w = worldFor('ja', greet('ja'), '#c0c0c0')
    const txt = [...w.buildings.map(b => b.sign?.text || ''), ...w.props.flatMap(p => p.text || []), ...w.missionNpcs.map(m => m.line + m.name)].join(' ')
    expect(txt).not.toMatch(/Stadt|Klinikum|Bühne|Wochenmarkt|Notaufnahme|Gründer/)
  })
})

describe('kit 3D', () => {
  it('cada arquivo é CC0, existe e bate com o sha256 registrado', () => {
    for (const k of kit) {
      expect(k.license).toBe('CC0-1.0')
      const b = readFileSync(new URL(`../../../public/${k.file}`, import.meta.url))
      expect(b.length, k.id).toBe(k.bytes)
      expect(createHash('sha256').update(b).digest('hex'), k.id).toBe(k.sha256)
    }
  })
  it('o kit inteiro fica abaixo de 6 MB (Artifact embutido abaixo de 16 MB, celular)', () => {
    expect(kit.reduce((s, k) => s + k.bytes, 0)).toBeLessThan(6 * 1024 * 1024)
  })
  it('os créditos citam cada arquivo', () => {
    const cr = readFileSync(new URL('../../../public/world/CREDITS.md', import.meta.url), 'utf8')
    for (const k of kit) expect(cr, k.id).toContain(k.id)
  })
})
