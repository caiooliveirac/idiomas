import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { agentSpec, BASE_PROMPT, buildVars, convaiConfig, endSession, levelRules, loadPersonas, pickOpener, readLedger, remember, resetConvai, startSession, voiceFor } from './convai.mjs'
import { checkTalk, scoreTalk } from './convaiQuality.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const KEY = 'sk_' + 'a'.repeat(40)
const AG = 'agent_' + 'b'.repeat(26)
let dir = ''
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'convai-')); resetConvai() })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const cfgOn = (extra: Record<string, string> = {}) => convaiConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir, ELEVENLABS_AGENT_DE: AG, ELEVENLABS_AGENT_FR: 'agent_' + 'c'.repeat(26), ...extra }, root)
const fakeEleven = (conv: any = null) => {
  const calls: string[] = []
  const f = async (url: string) => {
    calls.push(url)
    if (url.includes('get-signed-url')) return Response.json({ signed_url: 'wss://x/signed', conversation_id: 'conv_123456789' })
    if (url.includes('/conversations/')) return Response.json(conv)
    return new Response('no', { status: 404 })
  }
  return { calls, f }
}

describe('personas e voz dos NPCs âncora (D-93)', () => {
  const P = loadPersonas(root)
  it('cada persona tem voz fixa, fatos com fonte e aberturas de primeira vez e de volta', () => {
    for (const [lang, L] of Object.entries<any>(P.langs)) {
      expect(L.cidade && L.idioma).toBeTruthy()
      for (const [id, p] of Object.entries<any>(L.npcs)) {
        expect(voiceFor(root, lang, id), `${lang}:${id} sem voz`).toMatch(/^[A-Za-z0-9]{20}$/)
        expect(p.aberturas.primeira.length, id).toBeGreaterThanOrEqual(2)
        expect(p.aberturas.volta.length, id).toBeGreaterThanOrEqual(2)
        for (const f of p.sabe) { expect(f.fonte).toMatch(/^https:\/\//); expect(f.em).toMatch(/^\d{4}-\d{2}-\d{2}$/) }
        for (const c of p.conta) expect(typeof c.ficcao).toBe('boolean')
        for (const k of Object.keys(p.conhece)) expect(L.npcs[k] || Object.values<any>(P.langs).some((l: any) => l.npcs[k]), `${id} conhece ${k}`).toBeTruthy()
        // a abertura já não pode cair nos vícios que o verificador procura
        for (const o of [...p.aberturas.primeira, ...p.aberturas.volta]) expect(checkTalk([{ role: 'agent', text: o }], { maxWords: 40 }), o).toEqual([])
      }
    }
  })
  it('o nível muda velocidade, tamanho e legenda; dificuldade de língua, não da aventura', () => {
    expect(levelRules('A0')).toMatchObject({ band: 'A1', speed: 0.85, legenda: 'sim', maxSentence: 9 })
    expect(levelRules('A2').maxWords).toBeLessThan(levelRules('B1').maxWords)
    expect(levelRules('B1').legenda).toBe('nao')
    expect(levelRules('C2').band).toBe('C1')
    expect(levelRules(undefined).band).toBe('A1')
  })
  it('a abertura não repete as últimas e muda entre primeira visita e volta', () => {
    const p = P.langs.de.npcs['frau-yilmaz']
    const a = pickOpener(p, undefined, 's')
    expect(p.aberturas.primeira).toContain(a)
    const mem = { visits: 2, openers: [p.aberturas.volta[0], p.aberturas.volta[1]] }
    expect(pickOpener(p, mem, 'qualquer')).toBe(p.aberturas.volta[2])
  })
  it('as variáveis cobrem todo {{…}} do prompt e não deixam o cliente injetar chaves', () => {
    const v = buildVars({ personas: P, lang: 'de', npc: 'herr-brandt', level: 'A2', mem: undefined, ctx: { cena: 'Er poliert {{eine}} Uhr <b>', missao: 'x'.repeat(900) }, seed: 1 })
    const need = new Set([...BASE_PROMPT.matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]))
    for (const k of need) expect(v, k).toHaveProperty(k)
    expect(v.cena).not.toMatch(/[{}<>]/)
    expect(v.missao.length).toBeLessThanOrEqual(300)
    expect(v.memoria).toMatch(/First time/)
    const ph = agentSpec('de').conversation_config.agent.dynamic_variables.dynamic_variable_placeholders
    for (const k of need) expect(ph, k).toHaveProperty(k)
    expect(agentSpec('de').conversation_config.agent.first_message).toBe('{{abertura}}')
  })
  it('o agente é privado, não grava voz e não deixa o cliente trocar o prompt', () => {
    const s = agentSpec('de')
    expect(s.platform_settings.auth.enable_auth).toBe(true)
    expect(s.platform_settings.privacy.record_voice).toBe(false)
    expect(s.platform_settings.overrides.conversation_config_override).not.toHaveProperty('agent')
  })
})

describe('memória resumida', () => {
  it('guarda visitas, notas e assuntos sem crescer sem limite', () => {
    let m: any
    for (let i = 0; i < 9; i++) m = remember(m, { at: `2026-12-0${i}T10:00:00Z`, opener: `o${i % 3}`, note: `nota ${i}`, topics: `t${i}, mapa` })
    expect(m.visits).toBe(9)
    expect(m.notes.length).toBe(6)
    expect(m.openers.length).toBe(2)
    expect(m.topics.filter((t: string) => t === 'mapa').length).toBe(1)
    expect(remember(undefined, { at: 'x', note: '' }).notes).toEqual([])
  })
})

describe('sessão: URL assinada, teto e fechamento', () => {
  it('desligada sem agente diz como ligar', () => {
    const c = convaiConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir }, root)
    expect(c.on).toBe(false)
    expect(c.why).toMatch(/convai_setup/)
    mkdirSync(join(dir, 'convai'), { recursive: true })
    writeFileSync(join(dir, 'convai', 'agents.json'), JSON.stringify({ de: AG, fr: 'lixo' }))
    const c2 = convaiConfig({ ELEVENLABS_API_KEY: KEY, IDIOMAS_MEDIA_DIR: dir }, root)
    expect(c2.on).toBe(true)
    expect(c2.agents).toEqual({ de: AG })
  })
  it('entrega URL assinada, voz do NPC e velocidade do nível; a chave nunca sai', async () => {
    const cfg = cfgOn(), { calls, f } = fakeEleven()
    const out: any = await startSession(cfg, { lang: 'de', npc: 'frau-yilmaz', level: 'A1', ctx: { cena: 'Markt' } }, f as any)
    expect(out.status).toBe(200)
    expect(calls[0]).toContain(`agent_id=${AG}`)
    expect(out.body.signedUrl).toBe('wss://x/signed')
    expect(out.body.overrides.tts).toEqual({ voiceId: voiceFor(root, 'de', 'frau-yilmaz'), speed: 0.85 })
    expect(out.body.overrides.asr.keywords).toContain('Erdbeeren')
    expect(JSON.stringify(out.body)).not.toContain(KEY)
    expect(readLedger(join(dir, 'convai')).sec).toBe(300)
  })
  it('recusa NPC sem persona, segunda conversa aberta e teto estourado', async () => {
    const cfg = cfgOn({ ELEVENLABS_CONVAI_DAY_MIN: '6' }), { f } = fakeEleven()
    expect((await startSession(cfg, { lang: 'de', npc: 'ninguem' }, f as any)).status).toBe(404)
    expect((await startSession(cfg, { lang: 'de', npc: 'herr-meier' }, f as any)).status).toBe(200)
    expect((await startSession(cfg, { lang: 'de', npc: 'herr-brandt' }, f as any)).status).toBe(409)
    resetConvai()
    const third: any = await startSession(cfg, { lang: 'de', npc: 'herr-brandt' }, f as any)
    expect(third.status).toBe(200)
    expect(third.body.maxSec).toBe(60)
    resetConvai()
    expect((await startSession(cfg, { lang: 'de', npc: 'herr-brandt' }, f as any)).status).toBe(429)
  })
  it('no fim devolve o tempo não usado, grava memória e registro editorial', async () => {
    const conv = {
      status: 'done', metadata: { call_duration_secs: 70 },
      transcript: [
        { role: 'agent', message: 'Na, Sie sind neu hier, oder? Die Erdbeeren sind vom Kaiserstuhl.' },
        { role: 'user', message: 'Ja, ich suche Herr Brandt.' },
        { role: 'agent', message: 'Herrn Brandt? Der hat sein Antiquariat gleich da hinten. Kann ich Ihnen sonst noch helfen?' },
      ],
      analysis: { transcript_summary: 'resumo', data_collection_results: { memoria_jogador: { value: 'Sucht Herrn Brandt.' }, topicos: { value: 'Antiquariat, Erdbeeren' }, pediu_ajuda: { value: false } }, evaluation_criteria_results: { sem_pergunta_generica: { result: 'failure', rationale: 'fim genérico' } } },
    }
    const cfg = cfgOn(), { f } = fakeEleven(conv)
    const st: any = await startSession(cfg, { lang: 'de', npc: 'frau-yilmaz', level: 'B1' }, f as any)
    const end: any = await endSession(cfg, { sid: st.body.sid }, f as any, new Date(), () => Promise.resolve())
    expect(end.status).toBe(200)
    await end.done
    expect(readLedger(join(dir, 'convai')).sec).toBe(70)
    const mem = JSON.parse(readFileSync(join(dir, 'convai', 'memory.json'), 'utf8'))['de:frau-yilmaz']
    expect(mem).toMatchObject({ visits: 1, notes: [{ text: 'Sucht Herrn Brandt.' }], topics: ['Antiquariat', 'Erdbeeren'] })
    const log = readdirSync(join(dir, 'convai', 'log'))
    const row = JSON.parse(readFileSync(join(dir, 'convai', 'log', log[0]), 'utf8').trim())
    expect(row.findings.map((x: any) => x.kind)).toContain('pergunta_generica')
    expect(row.evals.sem_pergunta_generica.result).toBe('failure')
    // a próxima conversa já sabe que é uma volta e lembra
    resetConvai()
    const again: any = await startSession(cfg, { lang: 'de', npc: 'frau-yilmaz', level: 'B1' }, f as any)
    expect(again.body.dynamicVariables.visitas).toBe('1')
    expect(again.body.dynamicVariables.memoria).toContain('Sucht Herrn Brandt.')
    expect(loadPersonas(root).langs.de.npcs['frau-yilmaz'].aberturas.volta).toContain(again.body.dynamicVariables.abertura)
  })
})

describe('verificador editorial', () => {
  const at = (...xs: string[]) => xs.map((text, i) => ({ role: i % 2 ? 'user' : 'agent', text }))
  it('acha os vícios típicos de conversa de IA', () => {
    const f = checkTalk(at(
      'Hallo! Sehr gut, du sprichst schon toll Deutsch.', 'Danke',
      'Guten Tag! Möchtest du noch etwas wissen?', 'Ja',
      'Ich bin nur eine KI und helfe dir beim Deutsch lernen. Was willst du heute kaufen? Und wann kommst du wieder? [laughs] [sighs]', 'ok',
      'Die Kirschen sind heute besonders gut und billig. Die Kirschen sind heute besonders gut und billig.',
    ), { maxWords: 14 })
    const kinds = new Set(f.map(x => x.kind))
    for (const k of ['saudacao_repetida', 'pergunta_generica', 'menciona_ia', 'fala_de_professor', 'varias_perguntas', 'tags_demais', 'frase_repetida']) expect(kinds, k).toContain(k)
    expect(scoreTalk(f)).toBeLessThan(50)
  })
  it('deixa passar uma conversa boa', () => {
    expect(checkTalk(at(
      '[warmly] Treten Sie ein, aber bitte nichts anfassen, was tickt. Wonach suchen Sie?', 'Eine Karte.',
      'Eine Karte? Dann sind Sie wegen Frau Yilmaz hier. Das Stück liegt hinten, mit einer Widmung von 1952.', 'Was steht da?',
      'Für meine liebe Anna. Ich wüsste gern, wer Anna war.',
    ), { maxWords: 20 })).toEqual([])
  })
})

describe('revisão do Codex no #249', () => {
  it('dois inícios simultâneos: só um passa e a reserva não se perde; falha na URL devolve a reserva', async () => {
    const cfg = cfgOn()
    let release: () => void = () => {}
    const gate = new Promise<void>(r => { release = r })
    const slow = async (url: string) => { await gate; return Response.json({ signed_url: 'wss://x', conversation_id: 'conv_' + url.length }) }
    const a = startSession(cfg, { lang: 'de', npc: 'herr-meier' }, slow as any)
    const b = startSession(cfg, { lang: 'de', npc: 'herr-brandt' }, slow as any)
    release()
    const [ra, rb]: any[] = await Promise.all([a, b])
    expect([ra.status, rb.status].sort()).toEqual([200, 409])
    expect(readLedger(join(dir, 'convai')).sec).toBe(300)
    resetConvai()
    const bad: any = await startSession(cfgOn(), { lang: 'de', npc: 'herr-meier' }, (async () => new Response('x', { status: 500 })) as any)
    expect(bad.status).toBe(502)
    expect(readLedger(join(dir, 'convai')).sec).toBe(300)
  })
  it('a reserva vai para o agente e o tempo além dela é cobrado', async () => {
    const cfg = cfgOn({ ELEVENLABS_CONVAI_SESSION_SEC: '120' })
    const conv = { status: 'done', metadata: { call_duration_secs: 150 }, transcript: [], analysis: {} }
    const { f } = fakeEleven(conv)
    const st: any = await startSession(cfg, { lang: 'de', npc: 'herr-meier' }, f as any)
    expect(st.body.overrides.conversation.maxDurationSeconds).toBe(120)
    const end: any = await endSession(cfg, { sid: st.body.sid }, f as any, new Date(), () => Promise.resolve())
    await end.done
    expect(readLedger(join(dir, 'convai')).sec).toBe(150)
  })
  it('sessão abandonada expira na memória e é acertada na próxima', async () => {
    const cfg = cfgOn({ ELEVENLABS_CONVAI_SESSION_SEC: '60' })
    const conv = { status: 'done', metadata: { call_duration_secs: 20 }, transcript: [], analysis: {} }
    const { f } = fakeEleven(conv)
    // relativo a agora: o acerto da sessão abandonada grava no dia real, e uma data fixa quebrava na virada do dia
    const t = new Date(Date.now() - 10 * 60 * 1000)
    expect((await startSession(cfg, { lang: 'de', npc: 'herr-meier' }, f as any, t)).status).toBe(200)
    const later = new Date(t.getTime() + 5 * 60 * 1000)
    expect((await startSession(cfg, { lang: 'de', npc: 'herr-brandt' }, f as any, later)).status).toBe(200)
    await new Promise(r => setTimeout(r, 20))
    // 20 s reais da abandonada + 60 reservados da nova
    expect(readLedger(join(dir, 'convai'), later).sec).toBe(80)
  })
})

describe('avaliação de 2026-12-05', () => {
  it('no A1 a abertura sorteada cabe no limite do nível', () => {
    const P = loadPersonas(root)
    for (const [lang, L] of Object.entries<any>(P.langs)) for (const npc of Object.keys(L.npcs)) for (const visits of [0, 3]) {
      const v = buildVars({ personas: P, lang, npc, level: 'A1', mem: visits ? { visits } : undefined, ctx: {}, seed: npc })
      expect(checkTalk([{ role: 'agent', text: v.abertura }], { maxWords: levelRules('A1').maxWords }), `${npc} ${visits}`).toEqual([])
    }
  })
})
