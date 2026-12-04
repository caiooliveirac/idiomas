// W21 (I-174): gera NPCs do Meshy em etapas explícitas. O comando padrão só estima créditos.
// Estado e fontes ficam em <dir>/hd/.tmp/meshy/. O baker offline usa <id>/merged.glb.
// CLI e reconciliação: docs/evidencias/issue-154/README.md.
import {
  closeSync, existsSync, fstatSync, fsyncSync, mkdirSync, mkdtempSync, openSync, readFileSync,
  readSync, renameSync, rmdirSync, rmSync, writeFileSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { blenderEnv } from './hd_people.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const API = 'https://api.meshy.ai/openapi/v2'
const NPCS = JSON.parse(readFileSync(new URL('../../src/lib/world/meshy-npcs.json', import.meta.url), 'utf8'))
// Estimativa do pipeline existente, em créditos. Conferir a tarifa vigente antes de autorizar.
const PRICES = { model: 30, rig: 5, animations: 3 }
const ENDPOINTS = { model: '/text-to-3d', rig: '/rigging', animations: '/animations' }
// Recusas documentadas de criação de tarefa pela API v2.
const REJECTED_SUBMISSIONS = new Set([400, 401, 402, 403, 404, 422, 429])
const OPERATIONS = new Set(['model', 'rig', 'animations', 'recover', 'export', 'reconcile'])
const digest = data => createHash('sha256').update(data).digest('hex')
const key = value => digest(JSON.stringify(value))
const idIsValid = id => typeof id === 'string' && /^[\w-]+$/.test(id)

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return undefined
  }
}

function syncDirectory(path) {
  const fd = openSync(path, 'r')
  try {
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

function ensureDirectory(path) {
  const first = mkdirSync(path, { recursive: true })
  if (first) {
    const parent = dirname(first)
    for (let dir = path; dir !== parent; dir = dirname(dir)) syncDirectory(dir)
    syncDirectory(parent)
  }
}

function atomicWrite(path, data) {
  const parent = dirname(path)
  ensureDirectory(parent)
  const temporary = `${path}.${randomUUID()}.part`
  try {
    const file = openSync(temporary, 'wx')
    try {
      writeFileSync(file, data)
      fsyncSync(file)
    } finally {
      closeSync(file)
    }
    renameSync(temporary, path)
    syncDirectory(parent)
  } finally {
    rmSync(temporary, { force: true })
  }
}

async function withLock(path, run) {
  ensureDirectory(dirname(path))
  try {
    mkdirSync(path)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    throw new Error(`reserva ocupada: ${path}`)
  }
  try {
    return await run()
  } finally {
    rmdirSync(path)
  }
}

class MeshyHttpError extends Error {
  constructor(method, path, status) {
    super(`${method} ${path} → HTTP ${status}`)
    this.status = status
  }
}

function apiClient() {
  let token = process.env.MESHY_API_KEY?.trim()
  for (const file of [join(homedir(), '.config/meshy/api_key'), join(homedir(), '.meshy_key')]) {
    if (!token && existsSync(file)) token = readFileSync(file, 'utf8').trim()
  }
  if (!token) throw new Error('sem chave do Meshy: defina MESHY_API_KEY ou use a configuração local existente')
  return async (method, path, body) => {
    const response = await fetch(API + path, {
      method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error', signal: AbortSignal.timeout(30_000),
    })
    if (!response.ok) throw new MeshyHttpError(method, path, response.status)
    return response.json()
  }
}

async function waitForTask(call, { taskId }, label) {
  for (let attempt = 0; attempt < 90; attempt++) {
    const task = await call('GET', `/tasks/${taskId}`)
    if (task.status === 'SUCCEEDED') return task.output || task.result || task
    if (task.status === 'FAILED' || task.status === 'CANCELED') throw new Error(`${label} ${taskId}: ${task.status}`)
    if (attempt % 6 === 0) console.log(`${label} ${taskId}: ${task.status} ${task.progress ?? ''}%`)
    await new Promise(resolve => setTimeout(resolve, 10_000))
  }
  throw new Error(`${label} ${taskId}: ainda sem resultado, retome pelo mesmo ID`)
}

function modelInput(npc) {
  return {
    prompt: npc.prompt, ai_model: 'latest', should_texture: true, texture_model: 'meshy-7', enable_pbr: true,
    texture_prompt: npc.texture_prompt, texture_resolution: '2k', pose_mode: 'a-pose', should_remesh: true,
    target_polycount: npc.polycount || 20000, target_formats: ['glb'],
  }
}

function rigInput(npc, modelId) {
  return { input_task_id: modelId, height_meters: npc.height || 1.7, skeleton_template: 'mixamo' }
}

const actionKey = (name, aliases) => key([name, aliases])
const taskFor = (state, operation, input) => state.tasks.find(t => t.operation === operation && t.key === key(input))
const batchesFor = (state, rigId) => state.tasks.filter(t => t.operation === 'animations' && t.input.rig_task_id === rigId)

function loadState(file, manifest, npc) {
  const old = readJson(file)
  if (old?.version === 1) {
    if (!Array.isArray(old.tasks) || !old.actions || !Object.hasOwn(old, 'pending')
      || old.tasks.some(t => !idIsValid(t.taskId) || !Object.hasOwn(PRICES, t.operation) || t.key !== key(t.input))) {
      throw new Error(`estado inválido: ${file}`)
    }
    return old
  }
  if (old !== undefined && (!old || typeof old !== 'object' || Array.isArray(old) || Object.hasOwn(old, 'version'))) {
    throw new Error(`versão do estado desconhecida: ${file}`)
  }
  for (const id of [old?.model, old?.rig, old?.anim]) {
    if (id != null && !idIsValid(id)) throw new Error(`ID legado inválido: ${file}`)
  }
  const state = { version: 1, tasks: [], actions: {}, pending: null }
  const remember = (operation, input, taskId) => state.tasks.push({ operation, key: key(input), input, taskId, legacy: true })

  // O formato anterior só guardava o hash do catálogo inteiro. Liga os IDs às receitas atuais na primeira migração.
  const items = Array.isArray(manifest) ? manifest : manifest?.items || []
  const source = items.find(row => row.id === npc.id && row.kind === 'person-ai')?.source
  const modelId = old?.model || (typeof source === 'string' && /^meshy task ([\w-]+)$/.exec(source)?.[1])
  if (old) state.legacy = old
  if (modelId) remember('model', modelInput(npc), modelId)
  if (modelId && old?.rig) remember('rig', rigInput(npc, modelId), old.rig)
  if (old?.rig && old.anim) {
    remember('animations', { rig_task_id: old.rig, action_ids: Object.values(old.clips || {}) }, old.anim)
    for (const [name, aliases] of Object.entries(npc.actions || {})) {
      if (Object.hasOwn(old.clips || {}, name)) state.actions[actionKey(name, aliases)] = old.clips[name]
    }
  }
  return state
}

function currentRig(state, npc) {
  const model = taskFor(state, 'model', modelInput(npc))
  return model && taskFor(state, 'rig', rigInput(npc, model.taskId))
}

function plannedCost(state, npc) {
  const model = taskFor(state, 'model', modelInput(npc))
  const rig = currentRig(state, npc)
  const cached = new Set(batchesFor(state, rig?.taskId).flatMap(t => t.input.action_ids))
  const wanted = Object.entries(npc.actions || {}).map(([name, aliases]) => state.actions[actionKey(name, aliases)] ?? Symbol(name))
  const missing = new Set(wanted.filter(action => !cached.has(action)))
  return { model: model ? 0 : PRICES.model, rig: rig ? 0 : PRICES.rig, animations: missing.size * PRICES.animations }
}

function complete(state, save, taskId) {
  if (!state.pending || !idIsValid(taskId)) throw new Error('reconciliação requer uma reserva e um ID remoto confirmado')
  if (state.tasks.some(task => task.taskId === taskId)) throw new Error('esse ID remoto já está registrado')
  state.tasks.push({ ...state.pending, taskId, recordedAt: new Date().toISOString() })
  state.pending = null
  save()
}

async function submit(state, save, getClient, operation, input, ceiling, prerequisite, raw) {
  const credits = PRICES[operation] * (operation === 'animations' ? input.action_ids.length : 1)
  if (credits > ceiling) throw new Error(`${operation}: ${credits} créditos previstos excedem o teto de ${ceiling}`)
  const call = getClient()
  if (prerequisite) {
    const source = prerequisite.operation === 'model' ? 'model' : 'rigged'
    if (!cachedGlb(raw, prerequisite, source)) {
      const remote = await call('GET', `/tasks/${prerequisite.taskId}`)
      if (remote.status !== 'SUCCEEDED') throw new Error(`${prerequisite.taskId}: ${remote.status}, confira o resultado antes de ${operation}`)
    }
  }
  state.pending = { operation, key: key(input), input, estimatedCredits: credits, ceiling, reservedAt: new Date().toISOString() }
  save()
  try {
    const response = await call('POST', ENDPOINTS[operation], input)
    const taskId = idIsValid(response?.result) ? response.result : response?.id
    complete(state, save, taskId)
    console.log(`${operation}: ${taskId} (${credits} créditos previstos)`)
  } catch (error) {
    if (error instanceof MeshyHttpError && REJECTED_SUBMISSIONS.has(error.status)) {
      state.pending = null
      save()
      throw new Error(`envio de ${operation} recusado: ${error.message}`, { cause: error })
    }
    throw new Error(`envio de ${operation} incerto, confira o histórico e reconcilie a reserva antes de continuar`, { cause: error })
  }
}

async function resolveActions(state, npc, call) {
  let library
  const desired = new Set()
  for (const [name, aliases] of Object.entries(npc.actions || {})) {
    const aliasKey = actionKey(name, aliases)
    if (!Object.hasOwn(state.actions, aliasKey)) {
      if (!library) {
        const response = await call('GET', '/animations/library')
        library = (Array.isArray(response) ? response : response.result || response.items || response.data || [])
          .filter(action => (action.rig_type || 'biped') === 'biped')
      }
      const terms = aliases.map(alias => alias.toLowerCase())
      const match = library.find(a => terms.includes(String(a.name).toLowerCase()))
        || library.find(a => terms.some(term => String(a.name).toLowerCase().includes(term)))
      if (match?.action_id == null) throw new Error(`sem ação para ${name} (${aliases.join(', ')})`)
      state.actions[aliasKey] = match.action_id
    }
    desired.add(state.actions[aliasKey])
  }
  return [...desired]
}

function validGlb(header, size) {
  return size >= 20 && header.toString('ascii', 0, 4) === 'glTF' && header.readUInt32LE(4) === 2 && header.readUInt32LE(8) === size
}

function isGlb(file) {
  let fd
  try {
    fd = openSync(file, 'r')
    const header = Buffer.alloc(12)
    return readSync(fd, header) === header.length && validGlb(header, fstatSync(fd).size)
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
}

function cachedGlb(raw, task, name) {
  const legacy = join(raw, `${name}.glb`)
  if (task.legacy && isGlb(legacy)) return legacy
  const path = join(raw, 'tasks', key([task.operation, task.taskId]), `${name}.glb`)
  return isGlb(path) ? path : null
}

async function recover(raw, tasks, call) {
  const errors = []
  for (const task of tasks) {
    try {
      const names = task.operation === 'model' ? ['model'] : task.operation === 'rig' ? ['rigged', 'Walk', 'Run'] : ['clips']
      const missing = names.filter(name => !cachedGlb(raw, task, name))
      if (!missing.length) continue
      const result = await waitForTask(call, task, task.operation)
      const urls = {
        model: result.model_glb_url || result.model_urls?.glb || result.glb_url,
        rigged: result.rigged_character_glb_url,
        Walk: result.basic_animations?.walking_glb_url,
        Run: result.basic_animations?.running_glb_url,
        clips: result.animation_glb_url,
      }
      if (missing.includes(names[0]) && !urls[names[0]]) throw new Error(`${task.operation} ${task.taskId}: resultado sem GLB`)
      for (const name of missing) {
        if (!urls[name]) continue
        const response = await fetch(urls[name], { signal: AbortSignal.timeout(120_000) })
        if (!response.ok) throw new Error(`${name} de ${task.taskId}: HTTP ${response.status}`)
        const data = Buffer.from(await response.arrayBuffer())
        if (!validGlb(data, data.length)) throw new Error(`${name} de ${task.taskId}: GLB incompleto`)
        atomicWrite(join(raw, 'tasks', key([task.operation, task.taskId]), `${name}.glb`), data)
      }
    } catch (error) {
      errors.push(error.message)
    }
  }
  if (errors.length) throw new Error(errors.join('\n'))
}

async function exportNpc(dir, raw, manifestFile, npc, state, rig, batches) {
  if (!rig) throw new Error('rig ausente no estado')
  const files = {
    rigged: cachedGlb(raw, rig, 'rigged'), Walk: cachedGlb(raw, rig, 'Walk'), Run: cachedGlb(raw, rig, 'Run'),
  }
  if (!files.rigged) throw new Error('rigged.glb ausente, rode recover para o ID registrado')
  const sources = new Map()
  for (const [name, aliases] of Object.entries(npc.actions || {})) {
    const actionId = state.actions[actionKey(name, aliases)]
    const batch = batches.find(task => task.input.action_ids.includes(actionId))
    if (!batch) throw new Error(`clipe ${name} ausente no estado`)
    if (!sources.has(batch)) {
      const file = cachedGlb(raw, batch, 'clips')
      if (!file) throw new Error(`GLB de ${batch.taskId} ausente, rode recover para o ID registrado`)
      sources.set(batch, { file, clips: {} })
    }
    sources.get(batch).clips[name] = batch.input.action_ids.indexOf(actionId)
  }

  const work = mkdtempSync(join(raw, 'export-'))
  try {
    const merged = join(work, 'merged.glb')
    const small = join(work, 'small.glb')
    const packed = join(work, 'packed.glb')
    const packagedBlender = join(dir, 'hd/.tmp/blender/blender-4.2.9-linux-x64/blender')
    const blender = process.env.BLENDER || process.env.HD_PEOPLE_BLENDER || (existsSync(packagedBlender) ? packagedBlender : 'blender')
    const sourcesJson = JSON.stringify({ ...files, batches: [...sources.values()] })
    execFileSync(blender, ['-b', '--python-exit-code', '1', '--python', join(HERE, 'meshy_merge.py'), '--', raw, merged, '', sourcesJson],
      { env: blenderEnv(join(dir, 'hd/.tmp/home')), stdio: 'inherit' })
    const px = String(npc.texture_px || 1024)
    execFileSync('npx', ['-y', '@gltf-transform/cli@4.1.1', 'resize', merged, small, '--width', px, '--height', px], { stdio: 'inherit' })
    execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', small, '-o', packed, '-cc'], { stdio: 'inherit' })
    const buffer = readFileSync(packed)
    const file = `hd/people/${npc.id}.glb`
    const item = {
      id: npc.id, kind: 'person-ai', file, title: npc.title, author: 'Gerado no Meshy (plano Pro do dono do app)',
      license: 'Meshy Pro: saída privada, de propriedade do assinante', source: `meshy task ${rig.input.input_task_id}`,
      bytes: buffer.length, sha256: digest(buffer), spec: createHash('sha1').update(JSON.stringify(npc)).digest('hex').slice(0, 12),
    }
    await withLock(`${manifestFile}.lock`, () => {
      const current = readJson(manifestFile) || { items: [] }
      const previous = Array.isArray(current) ? current : (current.items || [])
      const items = [...previous.filter(row => !(row.kind === 'person-ai' && row.id === npc.id)), item]
      atomicWrite(join(raw, 'merged.glb'), readFileSync(merged))
      atomicWrite(join(dir, file), buffer)
      atomicWrite(manifestFile, JSON.stringify({ ...(Array.isArray(current) ? {} : current), items }, null, 1))
    })
    console.log(`${npc.id}: ${buffer.length} bytes, manifest ${manifestFile}`)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

async function execute(dir, npc, stateFile, manifestFile, operation, ceiling, reconcileId) {
  const raw = join(dirname(stateFile), npc.id)
  const state = loadState(stateFile, readJson(manifestFile), npc)
  const save = () => atomicWrite(stateFile, `${JSON.stringify(state, null, 2)}\n`)
  if (operation === 'reconcile') {
    complete(state, save, reconcileId)
    return
  }
  if (state.pending) throw new Error(`${npc.id}: reserva pendente de ${state.pending.operation}, confira o histórico e rode reconcile`)
  const model = taskFor(state, 'model', modelInput(npc))
  const rig = currentRig(state, npc)
  const batches = rig ? batchesFor(state, rig.taskId) : []
  let client
  const getClient = () => (client ||= apiClient())
  const call = (...args) => getClient()(...args)
  if (operation === 'export') {
    save()
    return exportNpc(dir, raw, manifestFile, npc, state, rig, batches)
  }
  if (operation === 'recover') {
    const tasks = [model, rig, ...batches].filter(Boolean)
    if (!tasks.length) throw new Error('nenhum ID remoto no estado')
    save()
    return recover(raw, tasks, call)
  }

  const hasExport = existsSync(join(raw, 'merged.glb')) || existsSync(join(dir, 'hd/people', `${npc.id}.glb`))
  const reused = operation === 'model' ? model : operation === 'rig' ? rig : null
  if (reused) {
    save()
    console.log(`${operation}: reutiliza ${reused.taskId}`)
    return
  }
  if (operation === 'model') {
    if (!state.tasks.length && (hasExport || state.legacy?.rig || state.legacy?.anim
      || ['model', 'rigged', 'clips'].some(name => existsSync(join(raw, `${name}.glb`))))) {
      throw new Error('há cache legado sem ID de modelo correspondente, recupere o estado antes de enviar')
    }
  } else if (!model) {
    throw new Error('modelo ausente no estado para esta receita')
  }
  if (operation === 'rig') {
    if (model.legacy && !state.legacy?.rig && (hasExport || existsSync(join(raw, 'rigged.glb')) || state.legacy?.anim)) {
      throw new Error('há cache legado sem ID de rig correspondente, recupere o estado antes de enviar')
    }
  }
  if (operation === 'animations' && !rig) throw new Error('rig ausente no estado para este modelo e altura')
  if (operation === 'animations' && rig.legacy && (batches.some(t => !t.input.action_ids.length)
    || (!batches.length && (hasExport || existsSync(join(raw, 'clips.glb')))))) {
    throw new Error('há clipes legados sem mapeamento de ações, recupere o estado antes de enviar')
  }

  let input = operation === 'model' ? modelInput(npc) : rigInput(npc, model.taskId)
  if (operation === 'animations') {
    if (!Object.keys(npc.actions || {}).length) return
    if (ceiling < PRICES.animations && plannedCost(state, npc).animations > 0) {
      throw new Error(`animations: clipes sem cache e teto inferior a ${PRICES.animations} créditos`)
    }
    const cached = new Set(batches.flatMap(task => task.input.action_ids))
    const actions = (await resolveActions(state, npc, call)).filter(id => !cached.has(id))
    if (!actions.length) {
      save()
      console.log('animations: reutiliza os clipes registrados')
      return
    }
    input = { rig_task_id: rig.taskId, action_ids: actions }
  }
  const prerequisite = operation === 'rig' ? model : operation === 'animations' ? rig : null
  await submit(state, save, getClient, operation, input, ceiling, prerequisite, raw)
}

export async function main(args = process.argv.slice(2), catalog = NPCS) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    dry: { type: 'boolean' }, operation: { type: 'string' }, 'max-credits': { type: 'string' }, 'task-id': { type: 'string' },
  } })
  const [folder = process.env.IDIOMAS_WORLD_DIR || '/dados/world', ...ids] = positionals
  const dir = resolve(folder)
  const operation = values.operation
  if (operation && !OPERATIONS.has(operation)) throw new Error(`operação desconhecida: ${operation}`)
  if (ids.some(id => !catalog.some(npc => npc.id === id))) throw new Error('ID ausente do catálogo Meshy')
  const manifest = join(dir, 'hd/manifest.json')
  const file = npc => join(dir, 'hd/.tmp/meshy', `${npc.id}.json`)
  if (!operation || values.dry) {
    const context = readJson(manifest)
    for (const npc of catalog.filter(n => !ids.length || ids.includes(n.id))) {
      const state = loadState(file(npc), context, npc)
      const costs = plannedCost(state, npc)
      const total = Object.values(costs).reduce((sum, credits) => sum + credits, 0)
      console.log(`[simulação] ${npc.id}: model=${costs.model}, rig=${costs.rig}, animations=${costs.animations}, total previsto=${total} créditos`)
      if (state.pending) console.log(`[simulação] ${npc.id}: reserva de ${state.pending.operation} requer reconciliação`)
    }
    return
  }
  if (ids.length !== 1 || !idIsValid(ids[0])) throw new Error('informe a pasta durável e exatamente um ID do catálogo')
  const npc = catalog.find(n => n.id === ids[0])
  const max = values['max-credits']
  const ceiling = Number(max)
  if (Object.hasOwn(PRICES, operation) && (!/^\d+$/.test(max || '') || !Number.isSafeInteger(ceiling))) {
    throw new Error('operação paga exige --max-credits com um inteiro não negativo')
  }
  if (operation === 'reconcile' && !idIsValid(values['task-id'])) throw new Error('reconcile exige --task-id confirmado no histórico')
  const stateFile = file(npc)
  return withLock(`${stateFile}.lock`, () => execute(dir, npc, stateFile, manifest, operation, ceiling, values['task-id']))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    await main()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
