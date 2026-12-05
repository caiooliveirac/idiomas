// #370 / M1: medições locais, sem navegador no CI e sem importar o portão de estudo.
//   PORT=3160 node server/static.mjs
//   CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome \
//   npx --yes -p playwright-core -c 'node scripts/pwa/medir.mjs'
// IDIOMAS_E2E_URL: origem HTTP local alternativa; MEDIR_EVIDENCIAS: diretório de saída.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { cpus, availableParallelism, totalmem, platform, release, arch, tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { medirBytes } from './orcamento.mjs'

const raiz = fileURLToPath(new URL('../../', import.meta.url))
const TIMEOUT = 120_000
const SILENCIO_MS = 1500
const RODADAS = 3
const perfis = [
  { nome: 'desktop', viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false },
  { nome: 'celular', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
]
const modos = [
  { nome: 'Site', path: '/' },
  { nome: 'Artifact local, não o publicado', path: '/artifact.html' },
]
const rotas = ['hoje', 'jogar']

async function esperar(fn, descricao, timeout = TIMEOUT) {
  const deadline = performance.now() + timeout
  while (performance.now() < deadline) {
    const value = await fn()
    if (value) return value
    await delay(50)
  }
  throw new Error(`Tempo esgotado: ${descricao}`)
}

const http = url => /^https?:\/\//.test(url)
const hash = buffer => createHash('sha256').update(buffer).digest('hex')

// Rede: IDs de requisição só são únicos dentro de uma sessão CDP.
// Conta também os fetches do SW (install, cache miss e revalidação de fontes).
// A resposta SW à página NÃO é uma segunda transferência pelo fio.
export class Rede {
  constructor() {
    this.ativa = false
    this.registros = []
    this.pendentes = new Map()
    this.ignoradas = new Set()
    this.semInicio = []
    this.ultimo = 0
  }
  iniciar() {
    assert.equal(this.pendentes.size, 0, 'Requisições da visita anterior ainda pendentes')
    this.ativa = true
    this.registros = []
    this.ignoradas = new Set()
    this.semInicio = []
    this.inicio = this.ultimo = performance.now()
  }
  evento(sessao, alvo, metodo, p) {
    if (!this.ativa || !metodo.startsWith('Network.')) return
    const id = `${sessao}:${p.requestId}`
    let r = this.pendentes.get(id)
    switch (metodo) {
      case 'Network.requestWillBeSent':
        if (r) { // CDP reutiliza requestId no redirect; não há loadingFinished intermediário.
          r.status = p.redirectResponse?.status
          r.fim = 'redirect'
          this.pendentes.delete(id)
        }
        if (!http(p.request.url)) { this.ignoradas.add(id); return }
        this.ignoradas.delete(id)
        r = { alvo, url: p.request.url, metodo: p.request.method, tipo: p.type, disco: false, memoria: false,
          sw: false, fonteSW: null, status: null, fim: 'pendente', encodedDataLength: null, parcialCDP: 0 }
        this.registros.push(r)
        this.pendentes.set(id, r)
        break
      case 'Network.requestServedFromCache':
        if (r) r.memoria = true
        break
      case 'Network.responseReceived':
        if (r) {
          r.status = p.response.status
          r.parcialCDP = Math.max(0, p.response.encodedDataLength || 0)
          r.tipo = p.type
          r.disco = !!p.response.fromDiskCache
          r.sw = !!p.response.fromServiceWorker
          r.fonteSW = p.response.serviceWorkerResponseSource ?? null
        }
        break
      case 'Network.dataReceived':
        if (r) r.parcialCDP += Math.max(0, p.encodedDataLength || 0)
        break
      case 'Network.loadingFinished':
      case 'Network.loadingFailed':
        if (r) {
          r.fim = metodo === 'Network.loadingFinished' ? 'completa' : 'falhou'
          if (r.fim === 'completa') r.encodedDataLength = p.encodedDataLength
          else r.erro = p.errorText
          this.pendentes.delete(id)
        } else if (metodo === 'Network.loadingFinished' && !this.ignoradas.has(id)) {
          // Ex.: script do worker buscado pelo browser antes da criação do alvo.
          // Sem requestWillBeSent não sabemos URL/origem nem se foi cache.
          this.semInicio.push({ alvo, encodedDataLength: p.encodedDataLength })
        }
        this.ignoradas.delete(id)
        break
      default: return
    }
    if (r) this.ultimo = performance.now()
  }
  async estabilizar() {
    // Fetch de erro HTTP pode não ser consumido pelo app (ex. corpus 503 ou
    // manifesto HD 404). Chromium então emite responseReceived, mas não
    // loadingFinished, mesmo minutos depois. Não inventar bytes nem bloquear
    // a medição indefinidamente: manter o HTTP e o parcial CDP no laudo.
    // Uma resposta bem-sucedida ou sem status ainda pendente continua erro.
    try {
      await esperar(() => [...this.pendentes.values()].every(r => r.status >= 400) &&
        performance.now() - this.ultimo >= SILENCIO_MS, 'rede CDP sem pendências de sucesso e silenciosa')
      for (const [id, r] of this.pendentes) {
        r.fim = 'sem-loadingFinished'
        r.erro = 'HTTP de erro sem conclusão CDP na janela observada'
        this.pendentes.delete(id)
      }
    } catch (error) {
      console.error('CDP pendentes:', [...this.pendentes.values()])
      throw error
    }
  }
  terminar() {
    assert.equal(this.pendentes.size, 0, 'Medição de rede incompleta')
    this.ativa = false
    return { janelaMs: performance.now() - this.inicio, ...resumirRede(this.registros), semInicio: this.semInicio, recursos: this.registros }
  }
}

export function resumirRede(registros) {
  const porFonte = {}
  let bytesTransferidos = 0, requisicoesRede = 0
  for (const r of registros) {
    const fonte = r.sw ? `pagina-via-sw:${r.fonteSW || 'desconhecida'}`
      : `${r.alvo}:${r.disco ? 'disco' : r.memoria ? 'memoria' : 'rede'}`
    const item = porFonte[fonte] ??= { requisicoes: 0, completas: 0, bytesCDP: 0, bytesTransferidos: 0 }
    item.requisicoes++
    if (r.fim !== 'completa') continue
    item.completas++
    item.bytesCDP += r.encodedDataLength
    if (!r.sw) {
      // Em respostas do cache HTTP o CDP normalmente emite zero; se houver
      // bytes (ex. revalidação), não os substituímos pelo tamanho do corpo.
      item.bytesTransferidos += r.encodedDataLength
      bytesTransferidos += r.encodedDataLength
      if (r.encodedDataLength > 0) requisicoesRede++
    }
  }
  return {
    requisicoes: registros.length,
    requisicoesRede,
    bytesTransferidos,
    falhas: registros.filter(r => r.fim === 'falhou').length,
    httpErros: registros.filter(r => r.status >= 400).length,
    semFim: registros.filter(r => r.fim === 'sem-loadingFinished').length,
    bytesParciaisForaDoTotal: registros.filter(r => !r.sw && r.fim !== 'completa')
      .reduce((sum, r) => sum + (r.parcialCDP ?? 0), 0),
    redirects: registros.filter(r => r.fim === 'redirect').length,
    porFonte,
  }
}

// Playwright oferece CDPSession de página, mas não de service worker. Usamos
// a porta DevTools efêmera do mesmo Chromium (loopback, perfil descartável)
// para auto-attach nos dois tipos de alvo ANTES dos primeiros fetches.
// O worker é pausado só até Network.enable, depois executa normalmente.
async function observarCDP(perfil, rede) {
  const [port, path] = readFileSync(join(perfil, 'DevToolsActivePort'), 'utf8').trim().split('\n')
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`)
  await once(ws, 'open')
  let seq = 0, erro, fechando = false
  const comandos = new Map(), alvos = new Map()
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++seq
    const timer = setTimeout(() => {
      comandos.delete(id)
      reject(new Error(`CDP não respondeu: ${method}`))
    }, 30_000)
    comandos.set(id, { resolve, reject, timer })
    try { ws.send(JSON.stringify({ id, method, params, sessionId })) }
    catch (error) { comandos.delete(id); clearTimeout(timer); reject(error) }
  })
  const falhou = error => { erro ??= error }
  ws.addEventListener('error', () => falhou(new Error('Conexão CDP interrompida')))
  ws.addEventListener('close', () => {
    if (!fechando) falhou(new Error('Conexão CDP fechada inesperadamente'))
    for (const c of comandos.values()) { clearTimeout(c.timer); c.reject(new Error('CDP fechado')) }
    comandos.clear()
  })
  async function receber({ data }) {
    const m = JSON.parse(data), p = m.params
    if (m.id) {
      const c = comandos.get(m.id)
      if (!c) return
      comandos.delete(m.id)
      clearTimeout(c.timer)
      if (m.error) c.reject(new Error(m.error.message)); else c.resolve(m.result)
      return
    }
    if (m.method === 'Target.attachedToTarget') {
      const id = p.sessionId
      const alvo = { tipo: p.targetInfo.type, pronto: false }
      alvos.set(id, alvo)
      await send('Network.enable', {}, id)
      await send('Runtime.runIfWaitingForDebugger', {}, id)
      alvo.pronto = true
    } else if (m.method === 'Target.detachedFromTarget') {
      alvos.delete(p.sessionId)
    } else if (alvos.has(m.sessionId)) {
      rede.evento(m.sessionId, alvos.get(m.sessionId).tipo, m.method, p)
    }
  }
  ws.addEventListener('message', m => { receber(m).catch(falhou) })
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true,
    filter: [{ type: 'page' }, { type: 'service_worker' }] })
  return {
    pronto: async () => esperar(() => {
      if (erro) throw erro
      const pages = [...alvos.values()].filter(a => a.tipo === 'page')
      return pages.length && pages.every(a => a.pronto)
    }, 'CDP conectado à página'),
    conferir: () => { if (erro) throw erro },
    fechar: () => { fechando = true; ws.close() },
  }
}

// Fixture inventada: um card vencido, suficiente para o primeiro item de Hoje
// ser uma revisão sem IA, sem alterar a nota entre frio e quente.
function prepararPerfil({ origem, jogo }) {
  if (location.origin !== origem) return
  if (!localStorage.getItem('medir:seeded')) {
    const day = 86_400_000, now = Date.now()
    localStorage.setItem('medir:seeded', '1')
    localStorage.setItem('id:local/l-de/cards/medir-lampe', JSON.stringify({
      id: 'medir-lampe', lemma: 'Lampe', word: 'Lampe', front: 'Die **Lampe** ist hell.', pt: 'lâmpada',
      state: 'review', S: 10, D: 5, reps: 3, lapses: 0, last: now - 11 * day, due: now - day, created: now - 30 * day,
    }))
  }
  if (!jogo) return
  // O onReady do motor acontece ANTES de requestAnimationFrame renderizar.
  // Observar draw calls no framebuffer visível, com amostra de pixels no
  // fim da callback que desenhou (antes de o Chromium descartar o buffer).
  // Não forçamos preserveDrawingBuffer, qualidade, GPU ou relógio.
  const originais = [], amostrando = new WeakSet()
  for (const proto of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype].filter(Boolean)) {
    for (const nome of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
      const draw = proto[nome]
      if (typeof draw !== 'function') continue
      const descritor = Object.getOwnPropertyDescriptor(proto, nome)
      const hook = function (...args) {
        const result = draw.apply(this, args)
        const canvas = this.canvas
        if (!window.__medirQuadro && !amostrando.has(this) && canvas instanceof HTMLCanvasElement &&
            canvas.matches('section.hud-full canvas[aria-label*="cidade em 3D"]') &&
            this.getParameter(this.FRAMEBUFFER_BINDING) === null) {
          amostrando.add(this)
          const gl = this
          queueMicrotask(() => {
            amostrando.delete(gl)
            if (window.__medirQuadro || !canvas.isConnected || gl.getParameter(gl.FRAMEBUFFER_BINDING) !== null) return
            const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
            if (!w || !h) return
            const cores = new Set()
            const pixel = new Uint8Array(4)
            for (const x of [0.2, 0.5, 0.8]) for (const y of [0.2, 0.5, 0.8]) {
              gl.readPixels(Math.floor(w * x), Math.floor(h * y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
              if (pixel[3]) cores.add(Array.from(pixel).join(','))
            }
            if (cores.size < 2) return // canvas vazio/clear uniforme não é quadro da cidade
            const desenhadoMs = performance.now()
            window.__medirQuadro = { desenhadoMs, buffer: [w, h], coresDistintas: cores.size, apresentadoMs: null }
            for (const restaurar of originais) restaurar()
            requestAnimationFrame(() => {
              if (canvas.isConnected) window.__medirQuadro.apresentadoMs = performance.now()
            })
          })
        }
        return result
      }
      proto[nome] = hook
      originais.push(() => { if (descritor) Object.defineProperty(proto, nome, descritor); else delete proto[nome] })
    }
  }
}

async function primeiraTarefa(page) {
  const tarefa = page.getByRole('button', { name: 'Revisar cards (FSRS)', exact: true })
  await tarefa.waitFor({ state: 'visible' })
  assert.equal(await tarefa.textContent(), 'Começar', 'A revisão deve ser a primeira tarefa pendente')
  const antes = await tarefa.evaluate(el => {
    const r = el.getBoundingClientRect()
    return { topo: Math.round(r.top), fundo: Math.round(r.bottom), viewport: innerHeight,
      acimaDaDobra: r.top >= 0 && r.bottom <= innerHeight }
  })
  await tarefa.click({ trial: true }) // não só existência: estável, recebe eventos, habilitada; scroll real
  const tempoMs = await page.evaluate(() => performance.now()) // origem: navigationStart
  assert.ok(await tarefa.evaluate(el => {
    const r = el.getBoundingClientRect()
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
  }), 'Tarefa não entrou no viewport')
  return { tempoMs, tarefa: await tarefa.getAttribute('aria-label'), antesDoScroll: antes }
}

async function primeiroQuadro(page) {
  // Uma única espera no renderer evita acrescentar vários round-trips e
  // quadros caros de software à marca de tempo. Não aceita o fallback 2.5D.
  const resultado = await page.waitForFunction(() => {
    const quadro = window.__medirQuadro
    const canvas = document.querySelector('section.hud-full canvas[aria-label*="cidade em 3D"]')
    const menu = document.querySelector('button[aria-label="Menu do jogo"]')
    if (!quadro?.apresentadoMs || !canvas || !menu || menu.disabled) return false
    if ([...document.querySelectorAll('span')].some(el => el.textContent === 'Montando a cidade…')) return false
    const r = canvas.getBoundingClientRect(), style = getComputedStyle(canvas)
    if (r.width <= 0 || r.height <= 0 || r.bottom <= 0 || r.top >= innerHeight ||
        style.visibility !== 'visible' || style.display === 'none') return false
    const m = menu.getBoundingClientRect()
    if (!menu.contains(document.elementFromPoint(m.x + m.width / 2, m.y + m.height / 2))) return false
    return { tempoMs: performance.now(), quadro }
  }, null, { timeout: TIMEOUT, polling: 50 })
  return resultado.jsonValue()
}

async function cacheVerificado(page, site, versao, shell, origem) {
  if (site) await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: TIMEOUT })
  const cache = await page.evaluate(async versao => {
    const nomes = await caches.keys()
    const shell = 'idiomas-shell-' + versao
    const chaves = nomes.includes(shell) ? (await (await caches.open(shell)).keys()).map(r => r.url).sort() : []
    return { controller: navigator.serviceWorker.controller?.scriptURL ?? null,
      registros: (await navigator.serviceWorker.getRegistrations()).length, nomes, shell: chaves }
  }, versao)
  if (site) {
    assert.equal(cache.controller, origem + '/sw.js')
    assert.deepEqual(cache.shell, Object.keys(shell).map(path => origem + (path === 'index.html' ? '/' : '/' + path)).sort(),
      'Shell real difere do orçamento: conferir install() e arquivosShell()')
  } else {
    assert.equal(cache.registros, 0, 'Artifact local não deveria registrar SW')
    assert.equal(cache.controller, null)
  }
  return cache
}

async function visitar({ page, cdp, rede, url, rota, site, versao, shell, origem, quente }) {
  const erros = [], consoleErros = []
  const onErro = e => erros.push(e.message)
  const onConsole = m => { if (m.type() === 'error' || m.type() === 'warning') consoleErros.push({ tipo: m.type(), texto: m.text(), url: m.location().url }) }
  page.on('pageerror', onErro)
  page.on('console', onConsole)
  try {
    rede.iniciar()
    const response = await page.goto(url, { waitUntil: 'commit', timeout: TIMEOUT })
    assert.equal(response?.status(), 200, url)
    const marco = rota === 'hoje' ? await primeiraTarefa(page) : await primeiroQuadro(page)
    console.log(`  ${quente ? 'quente' : 'frio'} ${url} · marco ${marco.tempoMs.toFixed(0)} ms`)
    assert.equal(await page.evaluate(() => location.hash), '#' + rota)
    if (site) assert.equal(await page.locator('meta[name="idiomas-build"]').getAttribute('content'), versao)
    const viewportCSS = await page.evaluate(() => ({ largura: innerWidth, altura: innerHeight, dpr: devicePixelRatio, concorrencia: navigator.hardwareConcurrency, toque: matchMedia('(pointer: coarse)').matches }))
    const cache = await cacheVerificado(page, site, versao, shell, origem)
    await rede.estabilizar()
    cdp.conferir()
    const redeAferida = rede.terminar()
    const doc = redeAferida.recursos.find(r => r.alvo === 'page' && r.tipo === 'Document')
    assert.ok(doc && doc.fim === 'completa', 'CDP perdeu a navegação principal')
    assert.equal(doc.sw, site && quente, 'Navegação não corresponde à condição declarada')
    if (site && quente) assert.equal(doc.fonteSW, 'cache-storage', 'Segunda visita não veio do shell em cache')
    if (!quente) assert.ok(doc.encodedDataLength > 0, 'Perfil frio não transferiu o HTML')
    if (!site) assert.ok(!redeAferida.recursos.some(r => r.alvo === 'service_worker' || r.sw), 'Artifact local passou pelo SW')
    assert.deepEqual(erros, [], 'Exceções inesperadas de página')
    return { ...marco, viewportCSS, cache, rede: redeAferida, erros, console: consoleErros }
  } finally {
    page.off('pageerror', onErro)
    page.off('console', onConsole)
  }
}

export async function par({ chromium, executablePath, perfil, modo, rota, origem, versao, shell }) {
  const dir = mkdtempSync(join(tmpdir(), 'idiomas-medir-'))
  let context, cdp
  try {
    context = await chromium.launchPersistentContext(dir, {
      executablePath, viewport: perfil.viewport, isMobile: perfil.isMobile, hasTouch: perfil.hasTouch,
      locale: 'pt-BR', timezoneId: 'America/Sao_Paulo',
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--remote-debugging-port=0'],
    })
    await context.addInitScript(prepararPerfil, { origem, jogo: rota === 'jogar' })
    const rede = new Rede()
    cdp = await observarCDP(dir, rede)
    const page = context.pages()[0]
    page.setDefaultTimeout(TIMEOUT)
    await cdp.pronto()
    const url = origem + modo.path + '#' + rota
    const comum = { cdp, rede, url, rota, site: modo.path === '/', versao, shell, origem }
    const frio = await visitar({ ...comum, page, quente: false })
    // Sai do documento e volta por navegação normal (não reload nem BFCache).
    // Mantém o mesmo perfil, HTTP cache, SW e a sessão CDP já habilitada.
    // Criar outra aba enquanto o SwiftShader ainda desenhava mostrou timeout
    // de Network.enable, mesmo com o primeiro quadro já comprovado.
    await page.goto('about:blank', { waitUntil: 'commit', timeout: TIMEOUT })
    await cdp.pronto()
    const quente = await visitar({ ...comum, page, quente: true })
    // Prova do handler de Hoje, fora da janela de medição, sem avaliar o card.
    if (rota === 'hoje') {
      const onErro = e => quente.erros.push(e.message)
      page.on('pageerror', onErro)
      try {
        await page.getByRole('button', { name: 'Revisar cards (FSRS)', exact: true }).click()
        await page.waitForURL(/#cards$/)
        await page.getByRole('button', { name: 'Virar', exact: true }).waitFor({ state: 'visible' })
        await page.getByText(/Die .*Lampe.* ist hell/).first().waitFor({ state: 'visible' })
        assert.deepEqual(quente.erros, [], 'Exceções depois de abrir o card')
        quente.cliqueConfirmado = true
      } finally { page.off('pageerror', onErro) }
    }
    return { frio, quente }
  } catch (error) {
    console.error(`Par ${modo.nome} / ${perfil.nome} / #${rota} falhou:`, error.message)
    throw error
  } finally {
    cdp?.fechar()
    try { await context?.close() } finally { rmSync(dir, { recursive: true, force: true }) }
  }
}

export function estatistica(valores) {
  assert.equal(valores.length, RODADAS)
  const ordenados = [...valores].sort((a, b) => a - b)
  return { mediana: ordenados[1], pior: ordenados[2] }
}

function tabela(resultados) {
  const linhas = []
  for (const { nome: modo } of modos) for (const { nome: perfil } of perfis) for (const rota of rotas) {
    for (const condicao of ['frio', 'quente']) {
      const amostras = resultados.filter(r => r.modo === modo && r.perfil === perfil && r.rota === rota).map(r => r[condicao])
      const stat = fn => estatistica(amostras.map(fn))
      linhas.push({ modo, perfil, rota, condicao,
        tempoMs: stat(a => a.tempoMs),
        quadroMs: rota === 'jogar' ? stat(a => a.quadro.apresentadoMs) : null,
        requisicoes: stat(a => a.rede.requisicoes), requisicoesRede: stat(a => a.rede.requisicoesRede),
        bytesTransferidos: stat(a => a.rede.bytesTransferidos),
        bytesPagina: stat(a => Object.entries(a.rede.porFonte).filter(([k]) => k.startsWith('page:'))
          .reduce((n, [, v]) => n + v.bytesTransferidos, 0)),
        bytesWorker: stat(a => Object.entries(a.rede.porFonte).filter(([k]) => k.startsWith('service_worker:'))
          .reduce((n, [, v]) => n + v.bytesTransferidos, 0)),
        semFim: stat(a => a.rede.semFim),
        bytesParciais: stat(a => a.rede.bytesParciaisForaDoTotal),
        httpErros: stat(a => a.rede.httpErros),
        swCache: stat(a => a.rede.porFonte['pagina-via-sw:cache-storage']?.requisicoes ?? 0),
        swRede: stat(a => a.rede.porFonte['pagina-via-sw:network']?.requisicoes ?? 0),
        cacheHTTP: stat(a => Object.entries(a.rede.porFonte).filter(([k]) => /:(disco|memoria|http-cache)$/.test(k)).reduce((n, [, v]) => n + v.requisicoes, 0)),
      })
    }
  }
  return linhas
}

const fmt = (s, decimals = 0) => s ? `${s.mediana.toFixed(decimals)} / ${s.pior.toFixed(decimals)}` : '—'
const marcador = '<!-- fim da saída automática de medir.mjs -->'
function markdown(r) {
  return [
    '# #370 · Peso e tempo do build (#366 / M1)',
    '',
    `Execução: ${r.data} (UTC); versão do site D-86: \`${r.versao}\`.`,
    `Duração da execução: ${(r.duracaoMs / 1000).toFixed(1)} s, fim ${r.fim}.`,
    `Máquina: ${r.maquina.cpu}; ${r.maquina.cpusDisponiveis} CPUs disponíveis; ${r.maquina.memoriaMiB} MiB; ${r.maquina.so}; Node ${r.maquina.node}; Chromium ${r.chromium}; Playwright Core ${r.playwright}. WebGL por software (SwiftShader), não FPS de aparelho físico.`,
    `Limites cgroup: cpu.max=${r.maquina.cgroupCpu ?? 'n/d'}; memory.max=${r.maquina.cgroupMemoria ?? 'n/d'} bytes.`,
    '',
    'Comando (com build previamente gerado):',
    '~~~sh', r.comando, '~~~', '',
    '| Arquivo / régua | Bytes |', '| --- | ---: |',
    ...Object.entries(r.bytes).map(([k, v]) => `| ${k} | ${v} |`), '',
    '## Método e escopo',
    '- 3 pares independentes por modo, viewport e rota. Cada par começa com um perfil Chromium descartável, cache vazio e um card alemão inventado vencido. Segunda visita: sair para about:blank e navegar de novo ao mesmo endereço no mesmo perfil (sem reload, back/forward ou bypass do cache); sem avaliar a revisão. Site com SW ativo e shell conferido pela lista real de entradas; Artifact local, não o publicado, sem SW e sem simular capacidades.',
    '- Entradas diretas #hoje e #jogar; cada uma tem seu próprio par frio/quente, portanto o jogo frio não herda o cache de Hoje. Tempos em ms do navigationStart (performance.now). Hoje: primeira tarefa de revisão visível, estável, habilitada e recebendo eventos (trial click com scroll); clique real na segunda visita abre o card e o botão Virar, depois da medição. Jogo: canvas 3D visível com draw call no framebuffer padrão, pixels não uniformes e rAF subsequente, montagem encerrada e centro do menu recebendo eventos (hit-test). Nenhum tempo é o evento load.',
    '- Rede: janela desde antes da navegação até o marco, instalação do SW (no site) e 1500 ms de silêncio sem requisições de sucesso pendentes. CDP Network.loadingFinished.encodedDataLength dos alvos página e service_worker, incluindo cabeçalhos contabilizados pelo Chromium, não tamanho decodificado do corpo. Respostas entregues pelo SW à página não são somadas de novo; os fetches de rede do próprio worker são contados. HTTP cache pode ter zero bytes; revalidação com bytes conta. Requisições HTTP(S) incluem as entregas lógicas à página e os fetches do worker (dois alvos CDP), falhas e redirects; bytes só de conclusões observáveis. Fetches com HTTP de erro sem loadingFinished após a janela são registrados como sem fim, com bytes parciais CDP à parte (fora do total). Download/atualização do script do SW pelo processo do navegador e bytes de requisições incompletas/redirects sem loadingFinished podem não ser atribuíveis pelo CDP; registros sem início não entram no total. Não é captura de pacotes TLS/TCP.',
    '- Site inicial = soma dos arquivos únicos pré-cacheados no install do SW, não toda a transferência de primeira visita; não inclui sw.js nem packs/fontes/mundo sob demanda. O JSON guarda a lista, as requisições individuais, fontes, erros e contagem sem início.',
    '- Servidor local sem compressão/latência de produção, fontes externas reais, sem throttling, celular emulado (390×844, toque). O Artifact local não contém a meta viewport que o host real acrescenta; o JSON registra o viewport CSS observado. O perfil é frio para o navegador, não para o cache de arquivos do SO.',
    '',
    '## Tabelas · mediana / pior (3 rodadas por linha)',
    '',
    '| Modo | Perfil | Entrada | Cache | Tela utilizável (ms) | Quadro desenhado/apresentável (ms) | Requisições CDP | Req. com bytes | Bytes transferidos | Página/rede (B) | Worker/rede (B) | HTTP sem fim | Parciais fora (B) | SW Cache Storage (req.) | SW via rede (req.) | Cache HTTP (req.) |',
    '| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...r.tabela.map(a => `| ${a.modo} | ${a.perfil} | ${a.rota} | ${a.condicao} | ${fmt(a.tempoMs)} | ${fmt(a.quadroMs)} | ${fmt(a.requisicoes)} | ${fmt(a.requisicoesRede)} | ${fmt(a.bytesTransferidos)} | ${fmt(a.bytesPagina)} | ${fmt(a.bytesWorker)} | ${fmt(a.semFim)} | ${fmt(a.bytesParciais)} | ${fmt(a.swCache)} | ${fmt(a.swRede)} | ${fmt(a.cacheHTTP)} |`),
    '', 'Valores individuais e diagnóstico: [medicao.json](medicao.json).', '', marcador, '',
  ].join('\n')
}

async function main() {
  const require = createRequire(import.meta.url)
  const cli = process.env.PATH.split(delimiter).map(dir => join(dir, 'playwright-core')).find(existsSync)
  const pw = cli ? dirname(realpathSync(cli)) : 'playwright-core'
  const { chromium } = require(pw)
  const playwright = require(cli ? join(pw, 'package.json') : 'playwright-core/package.json').version
  const executablePath = process.env.CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium-1255/chrome-linux64/chrome'
  const origem = new URL(process.env.IDIOMAS_E2E_URL || 'http://127.0.0.1:3160').origin
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origem).hostname), 'Medição somente contra servidor local')
  const dist = join(raiz, 'dist')
  const { bytes, shell } = medirBytes(dist)
  const index = readFileSync(join(dist, 'index.html'))
  const artifact = readFileSync(join(dist, 'artifact.html'))
  const versao = index.toString().match(/<meta name="idiomas-build" content="([^"]+)">/)?.[1]
  assert.ok(versao, 'Build sem versão D-86: execute npm run build')
  for (const [path, buffer] of [['/', index], ['/artifact.html', artifact]]) {
    const response = await fetch(origem + path, { signal: AbortSignal.timeout(15_000) })
    assert.equal(response.status, 200)
    assert.equal(hash(Buffer.from(await response.arrayBuffer())), hash(buffer), `${path} servido não é o build local`)
  }
  const inicio = performance.now()
  const r = {
    data: new Date().toISOString(), versao, bytes, shell, sha256: { index: hash(index), artifact: hash(artifact) },
    maquina: { so: `${platform()} ${release()} ${arch()}`, cpu: cpus()[0].model, cpusDisponiveis: availableParallelism(),
      memoriaMiB: Math.round(totalmem() / 1024 ** 2),
      cgroupCpu: existsSync('/sys/fs/cgroup/cpu.max') ? readFileSync('/sys/fs/cgroup/cpu.max', 'utf8').trim() : null,
      cgroupMemoria: existsSync('/sys/fs/cgroup/memory.max') ? readFileSync('/sys/fs/cgroup/memory.max', 'utf8').trim() : null,
      node: process.version },
    chromium: null, playwright, executablePath,
    comando: `${process.env.MEDIR_EVIDENCIAS ? 'MEDIR_EVIDENCIAS=' + process.env.MEDIR_EVIDENCIAS + ' ' : ''}IDIOMAS_E2E_URL=${origem} CHROMIUM_EXECUTABLE=${executablePath} npx --yes -p playwright-core -c 'node scripts/pwa/medir.mjs'`,
    perfis, rodadas: RODADAS, resultados: [],
  }
  const { execFileSync } = await import('node:child_process')
  r.chromium = execFileSync(executablePath, ['--version'], { encoding: 'utf8' }).trim()
  const saida = resolve(process.env.MEDIR_EVIDENCIAS || join(raiz, 'docs/evidencias/issue-366'))
  for (let rodada = 1; rodada <= RODADAS; rodada++) for (const modo of modos) for (const perfil of perfis) for (const rota of rotas) {
    const resultado = await par({ chromium, executablePath, perfil, modo, rota, origem, versao, shell })
    r.resultados.push({ rodada, modo: modo.nome, perfil: perfil.nome, rota, ...resultado })
    const { frio, quente } = resultado
    console.log(`${rodada}/${RODADAS} ${modo.nome} · ${perfil.nome} · #${rota}: frio ${frio.tempoMs.toFixed(0)} ms / ${frio.rede.bytesTransferidos} B, quente ${quente.tempoMs.toFixed(0)} ms / ${quente.rede.bytesTransferidos} B`)
  }
  r.tabela = tabela(r.resultados)
  r.fim = new Date().toISOString()
  r.duracaoMs = performance.now() - inicio
  mkdirSync(saida, { recursive: true })
  const md = join(saida, 'medicao.md')
  // Preserva a revisão humana (comparação entre execuções, laudo, ADR) no
  // trecho APÓS o marcador. Ela não é regenerada nem confundida com números novos.
  const anterior = existsSync(md) ? readFileSync(md, 'utf8') : ''
  const nota = anterior.includes(marcador) ? anterior.split(marcador)[1].trimStart() : anterior
  writeFileSync(join(saida, 'medicao.json'), JSON.stringify(r, null, 2) + '\n')
  writeFileSync(md, markdown(r) + (nota ? '\n' + nota : ''))
  console.log(`OK: ${r.resultados.length} pares / ${r.resultados.length * 2} visitas · ${versao} · ${saida}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error('FALHA medição:', error); process.exitCode = 1 })
}
