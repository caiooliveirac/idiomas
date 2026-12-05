// W26 · Portão do estudo (adaptação das primitivas de revisao-e2e.mjs; W22 fica intacta).
//
// Contrato: um .mjs em casos/ exporta default { id, titulo, perfis, async run(ctx) }.
// perfis: [perfil('de', 'desktop'), perfil('ja', 'celular', 'artifact-simulado'), ...].
// Cada execução recebe uma origem HTTP, BrowserContext, página e memStore novos.
// run(ctx) deve semear ANTES de ctx.open('#aba') via ctx.seed({ docs, langs, sync }),
// operar a UI (ctx.page), asserir UI E documentos persistidos e lançar em caso de falha.
// docs: mapa de caminhos RELATIVOS ('l-de/cards/x', 'l-de', ...); nunca dados reais.
// langs: cadernos ativos além do inicial; sync: true liga exclusivamente o backend fictício.
// ctx.profileData(lang, { prefix, uid }?) lê localStorage, sem deduplicar eventos nem
// somar fila a chunks (padrão: id:local/ e local). Adaptador simulado pode usar outro prefixo.
// ctx.expectData(lang, dados => { assert... }, timeout?, { prefix, uid }?) aguarda escritas
// assíncronas, sem reexecutar ações. Não execute cliques ou escritas nesse callback.
// ctx.context.addInitScript permite às próximas missões simular capacidades do Artifact ANTES
// de ctx.open('/artifact.html#aba'); documentar adaptador e ler seu armazenamento de verdade.
// Isso NÃO testa o Artifact real. ctx.setNetwork(), ctx.backend, ctx.build, ctx.shot(nome),
// ctx.note(texto), ctx.language(code) e ctx.allowConsole(regra) completam a interface.
// Não permita pageerror; para console, exceções devem ter mensagem, origem e condição precisas.
// O runner coleta evidências inclusive em falha e fecha contexto/proxy em finally.
import assert from 'node:assert/strict'
import { existsSync, realpathSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer, request as httpRequest } from 'node:http'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { delimiter, dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { memStore, runSync } from '../../../server/sync.mjs'

export const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false },
  celular: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
}
export const LANGS = ['de', 'ja', 'ar']
export function perfil(lang, tamanho, modo = 'site-sem-ia') {
  assert.ok(LANGS.includes(lang), 'idioma fora da matriz: ' + lang)
  assert.ok(Object.hasOwn(VIEWPORTS, tamanho), 'viewport fora da matriz: ' + tamanho)
  return { lang, tamanho, modo }
}
export const matriz = LANGS.flatMap(lang => Object.keys(VIEWPORTS).map(tamanho => perfil(lang, tamanho)))

export const TOKEN = 'portao-ficticio-sem-credencial-real'
export const PREFIX = 'id:local/'
export const DAY = 86400000

export async function waitUntil(fn, label, timeout = 15000) {
  const deadline = Date.now() + timeout
  do {
    const value = await fn()
    if (value) return value
    await delay(100)
  } while (Date.now() < deadline)
  throw new Error('Tempo esgotado: ' + label)
}

export async function launchBrowser() {
  const require = createRequire(import.meta.url)
  const cli = (process.env.PATH || '').split(delimiter).map(dir => join(dir, 'playwright-core')).find(existsSync)
  const { chromium } = cli ? require(dirname(realpathSync(cli))) : require('playwright-core')
  return chromium.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium-1255/chrome-linux64/chrome',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
}

export async function loadBuilds() {
  const dirA = process.env.IDIOMAS_BUILD_A_DIR || 'dist'
  const dirB = process.env.IDIOMAS_BUILD_B_DIR
  const load = async dir => {
    const shell = await readFile(join(dir, 'index.html'), 'utf8')
    const sw = await readFile(join(dir, 'sw.js'), 'utf8')
    const version = shell.match(/<meta name="idiomas-build" content="([^"]+)">/)?.[1]
    assert.ok(version && sw.includes(version), dir + ': versão D-86 ausente ou SW de outro build')
    return { dir, shell, sw, version, commit: version.split('-')[0] }
  }
  const a = await load(dirA)
  const commit = 'b2e2e00'
  const version = commit + '-' + a.version.split('-')[1]
  const b = dirB ? await load(dirB) : {
    version, commit,
    shell: a.shell.replaceAll(a.version, version)
      .replaceAll(`"${a.commit}+"`, `"${commit}"`).replaceAll(`"${a.commit}"`, `"${commit}"`)
      .replaceAll(`\`${a.commit}+\``, `\`${commit}\``).replaceAll(`\`${a.commit}\``, `\`${commit}\``),
    sw: a.sw.replaceAll(a.version, version),
  }
  assert.notEqual(a.version, b.version)
  return { a, b, simulated: !dirB }
}

// Proxy em porta livre, por execução. Nem o token fictício sai dele nem há escrita no upstream.
// As APIs de serviço (voz/sync/etc.) nunca são encaminhadas a um serviço externo real.
async function createProxy(builds) {
  const upstream = new URL(process.env.IDIOMAS_E2E_URL || 'http://127.0.0.1:3160')
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(upstream.hostname) && upstream.protocol === 'http:',
    'IDIOMAS_E2E_URL deve apontar ao static.mjs local descartável')
  let active = builds.a
  const backend = { store: memStore(), online: true, requests: 0, pushes: [], unavailable: 0, errors: [] }
  backend.events = () => [...backend.store.docs.entries()].flatMap(([path, d]) =>
    !d.deleted && /^l-[a-z]{2}\/events\/[^/]+$/.test(path) ? d.data?.events || [] : [])
  const json = (res, status, body) => res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body))
  const server = createServer(async (req, res) => {
    try {
      const target = new URL(req.url, upstream)
      if (target.origin !== upstream.origin) return res.writeHead(400).end()
      if (target.pathname === '/api/sync' && req.method === 'POST') {
        backend.requests++
        assert.equal(req.headers.authorization, 'Bearer ' + TOKEN, 'token não pertence à fixture')
        if (!backend.online) {
          backend.unavailable++
          return json(res, 503, { error: 'sync_off' })
        }
        const parts = []
        for await (const chunk of req) parts.push(chunk)
        const body = JSON.parse(Buffer.concat(parts).toString())
        const result = await runSync(backend.store, body)
        if (body.push.length) backend.pushes.push(body.push)
        return json(res, 200, result)
      }
      // Leitura de corpus/estado de voz sem banco ou provedores pagos. Sem respostas inventadas:
      // o upstream local é o mesmo static.mjs sem credenciais usado pelo W22.
      if (req.method !== 'GET' && req.method !== 'HEAD' ||
          /^\/(?:mcp(?:\/|$)|api\/(?:speak|tts$|convai\/(?:start|end)))/.test(target.pathname)) {
        throw new Error('Rota não permitida no perfil descartável: ' + req.method + ' ' + target.pathname)
      }
      if (target.pathname === '/' || target.pathname === '/index.html') {
        return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(active.shell)
      }
      if (target.pathname === '/sw.js') {
        return res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache', 'service-worker-allowed': '/' }).end(active.sw)
      }
      if (target.pathname === '/artifact.html') {
        const html = await readFile(join(builds.a.dir, 'artifact.html'), 'utf8')
        return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html)
      }
      const headers = Object.fromEntries(Object.entries(req.headers).filter(([key]) =>
        ['accept', 'range', 'if-modified-since', 'if-none-match'].includes(key)))
      const forward = httpRequest(target, { method: req.method, headers }, source => {
        res.writeHead(source.statusCode, source.headers)
        source.pipe(res)
        source.on('error', () => res.destroy())
      })
      forward.on('error', error => {
        if (res.destroyed) return
        backend.errors.push('upstream: ' + target.pathname + ': ' + error.message)
        if (!res.headersSent) res.writeHead(502)
        res.end()
      })
      res.on('close', () => { if (!res.writableEnded) forward.destroy() })
      req.pipe(forward)
    } catch (error) {
      backend.errors.push(error.message)
      if (!res.headersSent) json(res, 500, { error: 'proxy do portão' })
      else res.end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return {
    origin: 'http://127.0.0.1:' + server.address().port, backend,
    useBuildB: () => { active = builds.b },
    close: async () => { const closed = once(server, 'close'); server.close(); server.closeAllConnections(); await closed },
  }
}

export async function readProfile(page, lang, { prefix = PREFIX, uid = 'local' } = {}) {
  const storage = await page.evaluate(({ prefix, uid }) => {
    const docs = Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith(prefix)).sort().map(k => [
      k.slice(prefix.length), JSON.parse(localStorage.getItem(k)),
    ]))
    return { docs, eventQueue: JSON.parse(localStorage.getItem('id:evq:' + uid) || '[]') }
  }, { prefix, uid })
  const base = 'l-' + lang
  const docs = Object.fromEntries(Object.entries(storage.docs).filter(([p]) => p === base || p.startsWith(base + '/')))
  const col = name => Object.entries(docs).filter(([p]) => p.startsWith(base + '/' + name + '/')).map(([, d]) => d)
  return {
    docs, allDocs: storage.docs, global: storage.docs.global, profile: docs[base],
    cards: col('cards'), events: col('events').flatMap(chunk => chunk.events), days: col('days'), texts: col('texts'),
    eventQueue: storage.eventQueue.filter(e => e.lang === lang), sync: storage.docs['sync/state'],
  }
}

export const dueCard = (id, lemma, front, pt, now = Date.now()) => ({
  id, word: lemma.toLowerCase(), lemma, front, pt, source: 'Fixture do portão', domain: 'viagem',
  state: 'review', S: 10, D: 5, reps: 3, lapses: 0, last: now - 11 * DAY, due: now - DAY, created: now - 30 * DAY,
})

// Só erros previstos pela ação do caso, com recurso e mensagem delimitados. Não aceitar
// genericamente "Failed to load resource", nem qualquer pageerror, nem falhas de JS.
const expectedConsole = [
  { name: 'rede cortada: API de sync e estado da voz', match: (e, ctx) =>
    e.offline && [ctx.origin + '/api/sync', ctx.origin + '/api/tts/status'].includes(e.url) &&
    e.text === 'Failed to load resource: net::ERR_INTERNET_DISCONNECTED' },
  { name: 'rede cortada: fonte Google opcional ainda não cacheada', match: e =>
    e.offline && /^https:\/\/fonts\.gstatic\.com\/s\/[^?#]+\.woff2$/.test(e.url) &&
    ['Failed to load resource: net::ERR_FAILED', 'Failed to load resource: net::ERR_INTERNET_DISCONNECTED'].includes(e.text) },
  { name: 'sync desligado pela fixture (503)', match: (e, ctx) =>
    !ctx.backend.online && e.url === ctx.origin + '/api/sync' &&
    e.text === 'Failed to load resource: the server responded with a status of 503 (Service Unavailable)' },
]

export async function runCase(browser, builds, caso, p, evidenceDir) {
  const start = Date.now()
  const errors = [], notes = [], screenshots = [], languages = [p.lang]
  const versions = new Set()
  const result = {
    id: caso.id, titulo: caso.titulo, perfil: p, viewport: VIEWPORTS[p.tamanho].viewport, status: 'vermelho',
    buildA: builds.a.version, buildB: null, versions: [], languages: [], errors, notes, screenshots,
  }
  const proxy = await createProxy(builds)
  let context, page
  let offline = false
  let artifact = false
  const rules = [...expectedConsole]
  const slug = [caso.id, p.lang, p.tamanho, p.modo].join('--')
  const ctx = {
    ...proxy, perfil: p, build: builds,
    note: msg => { notes.push(msg); console.log('  ' + msg) },
    language: lang => { if (languages.at(-1) !== lang) languages.push(lang) },
    allowConsole: rule => {
      assert.ok(rule.name && typeof rule.match === 'function', 'exceção de console sem motivo')
      rules.push(rule)
    },
    seed: async ({ docs = {}, langs = {}, sync = false } = {}) => {
      assert.equal(page.url(), 'about:blank', 'semeadura depois da abertura')
      const global = { current: p.lang, minutes: 60, langs: { en: { status: 'later', level: 'B2' }, [p.lang]: { status: 'focus', level: 'B2.1' }, ...langs } }
      await context.addInitScript(({ origin, docs, global, token, prefix }) => {
        if (location.origin !== origin || localStorage.getItem('portao:seeded')) return
        localStorage.setItem('portao:seeded', '1')
        localStorage.setItem(prefix + 'global', JSON.stringify(global))
        for (const [path, value] of Object.entries(docs)) localStorage.setItem(prefix + path, JSON.stringify(value))
        if (token) localStorage.setItem('idiomas:sync-token', token)
      }, { origin: proxy.origin, docs, global, token: sync ? TOKEN : '', prefix: PREFIX })
    },
    open: async (path = '#cards') => {
      const url = new URL(path, proxy.origin + '/')
      assert.equal(url.origin, proxy.origin, 'abertura fora da origem descartável')
      artifact = url.pathname === '/artifact.html'
      const response = await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      await page.getByRole('navigation', { name: 'Seções' }).waitFor()
      // artifact.mjs remove a meta do SW. No Artifact simulado a origem do hash é
      // o Build A do proxy e a versão observada é conferida no rodapé D-86.
      let version
      if (artifact) {
        await page.locator('footer').waitFor()
        assert.ok((await page.locator('footer').innerText()).includes('versão ' + builds.a.commit),
          'rodapé do Artifact simulado não corresponde ao Build A')
        version = builds.a.version
      } else {
        version = await page.locator('meta[name="idiomas-build"]').getAttribute('content', { timeout: 3000 })
        assert.equal(version, builds.a.version, 'página não abriu Build A esperado')
      }
      versions.add(version)
      return response
    },
    profileData: (lang = p.lang, storage) => readProfile(page, lang, storage),
    expectData: async (lang, check, timeout = 12000, storage) => {
      // Somente repete a observação de persistência; não repete cliques nem mascara exceções.
      const deadline = Date.now() + timeout
      for (;;) {
        const data = await readProfile(page, lang, storage)
        try { await check(data); return data }
        catch (e) {
          if (!(e instanceof assert.AssertionError) || Date.now() >= deadline) throw e
          await delay(100)
        }
      }
    },
    setNetwork: async online => {
      offline = !online
      await context.setOffline(!online)
      assert.equal(await page.evaluate(() => navigator.onLine), online)
    },
    get offline() { return offline },
    shot: async name => {
      if (!evidenceDir) return
      assert.match(name, /^[a-z0-9-]+$/)
      const file = slug + '--' + name + '.jpg'
      await mkdir(evidenceDir, { recursive: true })
      await page.screenshot({ path: join(evidenceDir, file), animations: 'disabled', quality: 78, type: 'jpeg', timeout: 8000 })
      screenshots.push(file)
    },
  }
  try {
    context = await browser.newContext({ ...VIEWPORTS[p.tamanho], locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
    ctx.context = context
    const observe = tab => {
      tab.on('pageerror', e => errors.push({ type: 'pageerror', text: e.message, url: tab.url(), expected: false }))
      tab.on('console', m => {
        if (m.type() !== 'error') return
        const e = { type: 'console.error', text: m.text(), url: m.location().url, expected: false, offline }
        const rule = rules.find(r => r.match(e, ctx))
        if (rule) { e.expected = true; e.reason = rule.name }
        errors.push(e)
      })
    }
    context.on('page', observe)
    page = await context.newPage()
    ctx.page = page
    page.setDefaultTimeout(12000)
    await caso.run(ctx)
    assert.ok(versions.size, 'caso não abriu o build pelo ctx.open')
    const finalVersion = artifact ? builds.a.version : await page.locator('meta[name="idiomas-build"]').getAttribute('content', { timeout: 3000 })
    versions.add(finalVersion)
    result.buildB = finalVersion !== builds.a.version ? finalVersion : null
    assert.ok([builds.a.version, builds.b.version].includes(finalVersion), 'build final não reconhecido')
    await ctx.shot('resultado')
    result.status = 'verde'
  } catch (e) {
    result.failure = e.stack || String(e)
    try { if (page) await ctx.shot('falha') } catch (shotError) { notes.push('Captura de falha indisponível: ' + shotError.message) }
  } finally {
    try { await context?.close() }
    catch (e) { errors.push({ type: 'context.close', text: e.message, expected: false }) }
    try { await proxy.close() }
    catch (e) { errors.push({ type: 'proxy.close', text: e.message, expected: false }) }
  }
  for (const error of proxy.backend.errors) errors.push({ type: 'proxy', text: error, expected: false })
  if (errors.some(e => !e.expected)) {
    result.status = 'vermelho'
    result.failure = [result.failure, ...errors.filter(e => !e.expected).map(e => e.type + ': ' + e.text + ' (' + (e.url || '') + ')')].filter(Boolean).join('\n')
  }
  result.versions = [...versions]
  result.languages = [...languages]
  result.durationMs = Date.now() - start
  return result
}

// T2: fronteira de store.ts: doc/get/set/delete, collection/limit/get e user.id.
// Banco independente do fallback id:local/. Não inventa respostas de IA/voz/sync.
export const HOST_STORAGE = { prefix: 'portao:db:data/users/portao-ficticio/', uid: 'portao-ficticio' }

export async function simulateHost(ctx, { missing, docs = {}, level = 'A1', noSystemVoice = false }) {
  const canonical = ['db', 'user', 'sample', 'tts', 'dictation', 'downloads', 'mcp']
  assert.ok(missing.length && missing.every(c => canonical.includes(c) && !['db', 'user'].includes(c)))
  const granted = canonical.filter(c => !missing.includes(c) || process.env.PORTAO_T2_SABOTAR === 'capacidade')
  const global = { current: ctx.perfil.lang, minutes: 60, langs: {
    en: { status: 'later', level: 'B2' }, [ctx.perfil.lang]: { status: 'focus', level },
  } }
  await ctx.context.addInitScript(({ origin, storage, granted, docs, global, noSystemVoice }) => {
    if (location.origin !== origin) return
    const root = 'data/users/' + storage.uid + '/'
    const key = path => {
      if (!path.startsWith(root)) throw new Error('Caminho fora do usuário fictício: ' + path)
      return storage.prefix + path.slice(root.length)
    }
    const read = path => JSON.parse(localStorage.getItem(key(path)) || 'null')
    const audit = (operation, detail) => {
      const history = JSON.parse(localStorage.getItem('portao:host:audit') || '[]')
      history.push({ operation, detail })
      localStorage.setItem('portao:host:audit', JSON.stringify(history))
    }
    if (!localStorage.getItem('portao:host:seeded')) {
      localStorage.setItem('portao:host:seeded', '1')
      for (const [path, v] of Object.entries({ global, ...docs })) localStorage.setItem(key(root + path), JSON.stringify(v))
    }
    const unsupported = name => async () => {
      audit('call', name)
      throw { code: 'unavailable', message: 'Operação fora da fixture: ' + name }
    }
    const noEvents = () => () => {}
    const db = {
      doc: path => ({
        get: async () => { const value = read(path); audit('get', path); return { exists: value !== null, data: () => value } },
        set: async value => { localStorage.setItem(key(path), JSON.stringify(value)); audit('set', path) },
        delete: async () => { localStorage.removeItem(key(path)); audit('delete', path) },
      }),
      collection: path => ({ limit: n => ({ get: async () => {
        audit('list', path)
        const prefix = key(path) + '/'
        const docs = Object.keys(localStorage).filter(k => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
          .sort().slice(0, n).map(k => ({ id: k.slice(prefix.length), data: () => JSON.parse(localStorage.getItem(k)) }))
        return { docs }
      } }) }),
    }
    const caps = {
      db, user: { id: async () => storage.uid },
      sample: { json: unsupported('sample.json') },
      tts: { soundButton: async () => false, onSound: noEvents, onLine: noEvents,
        speak: unsupported('tts.speak'), add: unsupported('tts.add'), stop: async () => {} },
      dictation: { active: () => false, start: unsupported('dictation.start'), stop: async () => {},
        onPartial: noEvents, onFinal: noEvents, onState: noEvents },
      downloads: { save: unsupported('downloads.save') },
      // D-37: ambos os servidores declarados, mas desconectados no perfil descartável.
      mcp: { callTool: async (server, tool) => {
        audit('mcp', server + '/' + tool)
        throw { code: 'server_not_connected' }
      } },
    }
    globalThis.claude = { use: async name => {
      audit('use', name)
      if (!granted.includes(name)) throw { code: 'not_granted' }
      return caps[name]
    } }
    // canSpeak() também usa speechSynthesis. Simula aparelho sem voz de sistema
    // para exercitar saída por texto, sem fingir áudio reproduzido.
    if (noSystemVoice) Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true })
  }, { origin: ctx.origin, storage: HOST_STORAGE, granted, docs, global, noSystemVoice })
  ctx.note('Artifact SIMULADO D-37, concedidas: ' + granted.join(', ') + '; ausentes: ' + canonical.filter(c => !granted.includes(c)).join(', ') +
    (noSystemVoice ? '; speechSynthesis indisponível também' : '') + '; MCP declarado, conectores desconectados.')
}

export async function assertHostWrites(ctx, paths, requested) {
  const { audit, fallback } = await ctx.page.evaluate(() => ({
    audit: JSON.parse(localStorage.getItem('portao:host:audit') || '[]'),
    fallback: Object.keys(localStorage).filter(k => k.startsWith('id:local/')),
  }))
  for (const capability of ['db', 'user', ...requested]) {
    assert.ok(audit.some(x => x.operation === 'use' && x.detail === capability), 'App não consultou capacidade ' + capability)
  }
  for (const path of paths) {
    assert.ok(audit.some(x => x.operation === 'set' && x.detail === 'data/users/' + HOST_STORAGE.uid + '/' + path),
      'DADO_AUSENTE: db.doc().set() de ' + path)
  }
  assert.deepEqual(fallback, [], 'App caiu no fallback local em vez de usar db do host')
  assert.deepEqual(audit.filter(x => x.operation === 'call'), [], 'Capacidade de geração/voz foi invocada')
  ctx.note('Host: escritas reais via db.doc().set(): ' + paths.join(', ') + '; nenhum id:local/ ou chamada de sample/voz.')
}

// Controle negativo opt-in (env diferente de PORTAO_SABOTAR, reservada ao 07).
// Remove o dado já escrito depois da prova visual; reaplica a MESMA asserção.
export async function provePersisted(ctx, lang, check, pathOf, storage = { prefix: PREFIX, uid: 'local' }) {
  const before = await ctx.expectData(lang, check, 15000, storage)
  if (process.env.PORTAO_T2_SABOTAR === 'sem-dado') {
    const path = pathOf(before)
    assert.ok(Object.hasOwn(before.allDocs, path), 'Sabotagem não encontrou documento ' + path)
    await ctx.page.evaluate(key => localStorage.removeItem(key), storage.prefix + path)
    ctx.note('SABOTAGEM t2: removido ' + storage.prefix + path + ' após confirmação da tela e da escrita.')
  }
  const after = await ctx.profileData(lang, storage)
  check(after)
  return after
}

// Só as URLs das fixtures e o 503 exato. Demais falhas continuam vermelhas.
export function allowCorpus503(ctx, paths) {
  for (const path of paths) ctx.allowConsole({
    name: 'corpus local sem Postgres (consulta opcional ' + path + ')',
    match: e => e.url === ctx.origin + path &&
      e.text === 'Failed to load resource: the server responded with a status of 503 (Service Unavailable)',
  })
}

// Sem endpoint de geração no site atual: askJSON exige claude.use('sample').
// O proxy HTTP t1 já rejeita POSTs não-sync e rotas pagas de voz/MCP.
// Bloqueio adicional na fronteira Playwright para futuras rotas HTTP de IA.
export async function noSiteAI(ctx) {
  const attempted = []
  await ctx.context.route(url => url.origin === ctx.origin &&
    /^\/(?:api\/(?:ai|sample|llm|generate|chat|claude)(?:\/|$)|mcp(?:\/|$))/.test(url.pathname),
  async route => { attempted.push(route.request().url()); await route.abort('blockedbyclient') })
  return async () => {
    assert.equal(await ctx.page.evaluate(() => typeof globalThis.claude), 'undefined', 'Site tem ponte de sample')
    assert.deepEqual(attempted, [], 'Rota de IA solicitada no site sem IA')
    ctx.note('Site real local: ponte sample ausente; proxy t1 sem POST de geração/MCP; bloqueio de rotas HTTP de IA, nenhuma tentativa.')
  }
}

// Primeira tarefa não feita do diretor: não abrir #ler/#cards diretamente.
export async function openFirstTask(ctx, name) {
  const page = ctx.page
  const start = page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ hasText: 'Começar' })
  await start.waitFor({ state: 'visible', timeout: 20000 })
  assert.equal(await start.count(), 1)
  const first = page.locator('main ol li button').filter({ hasText: 'Começar' })
  assert.equal(await first.count(), 1)
  assert.equal(await first.getAttribute('aria-label'), await start.getAttribute('aria-label'))
  if (ctx.perfil.tamanho === 'celular') {
    const rect = await start.boundingBox()
    ctx.note('Hoje: botão Começar antes de rolar, y=' + Math.round(rect.y) + ', altura=' + Math.round(rect.height) + ' (viewport 844).')
  }
  await start.scrollIntoViewIfNeeded()
  if (ctx.perfil.tamanho === 'celular') await noHorizontalScroll(ctx, 'Hoje (primeira tarefa)')
  await ctx.shot('hoje-primeira-tarefa')
  await start.click()
}

// Primeiro quadro real: aguarda pixels de mais de uma cor no canvas, não só o
// canvas montado ou onReady, que no motor ocorre antes do primeiro RAF.
export async function firstGameFrame(ctx, prepare) {
  const page = ctx.page
  await page.getByRole('button', { name: 'Menu do jogo', exact: true }).waitFor({ timeout: 60000 })
  const world = page.locator('section.hud-full').first()
  await world.waitFor({ state: 'visible', timeout: 60000 })
  const canvas = world.locator('canvas[role="img"]').first()
  await canvas.waitFor({ state: 'visible', timeout: 60000 })
  await page.getByText('Montando a cidade…', { exact: true }).waitFor({ state: 'hidden', timeout: 120000 })
  const fallback = await world.evaluate(el => el.classList.contains('game-fallback'))
  if (prepare) await prepare(ctx, { fallback })
  await page.waitForFunction(() => {
    const c = document.querySelector('section.hud-full canvas[role="img"]')
    if (!c || !c.width || !c.height) return false
    const small = document.createElement('canvas')
    small.width = small.height = 32
    const g = small.getContext('2d', { willReadFrequently: true })
    g.drawImage(c, 0, 0, 32, 32)
    const data = g.getImageData(0, 0, 32, 32).data
    const colors = new Set()
    let opaque = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 0) { opaque++; colors.add([data[i], data[i + 1], data[i + 2]].join(',')) }
    }
    return opaque > 512 && colors.size > 12
  }, null, { timeout: 60000 })
  const rect = await world.boundingBox()
  assert.deepEqual([rect.x, rect.y, rect.width, rect.height], [0, 0, VIEWPORTS[ctx.perfil.tamanho].viewport.width, VIEWPORTS[ctx.perfil.tamanho].viewport.height])
  assert.equal(await page.getByRole('navigation', { name: 'Seções' }).count(), 0)
  const city = await world.getAttribute('aria-label')
  assert.ok(city?.includes('jogo em tela cheia'), 'Cidade sem identificação')
  if (fallback) {
    assert.ok(await world.getByText(/Cidade 2.5D/).isVisible(), 'Fallback não declarado')
    assert.ok(await world.locator('.game-fallback-reason').isVisible(), 'Fallback sem aviso')
  }
  ctx.note('Primeiro quadro: ' + city + ' · ' + (fallback ? 'fallback 2.5D declarado' : '3D SwiftShader') + ' · canvas com pixels opacos e >12 cores.')
  return { city, fallback }
}

// A primeira leitura já aberta é uma pequena fixture inventada com glosa PT;
// não substitui dados de produto nem cria o card esperado (ele nasce pela UI).
export async function openMobileReading(ctx, reading, target, pt) {
  const { page, perfil: { lang } } = ctx
  allowCorpus503(ctx, ['/api/corpus/word?lang=' + lang + '&w=' + encodeURIComponent(target)])
  // D-77: manifesto humano opcional ainda não existe para ar/ja neste checkout.
  // human.ts retorna mapa vazio; a leitura e o texto/cartão não dependem dele.
  ctx.allowConsole({
    name: 'manifesto de voz humana opcional não publicado no checkout: ' + lang,
    match: e => e.url === ctx.origin + '/audio/' + lang + '/human.json' &&
      e.text === 'Failed to load resource: the server responded with a status of 404 (Not Found)',
  })
  await ctx.seed({ langs: { de: { status: 'later', level: 'A1' }, [lang]: { status: 'focus', level: 'A1' } },
    docs: { ['l-' + lang + '/meta/current']: { text: reading, marked: [] } } })
  await ctx.open('#hoje')
  await openFirstTask(ctx, /^Ler:/)
  await page.getByRole('heading', { name: reading.title, exact: true }).waitFor({ state: 'visible' })
  const content = page.locator('article .read')
  await content.waitFor({ state: 'visible' })
  assert.equal(await content.getAttribute('lang'), lang)
  assert.equal(await content.getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr')
  await content.scrollIntoViewIfNeeded()
  await noHorizontalScroll(ctx, 'leitura')
  const word = content.locator('[data-w="' + target + '"]')
  await word.tap()
  await page.getByText('PT: ' + pt, { exact: true }).waitFor({ state: 'visible' })
  await content.locator('[data-w="' + target + '"].on').waitFor({ state: 'visible' })
  await ctx.expectData(lang, d => {
    assert.deepEqual(d.docs['l-' + lang + '/meta/current']?.marked, [target])
  })
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  await page.getByRole('button', { name: 'Fechar', exact: true }).waitFor({ state: 'hidden' })
  await content.scrollIntoViewIfNeeded()
  await ctx.shot(lang === 'ar' ? 'rtl' : 'leitura-japones')
  return content
}

export async function noHorizontalScroll(ctx, where) {
  const dimensions = await ctx.page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth,
  }))
  assert.equal(dimensions.client, VIEWPORTS[ctx.perfil.tamanho].viewport.width, 'Viewport divergente em ' + where)
  assert.ok(dimensions.scroll <= dimensions.client, 'Rolagem horizontal em ' + where + ': ' + JSON.stringify(dimensions))
  ctx.note(where + ': scrollWidth=' + dimensions.scroll + ' ≤ clientWidth=' + dimensions.client)
}
