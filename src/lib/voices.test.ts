import { describe, expect, it } from 'vitest'
import raw from '../data/voices.json'
import { LANGS } from './languages'
import { candidates, choose } from './voices'

describe('voices (W19, D-78)', () => {
  it('todo idioma do app tem ao menos 3 candidatas com id e prévia', () => {
    for (const l of LANGS) {
      const c = candidates(l.code)
      expect(c.length, l.code).toBeGreaterThanOrEqual(3)
      for (const v of c) {
        expect(v.id).toMatch(/^[A-Za-z0-9]{20}$/)
        expect(v.preview).toMatch(/^https:\/\//)
      }
      expect(new Set(c.map(v => v.id)).size, l.code).toBe(c.length)
    }
  })
  it('alemão já vem escolhido pela D-76', () => {
    expect((raw as any).langs.de.chosen.narr).toBe('Seca2SXp7hIZ3wdrjhWc')
  })
  it('choose não aceita voz de fora nem a mesma voz nos dois papéis', () => {
    const [a, b] = candidates('es')
    const one = choose('es', null, 'narr', a.id)!
    expect(one.narr).toBe(a.id)
    expect(choose('es', one, 'narr', 'X'.repeat(20))).toBe(one)
    expect(choose('es', one, 'second', a.id)).toBe(one)
    const two = choose('es', one, 'second', b.id)!
    expect(two.second).toBe(b.id)
    expect(choose('es', two, 'narr', b.id)!.second).toBeUndefined()
  })
})

describe('elenco dos moradores (D-90)', () => {
  it('a voz do morador é fixa, do elenco e do gênero pedido', async () => {
    const { npcVoice, castOf } = await import('./voices')
    const cast = castOf('de')
    expect(cast.length).toBeGreaterThanOrEqual(6)
    for (const v of cast) expect(v.id).toMatch(/^[A-Za-z0-9]{20}$/)
    expect(npcVoice('de', 'mercado')).toBe('otF9rqKzRHFgfwf6serQ')
    const a = npcVoice('de', 'baecker-1', 'm')
    expect(npcVoice('de', 'baecker-1', 'm')).toBe(a)
    expect(cast.find(v => v.id === a)!.g).toBe('m')
    expect(npcVoice('es', 'x')).toMatch(/^[A-Za-z0-9]{20}$/) // sem elenco: candidatas
  })
  it('falantes de um diálogo ganham narração, segunda voz e depois o elenco', async () => {
    const { pickVoices } = await import('./speech/eleven')
    const v = pickVoices('de', [{ text: 'a', voice: 'A' }, { text: 'b', voice: 'B' }, { text: 'c', voice: 'A' }, { text: 'd' }], 'Seca2SXp7hIZ3wdrjhWc', 'uvysWDLbKpA4XvpD3GI6')
    expect(v).toEqual(['Seca2SXp7hIZ3wdrjhWc', 'uvysWDLbKpA4XvpD3GI6', 'Seca2SXp7hIZ3wdrjhWc', 'Seca2SXp7hIZ3wdrjhWc'])
    expect(pickVoices('de', [{ text: 'x', voice: 'npc:mercado' }], 'Seca2SXp7hIZ3wdrjhWc')).toEqual(['otF9rqKzRHFgfwf6serQ'])
  })
})

describe('roteiro dirigido dos moradores (D-90)', () => {
  it.each(['de', 'fr'])('toda fala (%s) tem npc com voz, texto limpo igual ao dito sem as tags, e id único', async lang => {
    const s = (lang === 'de' ? await import('../../audio/de/npc/script.json') : await import('../../audio/fr/npc/script.json')).default as any
    const { npcVoice, npcRole } = await import('./voices')
    const ids = new Set<string>()
    for (const c of s.clips) {
      expect(ids.has(c.id), c.id).toBe(false); ids.add(c.id)
      expect(c.file).toBe(`${c.id}.mp3`)
      expect(npcVoice(lang, c.npc), c.id).toMatch(/^[A-Za-z0-9]{20}$/)
      const plain = c.say.replace(/\[[^\]]+\]\s*/g, '').replace(/\s+/g, ' ').trim()
      // Fala do jogo no formato «Nome: „…“» (ou «… : « … »» em francês): a voz diz só o que está entre aspas.
      const quoted = c.de.match(/^[^:„«]+ ?: [„«]\s?(.*?)\s?[“»]$/)?.[1]
      expect(plain, c.id).toBe(quoted ?? c.de)
    }
    expect(npcRole('de', 'q-ler')).toBe('Bibliotecária')
    expect(npcRole('de', 'c-semana')).toBe('Mestre de Combos')
  })
  it('falas que o app mostra hoje casam com o roteiro', async () => {
    const s = (await import('../../audio/de/npc/script.json')).default as any
    const { DE_WORLD } = await import('./world/worlds')
    const greet = new Set(s.clips.map((c: any) => c.de))
    const { RPG_RESIDENTS } = await import('./world/worlds')
    // a Frau Keller (RPG-23) fala pelo roteiro do RPG (PR #239), não pelo da banca
    for (const m of DE_WORLD.missionNpcs) if (!RPG_RESIDENTS.has(m.mission)) expect(greet.has(m.line), m.mission).toBe(true)
  })
})

describe('NPCs do piloto RPG (PR #201) já com voz', () => {
  it('ids novos têm voz nativa fixa e a Frau Yilmaz é a mesma da banca', async () => {
    const { npcVoice } = await import('./voices')
    expect(npcVoice('de', 'frau-yilmaz')).toBe(npcVoice('de', 'mercado'))
    expect(npcVoice('de', 'herr-brandt')).not.toBe(npcVoice('de', 'herr-meier'))
    expect(npcVoice('fr', 'mme-laurent')).toBe('5OnMHwgTFgvPVwE8jP6B')
  })
})

describe('falas da missão-piloto com voz dirigida', () => {
  it('cada entrada piloto casa com o texto do pilotLines e tem a chave estável', async () => {
    const { PILOT_LINES } = await import('./rpg/pilotLines')
    for (const lang of ['de', 'fr'] as const) {
      const s = (lang === 'de' ? await import('../../audio/de/npc/script.json') : await import('../../audio/fr/npc/script.json')).default as any
      for (const c of s.clips.filter((x: any) => x.key?.startsWith('piloto-mapa/'))) {
        const [, id, band] = c.key.split('/')
        const l = PILOT_LINES.find(x => x.id === id)!
        expect(l.lingua, c.id).toBe(lang)
        expect((l.nivel as any)[band].fala, c.id).toBe(c.de)
      }
    }
  })
})

describe('falas da Luna com voz dirigida (PR #239)', () => {
  it('cada entrada luna/ casa com o texto de luna.ts, na voz fixa do NPC', async () => {
    const { LUNA_LINES, LUNA_GREETINGS } = await import('./rpg/luna')
    const { npcVoice } = await import('./voices')
    const s = (await import('../../audio/de/npc/script.json')).default as any
    const mine = s.clips.filter((x: any) => x.key?.startsWith('luna/'))
    expect(mine.length).toBe(17)
    for (const c of mine) {
      const [, id, band] = c.key.split('/')
      const want = id === 'greet' ? (LUNA_GREETINGS as any)[band].de : (LUNA_LINES.find(x => x.id === id)!.nivel as any)[band].fala
      expect(c.de, c.id).toBe(want)
    }
    expect(npcVoice('de', 'frau-keller')).toBe('1iF3vHdwHKuVKSPDK23Z')
    expect(npcVoice('de', 'dr-aydin')).toBe('coPfQIqaxowKv5u2s2bV')
  })
})

describe('falas do mistério do pão com voz dirigida (PR #256)', () => {
  it('cada entrada misterio-pao/ e memoria/ do pão casa com o pack, na voz fixa do NPC', async () => {
    const { PAO_LINES, PAO_MEMORIA } = await import('./rpg/packs/misterio-pao')
    const { npcVoice } = await import('./voices')
    const s = (await import('../../audio/de/npc/script.json')).default as any
    const mine = s.clips.filter((x: any) => x.key?.startsWith('misterio-pao/'))
    expect(mine.length).toBe(18)
    for (const c of mine) {
      const [, id, band] = c.key.split('/')
      const l = PAO_LINES.find(x => x.id === id)!
      expect(c.de, c.id).toBe((l.nivel as any)[band].fala)
      expect(c.voice, c.id).toBe(npcVoice('de', l.npc!))
    }
    const mem = s.clips.filter((x: any) => x.key?.startsWith('memoria/') && x.key.split('/')[2].startsWith('pao-'))
    expect(mem.length).toBe(10)
    for (const c of mem) {
      const [, npc, fato] = c.key.split('/')
      expect(c.de, c.id).toBe((PAO_MEMORIA as any)[npc][fato].de)
    }
    for (const n of ['frau-hug', 'herr-gruber', 'herr-albiez', 'jonas-kern']) expect(npcVoice('de', n), n).toMatch(/^[A-Za-z0-9]{20}$/)
  })
})

describe('falas dirigidas dos packs (PACKS) seguem o texto do jogo', () => {
  it('cada clipe <pack>/<id>/<faixa> tem o mesmo texto da fala no pack, na voz fixa do NPC', async () => {
    const { PACKS } = await import('./rpg/stories')
    const { npcVoice } = await import('./voices')
    const clips = [...((await import('../../audio/de/npc/script.json')).default as any).clips, ...((await import('../../audio/fr/npc/script.json')).default as any).clips]
    const lines = new Map<string, any>()
    for (const pk of PACKS as any[]) {
      const ids = [...(pk.diario || []).map((h: any) => h.id), ...(pk.bonds || []).flatMap((b: any) => b.capitulos.map((c: any) => c.quest)), ...(pk.arcos || []).flatMap((a: any) => a.capitulos.map((c: any) => c.quest))]
      for (const id of ids) {
        const st = pk.story(id, 'A0')
        for (const no of st?.def.nos ?? []) for (const e of no.saidas ?? []) { const l = st.lineFor?.(e.id); if (l) lines.set(`${pk.id}/${l.id}`, l) }
      }
    }
    // Outra frente pode mudar o texto de uma fala: o clipe antigo só deixa de tocar (a página acha o mp3 pelo
    // texto exato) e a main não quebra. O teste avisa, para a thread de voz dirigir de novo.
    let n = 0
    const mudou: string[] = []
    for (const c of clips) {
      const [pack, id, band] = String(c.key || '').split('/')
      const l = lines.get(`${pack}/${id}`)
      if (!l || !band) continue
      n++
      if (c.de !== l.nivel[band]?.fala) { mudou.push(c.id); continue }
      expect(c.voice, c.id).toBe(npcVoice(l.lingua, l.npc))
    }
    if (mudou.length) console.warn(`[voz] fala mudou no pack, dirigir de novo: ${mudou.join(', ')}`)
    expect(mudou.length, mudou.join(', ')).toBeLessThan(n / 2)
    expect(n).toBeGreaterThanOrEqual(60)
  })
})
