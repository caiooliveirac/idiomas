import { spawn, type ChildProcess } from 'node:child_process'
import { request } from 'node:http'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { WORLD_TYPES, resolveWorld, worldType } from './worldPath.mjs'

describe('caminho público /world/', () => {
  it('libera modelos, texturas e manifests, incluindo as peles .webp da biblioteca de peças (#138)', () => {
    expect(resolveWorld('/world/kit/man.glb')).toBe('kit/man.glb')
    expect(resolveWorld('/world/hd/manifest.json')).toBe('hd/manifest.json')
    expect(resolveWorld('/world/hd/people/parts/manifest.json')).toBe('hd/people/parts/manifest.json')
    expect(resolveWorld('/world/hd/people/parts/f/body.glb')).toBe('hd/people/parts/f/body.glb')
    expect(resolveWorld('/world/hd/people/parts/skins/skin-f-clara.webp')).toBe('hd/people/parts/skins/skin-f-clara.webp')
    expect(resolveWorld('/world/hd/people/parts/skins/skin-f-clara-n.webp')).toBe('hd/people/parts/skins/skin-f-clara-n.webp')
    expect(resolveWorld('/world/env/sky-env.hdr')).toBe('env/sky-env.hdr')
    expect(resolveWorld('/world/tex/Brick.JPG')).toBe('tex/Brick.JPG')
    expect(worldType('hd/people/parts/skins/skin-f-clara.webp')).toBe('image/webp')
    expect(worldType('kit/man.glb')).toBe('model/gltf-binary')
  })

  it('recusa travessia, arquivo oculto, tipo fora da tabela e caminho malformado', () => {
    expect(resolveWorld('/world/../package.json')).toBeNull()
    expect(resolveWorld('/world/%2e%2e/package.json')).toBeNull()
    expect(resolveWorld('/world/hd/../../.env')).toBeNull()
    expect(resolveWorld('/world/hd/.tmp/home/x.json')).toBeNull()
    expect(resolveWorld('/world/hd//x.glb')).toBeNull()
    expect(resolveWorld('/world/hd/x.glb%00.txt')).toBeNull()
    expect(resolveWorld('/world/hd/%00.glb')).toBeNull()
    expect(resolveWorld('/world/hd/%E0%A4%A.glb')).toBeNull()
    expect(resolveWorld('/world/hd/nota.txt')).toBeNull()
    expect(resolveWorld('/world/hd/script.js')).toBeNull()
    expect(resolveWorld('/world/hd/pagina.html')).toBeNull()
    expect(resolveWorld('/world/hd/sem-extensao')).toBeNull()
    expect(resolveWorld('/world/')).toBeNull()
    expect(resolveWorld('/lang/de.json')).toBeNull()
  })

  it('todo arquivo do repositório em public/world tem tipo liberado', () => {
    const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
    const root = new URL('../public/world', import.meta.url).pathname
    // `public/world/hd` é o pacote HD local (fora do git, pode ser link para IDIOMAS_WORLD_DIR): não entra
    const files = readdirSync(root, { withFileTypes: true }).filter(e => e.name !== 'hd').flatMap(e => (e.isDirectory() ? walk(join(root, e.name)) : [join(root, e.name)]))
    expect(files.length).toBeGreaterThan(10)
    for (const f of files) expect(resolveWorld('/world/' + f.slice(root.length + 1)), f).not.toBeNull()
  })

  it('todo arquivo da biblioteca de peças (catálogo da #138) tem tipo liberado', () => {
    // o gerador (scripts/world/hd_parts.mjs) também recusa gravar no manifest um arquivo que o servidor não entregaria
    const cat = JSON.parse(readFileSync(new URL('../src/lib/world/people-parts.json', import.meta.url), 'utf8')) as { parts: { id: string; sex: string[] }[]; skins: { id: string }[] }
    const files = ['manifest.json', 'f/body.glb', 'm/body.glb',
      ...cat.parts.flatMap(p => p.sex.map(sex => `${sex}/${p.id}.glb`)),
      ...cat.skins.flatMap(k => [`skins/${k.id}.webp`, `skins/${k.id}-n.webp`])]
    expect(files.length).toBeGreaterThan(30)
    for (const f of files) {
      expect(resolveWorld('/world/hd/people/parts/' + f), f).toBe('hd/people/parts/' + f)
      expect(Object.values(WORLD_TYPES), f).toContain(worldType(f))
    }
  })
})

describe('server/static.mjs entrega /world/ de IDIOMAS_WORLD_DIR', () => {
  const dir = mkdtempSync(join(tmpdir(), 'idiomas-world-'))
  const port = 20000 + Math.floor(Math.random() * 20000)
  const origin = `http://127.0.0.1:${port}`
  let child: ChildProcess | null = null

  beforeAll(async () => {
    mkdirSync(join(dir, 'hd/people/parts/skins'), { recursive: true })
    mkdirSync(join(dir, 'hd/people/parts/f'), { recursive: true })
    mkdirSync(join(dir, 'hd/.tmp'), { recursive: true })
    writeFileSync(join(dir, 'hd/people/parts/skins/skin-f-clara.webp'), Buffer.from('RIFF\x04\0\0\0WEBP', 'latin1'))
    writeFileSync(join(dir, 'hd/people/parts/f/body.glb'), Buffer.from('glTF'))
    writeFileSync(join(dir, 'hd/people/parts/manifest.json'), '{"version":1}')
    writeFileSync(join(dir, 'hd/people/parts/nota.txt'), 'x')
    writeFileSync(join(dir, 'hd/.tmp/segredo.json'), '{}')
    child = spawn(process.execPath, [new URL('./static.mjs', import.meta.url).pathname], {
      env: { ...process.env, PORT: String(port), IDIOMAS_WORLD_DIR: dir, DATABASE_URL: '', PGDATABASE: '', IDIOMAS_TOKEN: '' },
      stdio: 'ignore',
    })
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(origin + '/health')).ok) return } catch { /* ainda subindo */ }
      await new Promise(ok => setTimeout(ok, 100))
    }
    throw new Error('servidor não subiu')
  }, 20000)

  afterAll(() => {
    child?.kill()
    rmSync(dir, { recursive: true, force: true })
  })

  it('pele .webp sai com 200 e image/webp', async () => {
    const r = await fetch(origin + '/world/hd/people/parts/skins/skin-f-clara.webp')
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toBe('image/webp')
    expect(r.headers.get('x-content-type-options')).toBe('nosniff')
    expect(Buffer.from(await r.arrayBuffer()).subarray(8, 12).toString('latin1')).toBe('WEBP')
    const head = await fetch(origin + '/world/hd/people/parts/skins/skin-f-clara.webp', { method: 'HEAD' })
    expect(head.status).toBe(200)
  })

  it('GLB e manifest da biblioteca saem; o kit do repositório continua atrás', async () => {
    const glb = await fetch(origin + '/world/hd/people/parts/f/body.glb')
    expect(glb.status).toBe(200)
    expect(glb.headers.get('content-type')).toBe('model/gltf-binary')
    expect((await fetch(origin + '/world/hd/people/parts/manifest.json')).headers.get('content-type')).toMatch(/^application\/json/)
    const kit = readdirSync(new URL('../public/world/kit', import.meta.url).pathname).find(f => extname(f) === '.glb')!
    expect((await fetch(`${origin}/world/kit/${kit}`, { method: 'HEAD' })).status).toBe(200)
  })

  it('tipo fora da tabela, pasta oculta e travessia dão 404', async () => {
    expect((await fetch(origin + '/world/hd/people/parts/nota.txt')).status).toBe(404)
    expect((await fetch(origin + '/world/hd/.tmp/segredo.json')).status).toBe(404)
    // `..` (cru ou %2e%2e) é resolvido pelo URL antes da rota: sai de /world/ e cai na página (ou 404 sem dist/),
    // nunca num arquivo fora das raízes
    for (const path of ['/world/%2e%2e/package.json', '/world/../package.json', '/world/hd/%2e%2e/%2e%2e/.env']) {
      const r = await new Promise<{ status: number; type: string; body: string }>((ok, fail) => {
        request({ host: '127.0.0.1', port, path }, res => {
          let body = ''
          res.setEncoding('utf8').on('data', d => { body += d }).on('end', () => ok({ status: res.statusCode || 0, type: String(res.headers['content-type']), body }))
        }).on('error', fail).end()
      })
      expect(r.status === 404 || r.type.startsWith('text/html'), path).toBe(true)
      expect(r.body, path).not.toContain('"devDependencies"')
    }
    expect((await fetch(origin + '/world/hd/people/parts/skins/outra.webp')).status).toBe(404)
  })
})
