import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { main } from './meshy_npc.mjs'

const cli = fileURLToPath(new URL('./meshy_npc.mjs', import.meta.url))
const npc = { id: 'baker', title: 'Título antigo', prompt: 'pose A', actions: { Idle: ['Idle'], Wave: ['Wave'] } }
const legacy = { spec: 'hash-antigo', model: 'old-model', rig: 'old-rig', anim: 'old-anim', clips: { Idle: 2, Wave: 6 } }
let folder, stateFile, raw, fetchMock

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'meshy-test-'))
  stateFile = join(folder, 'hd/.tmp/meshy/baker.json')
  raw = join(dirname(stateFile), 'baker')
  fetchMock = vi.fn(() => { throw new Error('rede desabilitada no teste') })
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('MESHY_API_KEY', 'chave-ficticia')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  rmSync(folder, { recursive: true, force: true })
})

const run = (flags, catalog = npc) => main([folder, npc.id, ...flags], [catalog])
const perform = (name, ceiling, catalog) => run(['--operation', name, '--max-credits', String(ceiling)], catalog)
const state = () => JSON.parse(readFileSync(stateFile, 'utf8'))
const posts = () => fetchMock.mock.calls.filter(([, request]) => request.method === 'POST')

function legacyState(value = legacy) {
  mkdirSync(raw, { recursive: true })
  writeFileSync(stateFile, JSON.stringify(value))
}

function glb(mark) {
  const header = Buffer.alloc(20)
  header.write('glTF')
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(header.length, 8)
  header.writeUInt32LE(mark, 16)
  return header
}

it('simula por padrão e barra operação paga sem ID, com teto ausente, inválido ou insuficiente', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  try {
    await run([])
    expect(log).toHaveBeenCalledWith(expect.stringContaining('total previsto=41 créditos'))
    await run(['--dry', '--operation', 'model', '--max-credits', '30'])
    await expect(run(['--operation', 'model'])).rejects.toThrow('--max-credits')
    await expect(perform('model', 'NaN')).rejects.toThrow('--max-credits')
    await expect(perform('model', 29)).rejects.toThrow('excedem o teto de 29')
    await expect(perform('model', 0)).rejects.toThrow('excedem o teto de 0')
    await expect(main([folder, '--operation', 'model', '--max-credits', '30'], [npc])).rejects.toThrow('exatamente um ID')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(existsSync(stateFile)).toBe(false)
  } finally {
    log.mockRestore()
  }
})

function spawnMockCli() {
  const mock = `
    import { appendFileSync, existsSync } from 'node:fs';
    import { setTimeout } from 'node:timers/promises';
    import { join } from 'node:path';
    globalThis.fetch = async (url, options) => {
      if (options.method !== 'POST' || !url.endsWith('/text-to-3d')) throw new Error('rede desabilitada no teste');
      const folder = process.env.MESHY_TEST_FOLDER;
      appendFileSync(join(folder, 'posts.log'), options.method + '\\n');
      for (let i = 0; i < 150 && !existsSync(join(folder, 'release')); i++) await setTimeout(20);
      return Response.json({ result: 'concurrent-model' });
    };
  `
  const preload = `data:text/javascript;base64,${Buffer.from(mock).toString('base64')}`
  const child = spawn(process.execPath, ['--import', preload, cli, folder, 'baker', '--operation', 'model', '--max-credits', '30'], {
    env: { ...process.env, MESHY_TEST_FOLDER: folder }, stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout.on('data', data => { output += data })
  child.stderr.on('data', data => { output += data })
  const finished = new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('close', (code, signal) => resolve({ code, signal, output }))
  })
  return { child, finished }
}

it('serializa dois processos concorrentes e grava a reserva antes do único POST', async () => {
  const first = spawnMockCli()
  try {
    const log = join(folder, 'posts.log')
    await vi.waitFor(() => expect(existsSync(log)).toBe(true))
    expect(state()).toMatchObject({ pending: { operation: 'model', estimatedCredits: 30, ceiling: 30 }, tasks: [] })
    const second = await spawnMockCli().finished
    expect(second).toMatchObject({ code: 1, output: expect.stringContaining('reserva ocupada') })
    writeFileSync(join(folder, 'release'), '')
    expect(await first.finished).toMatchObject({ code: 0, output: expect.stringContaining('concurrent-model') })
    expect(readFileSync(log, 'utf8')).toBe('POST\n')
    expect(state()).toMatchObject({ pending: null, tasks: [{ taskId: 'concurrent-model', estimatedCredits: 30 }] })
  } finally {
    first.child.kill()
    await first.finished
  }
})

it('mantém a reserva após a morte do processo e exige reconciliação ao retomar', async () => {
  const { child, finished } = spawnMockCli()
  try {
    await vi.waitFor(() => expect(existsSync(join(folder, 'posts.log'))).toBe(true))
  } finally {
    child.kill('SIGKILL')
    await finished
  }
  expect(await finished).toMatchObject({ signal: 'SIGKILL' })
  expect(state().pending).toMatchObject({ operation: 'model', estimatedCredits: 30 })
  await expect(perform('model', 30)).rejects.toThrow('reserva ocupada')
  rmSync(`${stateFile}.lock`, { recursive: true })
  await expect(perform('model', 30)).rejects.toThrow('reserva pendente')
  expect(fetchMock).not.toHaveBeenCalled()
})

it('reutiliza o modelo e o rig legados após mudanças de título, máscara e textura de saída', async () => {
  legacyState()
  const changed = { ...npc, title: 'Título novo', mask: 'máscara.png', texture_px: 512 }
  await perform('model', 0, changed)
  await perform('rig', 0, changed)
  await perform('animations', 0, changed)
  expect(fetchMock).not.toHaveBeenCalled()
  const migrated = state()
  expect(migrated.legacy).toEqual(legacy)
  expect(migrated.tasks.map(task => task.taskId)).toEqual(['old-model', 'old-rig', 'old-anim'])
  await perform('model', 0, npc)
  expect(state().tasks).toEqual(migrated.tasks)
})

it('identifica o modelo registrado no manifesto antigo quando o estado local está ausente', async () => {
  mkdirSync(join(folder, 'hd'), { recursive: true })
  writeFileSync(join(folder, 'hd/manifest.json'), JSON.stringify([{ id: npc.id, kind: 'person-ai', source: 'meshy task manifest-model' }]))
  await perform('model', 0)
  expect(state().tasks).toMatchObject([{ taskId: 'manifest-model', legacy: true }])
  expect(fetchMock).not.toHaveBeenCalled()
})

it('preserva os clipes e bytes anteriores quando acrescenta uma ação ao rig existente', async () => {
  legacyState()
  const previous = ['model', 'rigged', 'Walk', 'Run', 'clips'].map((name, index) => [join(raw, `${name}.glb`), glb(index)])
  for (const [file, bytes] of previous) writeFileSync(file, bytes)
  const animation = glb(50)
  const asset = 'https://example.invalid/roll.glb'
  fetchMock.mockImplementation(async (url, options) => {
    if (url.endsWith('/animations/library')) return Response.json([{ name: 'Roll', action_id: 8 }])
    if (url.endsWith('/animations') && options.method === 'POST') {
      expect(state().pending).toMatchObject({ estimatedCredits: 3, input: { action_ids: [8] } })
      return Response.json({ result: 'new-anim' })
    }
    if (url.endsWith('/tasks/new-anim')) return Response.json({ status: 'SUCCEEDED', output: { animation_glb_url: asset } })
    if (url === asset) return new Response(animation)
    throw new Error(`chamada inesperada no mock: ${url}`)
  })
  const changed = { ...npc, actions: { ...npc.actions, Roll: ['Roll'] } }
  await perform('animations', 3, changed)
  expect(posts().map(([, request]) => JSON.parse(request.body))).toEqual([{ rig_task_id: 'old-rig', action_ids: [8] }])
  expect(state().tasks.filter(task => task.operation === 'animations')).toMatchObject([
    { taskId: 'old-anim', input: { action_ids: [2, 6] } }, { taskId: 'new-anim', input: { action_ids: [8] } },
  ])
  await run(['--operation', 'recover'], changed)
  for (const [file, bytes] of previous) expect(readFileSync(file)).toEqual(bytes)
  const [download] = readdirSync(join(raw, 'tasks'))
  expect(readFileSync(join(raw, 'tasks', download, 'clips.glb'))).toEqual(animation)
  fetchMock.mockClear()
  await perform('animations', 0, changed)
  await run(['--operation', 'recover'], changed)
  expect(fetchMock).not.toHaveBeenCalled()
})

it.each([400, 401, 402, 403, 404, 422, 429])('libera a reserva após recusa HTTP %i e aceita nova invocação explícita', async status => {
  fetchMock.mockResolvedValueOnce(Response.json({ message: 'requisição recusada' }, { status }))
    .mockResolvedValueOnce(Response.json({ id: 'new-model' }, { status: 202 }))

  await expect(perform('model', 30)).rejects.toThrow(`HTTP ${status}`)
  expect(state()).toMatchObject({ pending: null, tasks: [] })
  expect(posts()).toHaveLength(1)
  await expect(run(['--operation', 'model'])).rejects.toThrow('--max-credits')
  expect(posts()).toHaveLength(1)

  await perform('model', 30)
  expect(posts()).toHaveLength(2)
  expect(state()).toMatchObject({ pending: null, tasks: [{ taskId: 'new-model' }] })
})

it.each([
  ['tempo de resposta esgotado', 408, null],
  ['falha no gateway', 502, null],
  ['sucesso sem ID', 202, '{"status":"PENDING"}'],
  ['JSON incompleto', 202, '{'],
])('mantém a reserva após resposta inconclusiva (%s, HTTP %i)', async (_scenario, status, body) => {
  fetchMock.mockResolvedValueOnce(new Response(body, { status }))

  await expect(perform('model', 30)).rejects.toThrow('envio de model incerto')
  expect(state()).toMatchObject({ pending: { operation: 'model' }, tasks: [] })
  await expect(perform('model', 30)).rejects.toThrow('reserva pendente')
  expect(posts()).toHaveLength(1)
})

it('trata uma resposta perdida como incerta mesmo após editar a receita e recupera pelo ID reconciliado', async () => {
  fetchMock.mockRejectedValueOnce(new Error('conexão caiu após envio'))
  await expect(perform('model', 30)).rejects.toThrow('envio de model incerto')
  const pending = state().pending
  expect(pending).toMatchObject({ operation: 'model', estimatedCredits: 30, ceiling: 30 })
  await expect(perform('model', 30, { ...npc, prompt: 'outra pose' })).rejects.toThrow('reserva pendente')
  expect(posts()).toHaveLength(1)
  expect(state().pending).toEqual(pending)
  await run(['--operation', 'reconcile', '--task-id', 'confirmed-model'])
  await perform('model', 0)
  fetchMock.mockResolvedValueOnce(Response.json({ status: 'SUCCEEDED', output: { model_urls: { glb: 'https://example.invalid/model.glb' } } }))
    .mockResolvedValueOnce(new Response(glb(100)))
  await run(['--operation', 'recover'])
  expect(fetchMock.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
    '/openapi/v2/text-to-3d', '/openapi/v2/tasks/confirmed-model', '/model.glb',
  ])
  expect(state()).toMatchObject({ pending: null, tasks: [{ taskId: 'confirmed-model' }] })
})

it('bloqueia novo POST quando encontra bytes antigos e o ID foi perdido', async () => {
  mkdirSync(raw, { recursive: true })
  writeFileSync(join(raw, 'merged.glb'), glb(1))
  await expect(perform('model', 30)).rejects.toThrow('cache legado sem ID de modelo')
  expect(fetchMock).not.toHaveBeenCalled()
  expect(readFileSync(join(raw, 'merged.glb'))).toEqual(glb(1))
})
