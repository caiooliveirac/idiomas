import { describe, expect, it } from 'vitest'
import { QUESTIONS, aiPrompt, answer, freeAnswer, hasPersona, material, openGuided, personaOf } from './guided'
import personas from '../../data/personas.json'

const ALL = Object.entries((personas as any).langs).flatMap(([lang, l]: any) => Object.keys(l.npcs).map(npc => [lang, npc] as const))

describe('conversa guiada sem ElevenLabs', () => {
  it('todo NPC com persona abre a conversa sem tag de áudio e no tamanho do A1', () => {
    for (const [lang, npc] of ALL) {
      const o = openGuided(lang, npc, { level: 'A1', seed: 'x' })!
      expect(o.reply.text, npc).not.toMatch(/\[|\]/)
      expect(o.reply.text.length, npc).toBeGreaterThan(3)
    }
    expect(openGuided('de', 'ninguem')).toBeNull()
    expect(hasPersona('de', 'frau-hug')).toBe(true)
  })

  it('cada idioma de persona tem o banco de perguntas, com glosa', () => {
    for (const lang of Object.keys((personas as any).langs)) {
      expect(QUESTIONS[lang]?.length, lang).toBeGreaterThanOrEqual(5)
      for (const q of QUESTIONS[lang]) expect(q.pt).toBeTruthy()
    }
  })

  it('não repete fala e, sem material, diz que não sabe em vez de inventar', () => {
    let s = openGuided('de', 'herr-brandt', { seed: 'a' })!.state
    const seen: string[] = []
    for (let i = 0; i < 8; i++) { const r = answer(s, 'sabe', 'B1'); s = r.state; seen.push(r.reply.text) }
    const facts = material(personaOf('de', 'herr-brandt')!, 'de').sabe.map(x => x.text)
    expect(new Set(seen.slice(0, facts.length)).size).toBe(facts.length)
    expect(seen.at(-1)).toMatch(/weiß ich darüber leider nicht/)
  })

  it('fato dito na conversa vem com a fonte da persona', () => {
    const s = openGuided('de', 'frau-yilmaz')!.state
    const r = answer(s, 'sabe', 'B1').reply
    expect(r.fonte).toMatch(/^https:\/\//)
  })

  it('"mais devagar" repete a última fala sem gastar material', () => {
    let s = openGuided('de', 'jonas-kern', { seed: 'z' })!.state
    const a = answer(s, 'opina', 'A2'); s = a.state
    const b = answer(s, 'devagar', 'A2')
    expect(b.reply.text).toBe(a.reply.text)
    expect(b.state.used).toEqual(a.state.used)
  })

  it('rotina e propostas viram fala em primeira pessoa, sem a nota de mecânica entre parênteses', () => {
    const s = openGuided('de', 'frau-yilmaz')!.state
    expect(answer(s, 'rotina').reply.text).toMatch(/^Mein Tag\? /)
    const pr = answer(s, 'propoe').reply.text
    expect(pr).toMatch(/^Ich hätte eine Idee: /)
    expect(pr).not.toMatch(/\(|Euro\)/)
  })

  it('texto livre acha o assunto na persona; português ganha pedido gentil; tchau encerra', () => {
    const s = openGuided('de', 'frau-hug')!.state
    expect(freeAnswer(s, 'Wann ist der Markt offen?').reply.text).toMatch(/Montag bis Samstag/)
    expect(freeAnswer(s, 'você fala português?').reply.kind).toBe('idioma')
    expect(freeAnswer(s, 'Xylophon Quantenphysik').reply.kind).toBe('nao-sei')
    expect(freeAnswer(s, 'Tschüss!').reply.end).toBe(true)
  })

  it('o prompt da IA leva persona, limites e o teto de palavras do nível, e pede só fala', () => {
    const t = aiPrompt('de', 'herr-albiez', 'A1', [{ role: 'npc', text: 'Guten Tag.' }], 'Hallo!')
    expect(t).toMatch(/Herr Albiez/)
    expect(t).toMatch(/no máximo 20 palavras/)
    expect(t).toMatch(/não dá itens, dinheiro nem pontos/)
    expect(t).toMatch(/"fala"/)
  })
})

describe('todo NPC dos packs pode conversar', () => {
  it('tem persona no idioma dele, voz fixa e pelo menos uma abertura curta', async () => {
    const { PACKS } = await import('../rpg/stories')
    const { npcVoice } = await import('../voices')
    // NPC novo de outra frente ainda sem persona não quebra a main: ele só fica sem o botão Conversar até a thread
    // de voz escrever a persona (hasPersona). O teste avisa e confere quem já tem persona.
    const faltam: string[] = []
    for (const pk of PACKS) for (const [id, n] of Object.entries(pk.npcs)) {
      if (n.lingua === 'pt') continue // a mãe do jogador fala português: não é conversa no idioma-alvo
      if (!personaOf(n.lingua, id)) { faltam.push(`${pk.id}/${id}`); continue }
      expect(npcVoice(n.lingua, id), `${pk.id}/${id}`).toMatch(/^[A-Za-z0-9]{20}$/)
      expect(openGuided(n.lingua, id, { level: 'A1' })!.reply.text.split(/\s+/).length, id).toBeLessThanOrEqual(20)
    }
    if (faltam.length) console.warn(`[voz] NPC sem persona (fica sem Conversar até a thread de voz escrever): ${faltam.join(', ')}`)
  })
  it('toda persona tem a rotina em primeira pessoa para a guiada (Codex #288)', () => {
    for (const [lang, npc] of ALL) {
      const d = (personaOf(lang, npc) as any).dia as string
      expect(d, npc).toBeTruthy()
      expect(d, npc).toMatch(lang === 'fr' ? /\b(je|j'|j’)/i : /\b(ich|mein|hab)\b/i)
    }
  })
  it('toda persona tem história em primeira pessoa com tradução, e a guiada conta com legenda', () => {
    for (const [lang, npc] of ALL) {
      const p = personaOf(lang, npc) as any
      expect(p.historias?.length, npc).toBeGreaterThanOrEqual(1)
      for (const h of p.historias) expect(h.pt, npc).toBeTruthy()
      // contada por quem viveu: ao menos uma história traz a primeira pessoa
      expect(p.historias.some((h: any) => (lang === 'fr' ? /(^|\s)(je|j'|j’|ma|mon)(\s|$)/i : /\b(ich|mein\w*|mir|mich)\b/i).test(h.de)), npc).toBe(true)
      expect(p.diaPt, npc).toBeTruthy()
    }
    const s = openGuided('de', 'frau-keller')!.state
    const r = answer(s, 'conta', 'A1').reply
    expect(r.text).toMatch(/Luna|Tochter/)
    expect(r.pt).toBeTruthy()
    expect(answer(s, 'rotina').reply.pt).toMatch(/^Meu dia\? /)
  })
  it('todo fato de persona tem fonte https e data de consulta', () => {
    for (const [, l] of Object.entries((personas as any).langs)) for (const [id, v] of Object.entries((l as any).npcs)) for (const f of (v as any).sabe ?? []) {
      expect(f.fonte, id).toMatch(/^https:\/\//)
      expect(f.em, id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })
})
