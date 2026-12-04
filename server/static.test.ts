import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { resolveAudio } from './audioPath.mjs'

describe('áudio publicado', () => {
  it('entrega a página, o manifesto e o mp3', () => {
    expect(resolveAudio('/audio/de')).toBe('de/index.html')
    expect(resolveAudio('/audio/de/')).toBe('de/index.html')
    expect(resolveAudio('/audio/de/index.html')).toBe('de/index.html')
    expect(resolveAudio('/audio/de/manifest.json')).toBe('de/manifest.json')
    expect(resolveAudio('/audio/de/eleven/01-wohnung.mp3')).toBe('de/eleven/01-wohnung.mp3')
    expect(resolveAudio('/audio/de/human.json')).toBe('de/human.json')
    expect(resolveAudio('/audio/de/human/892.mp3')).toBe('de/human/892.mp3')
  })

  it('recusa travessia, outro sufixo e idioma fora do padrão', () => {
    expect(resolveAudio('/audio/de/../package.json')).toBeNull()
    expect(resolveAudio('/audio/de/%2e%2e/package.json')).toBeNull()
    expect(resolveAudio('/audio/de/eleven/../manifest.json')).toBeNull()
    expect(resolveAudio('/audio/de/eleven/nota.txt')).toBeNull()
    expect(resolveAudio('/audio/de/eleven/.env')).toBeNull()
    expect(resolveAudio('/audio/DE/x.mp3')).toBeNull()
    expect(resolveAudio('/audio/de/%00.mp3')).toBeNull()
    expect(resolveAudio('/lang/de.json')).toBeNull()
  })
})

describe('HTTP do site PWA', () => {
  let fixture: string
  let server: ChildProcess
  let origin: string
  const media = `corpus/de/teste/aa/${'a'.repeat(64)}.ogg`

  beforeAll(async () => {
    fixture = await mkdtemp(join(tmpdir(), 'idiomas-static-'))
    const save = async (path: string, content: string) => {
      const target = join(fixture, path)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, content)
    }
    await Promise.all([
      cp(new URL('./', import.meta.url), join(fixture, 'server'), { recursive: true }),
      cp(new URL('../src/sw/range.mjs', import.meta.url), join(fixture, 'src/sw/range.mjs')),
      save('dist/index.html', '<!doctype html><title>shell</title>'),
      save('dist/manifest.webmanifest', '{}'),
      save('dist/icone-32.png', 'png'),
      save('dist/splash/teste.png', 'png'),
      save('dist/atalhos/mundo-96.png', 'png'),
      save('audio/de/teste.mp3', 'abcdefgh'),
      save(`media/${media}`, 'abcdefgh'),
    ])
    server = spawn(process.execPath, ['server/static.mjs'], {
      cwd: fixture,
      env: { PORT: '0', IDIOMAS_MEDIA_DIR: join(fixture, 'media') },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    const [data] = await once(server.stdout!, 'data')
    origin = data.toString().trim().split(' ').at(-1)
  })

  afterAll(async () => {
    if (server && server.exitCode === null && server.signalCode === null) {
      const closed = once(server, 'exit')
      server.kill()
      await closed
    }
    if (fixture) await rm(fixture, { recursive: true, force: true })
  })

  it('serve manifest e ícones com MIME e cache adequados e mantém o shell no-store', async () => {
    const manifest = await fetch(origin + '/manifest.webmanifest')
    expect(manifest.status).toBe(200)
    expect(manifest.headers.get('content-type')).toBe('application/manifest+json')
    expect(manifest.headers.get('cache-control')).toBe('no-cache')
    for (const path of ['/icone-32.png', '/splash/teste.png', '/atalhos/mundo-96.png']) {
      const icon = await fetch(origin + path, { method: 'HEAD' })
      expect(icon.status).toBe(200)
      expect(icon.headers.get('content-type')).toBe('image/png')
      expect(icon.headers.get('cache-control')).toBe('public, max-age=86400')
    }
    expect((await fetch(origin + '/', { method: 'HEAD' })).headers.get('cache-control')).toBe('no-store')
  })

  it('responde 404 sem worker e serve o build do worker com escopo raiz', async () => {
    expect((await fetch(origin + '/sw.js')).status).toBe(404)
    const source = 'self.addEventListener("fetch", () => {})'
    await writeFile(join(fixture, 'dist/sw.js'), source)
    const worker = await fetch(origin + '/sw.js')
    expect(worker.status).toBe(200)
    expect(worker.headers.get('content-type')).toBe('text/javascript; charset=utf-8')
    expect(worker.headers.get('cache-control')).toBe('no-cache')
    expect(worker.headers.get('service-worker-allowed')).toBe('/')
    expect(await worker.text()).toBe(source)
  })

  it.each(['/audio/de/teste.mp3', '/media/' + media])('serve Range em %s', async path => {
    const first = await fetch(origin + path, { headers: { Range: 'bytes=0-1' } })
    expect(first.status).toBe(206)
    expect(first.headers.get('accept-ranges')).toBe('bytes')
    expect(first.headers.get('content-range')).toBe('bytes 0-1/8')
    expect(first.headers.get('content-length')).toBe('2')
    expect(await first.text()).toBe('ab')
    const suffix = await fetch(origin + path, { headers: { Range: 'bytes=-2' } })
    expect(await suffix.text()).toBe('gh')
    const invalid = await fetch(origin + path, { headers: { Range: 'bytes=8-' } })
    expect(invalid.status).toBe(416)
    expect(invalid.headers.get('content-range')).toBe('bytes */8')
    const head = await fetch(origin + path, { method: 'HEAD', headers: { Range: 'bytes=0-1' } })
    expect(head.status).toBe(200)
    expect(head.headers.get('content-length')).toBe('8')
    expect(await head.text()).toBe('')
  })

  it('responde 503 em /api/sync quando não há IDIOMAS_TOKEN configurado', async () => {
    const sync = await fetch(origin + '/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer qualquer-token-para-teste' },
      body: JSON.stringify({ device: 'teste', since: 0, push: [], maxBytes: 100000 }),
    })
    expect(sync.status).toBe(503)
    expect(await sync.json()).toEqual({ error: 'sincronização desligada no servidor' })
  })
})
