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
