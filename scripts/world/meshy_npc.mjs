// W21 (I-174): NPCs gerados pelo Meshy (plano Pro do Caio: saída privada e dele, sem crédito obrigatório).
// Para cada entrada de src/lib/world/meshy-npcs.json: Text to 3D com textura PBR → rigging (traz andar e correr)
// → animações da biblioteca (parado, aceno, conversa) → junta tudo num GLB com clipes Idle/Walk/Run/Wave/Interact
// (Blender do hd_people) → gltfpack → <dir>/hd/people/<id>.glb e kind=person-ai no manifest.
// Retoma do ponto em que parou (estado em <dir>/hd/.tmp/meshy/<id>.json), então rodar de novo não gasta crédito à toa.
// Chave: MESHY_API_KEY, ~/.config/meshy/api_key ou ~/.meshy_key (nunca no repositório).
// Uso: node scripts/world/meshy_npc.mjs /dados/world [id...]   |   --dry mostra o custo estimado e sai.
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { blenderEnv } from './hd_people.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const API = 'https://api.meshy.ai/openapi/v2'
const NPCS = JSON.parse(readFileSync(join(HERE, '../../src/lib/world/meshy-npcs.json'), 'utf8'))
// custo por personagem (docs.meshy.ai/en/api/pricing, dez/2026): 3D com textura 30, checagem do rig 1, rig 5, animação 3 por ação.
// Os quatro primeiros (baker, base_*) foram feitos antes da checagem; entradas novas pagam o 1 a mais.
export const cost = n => 30 + (n.check === false ? 0 : 1) + 5 + 3 * Object.keys(n.actions || {}).length
// meshy-7 foi descontinuado para geometria (aposenta em 31/12/2026); meshy-7.1 é o substituto (o 'latest' de hoje).
// O modelo não entra no hash da spec: trocar aqui não regenera os personagens já feitos.
export const AI_MODEL = 'meshy-7.1'
const isAnimal = n => n.kind === 'animal'

function apiKey() {
  if (process.env.MESHY_API_KEY) return process.env.MESHY_API_KEY.trim()
  for (const f of [join(homedir(), '.config/meshy/api_key'), join(homedir(), '.meshy_key')]) if (existsSync(f)) return readFileSync(f, 'utf8').trim()
  throw new Error('sem chave do Meshy: defina MESHY_API_KEY ou grave em ~/.config/meshy/api_key')
}

async function call(method, path, body) {
  const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  const txt = await r.text()
  if (!r.ok) throw new Error(`${method} ${path} → ${r.status} ${txt.slice(0, 300)}`)
  return txt ? JSON.parse(txt) : {}
}

async function wait(id, label) {
  for (let i = 0; ; i++) {
    const t = await call('GET', `/tasks/${id}`)
    if (t.status === 'SUCCEEDED') return t
    if (t.status === 'FAILED' || t.status === 'CANCELED') throw new Error(`${label} ${t.status}: ${JSON.stringify(t.task_error || t.error || '')}`)
    if (i % 6 === 0) console.log(`  ${label}: ${t.status} ${t.progress ?? ''}%`)
    await new Promise(r => setTimeout(r, 10_000))
  }
}

const out = t => t.output || t.result || t
async function download(url, dst) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`)
  writeFileSync(dst, Buffer.from(await r.arrayBuffer()))
}

/** Escolhe ids da biblioteca (grátis) pelo nome exato e, senão, pelo primeiro que contém o termo. */
async function pickActions(want, rigType = 'biped') {
  const lib = await call('GET', '/animations/library')
  const list = (Array.isArray(lib) ? lib : lib.result || lib.items || lib.data || []).filter(a => (a.rig_type || 'biped') === rigType)
  const ids = {}
  for (const [clip, names] of Object.entries(want)) {
    const low = names.map(n => n.toLowerCase())
    const hit = list.find(a => low.includes(String(a.name).toLowerCase())) || list.find(a => low.some(n => String(a.name).toLowerCase().includes(n)))
    if (hit) ids[clip] = hit.action_id; else console.warn(`  sem animação para ${clip} (${names.join(', ')})`)
  }
  return ids
}

async function make(n, dir) {
  const tmp = join(dir, 'hd/.tmp/meshy'); mkdirSync(tmp, { recursive: true })
  const sf = join(tmp, `${n.id}.json`)
  const st = existsSync(sf) ? JSON.parse(readFileSync(sf, 'utf8')) : {}
  const save = () => writeFileSync(sf, JSON.stringify(st, null, 1))
  const spec = createHash('sha1').update(JSON.stringify(n)).digest('hex').slice(0, 12)
  if (st.spec && st.spec !== spec) { console.log(`${n.id}: catálogo mudou, gera de novo`); for (const k of Object.keys(st)) delete st[k] }
  st.spec = spec

  if (!st.model) {
    const r = await call('POST', '/text-to-3d', {
      prompt: n.prompt, ai_model: AI_MODEL, should_texture: true, texture_model: 'meshy-7', enable_pbr: true,
      texture_prompt: n.texture_prompt, texture_resolution: '2k', pose_mode: 'a-pose', should_remesh: true,
      target_polycount: n.polycount || 20000, target_formats: ['glb'],
    })
    st.model = r.result || r.id; save(); console.log(`${n.id}: 3D ${st.model}`)
  }
  await wait(st.model, `${n.id} 3D`)
  // checagem (1 crédito): o modelo pode ganhar esqueleto? de que tipo? Se não, fica estático e não gasta o rig.
  if (n.check !== false && !st.checked && !st.rig) {  // quem já tem rig (os 4 primeiros) não paga a checagem
    if (!st.check) { const r = await call('POST', '/rigging/check', { input_task_id: st.model }); st.check = r.result || r.id; save() }
    const c = out(await wait(st.check, `${n.id} checagem`))
    st.checked = { riggable: c.riggable, animation_type: c.animation_type, reasons: c.reasons || [] }; save()
    console.log(`${n.id}: checagem ${JSON.stringify(st.checked)}`)
  }
  const want = isAnimal(n) ? 'quadruped' : 'biped'
  if (st.checked && (!st.checked.riggable || st.checked.animation_type !== want))
    throw new Error(`${n.id}: Meshy não riga como ${want}: ${JSON.stringify(st.checked)} (modelo estático em ${st.model})`)
  if (!st.rig) {
    const body = isAnimal(n)
      ? { input_task_id: st.model, animation_type: 'quadruped', ...(n.height ? { height_meters: n.height } : {}) }
      : { input_task_id: st.model, height_meters: n.height || 1.7, skeleton_template: 'mixamo' }
    const r = await call('POST', '/rigging', body)
    st.rig = r.result || r.id; save(); console.log(`${n.id}: rig ${st.rig}`)
  }
  const rig = out(await wait(st.rig, `${n.id} rig`))
  if (!st.anim && Object.keys(n.actions || {}).length) {
    st.clips = await pickActions(n.actions, want)
    const ids = Object.values(st.clips)
    if (ids.length) { const r = await call('POST', '/animations', { rig_task_id: st.rig, action_ids: ids }); st.anim = r.result || r.id; save(); console.log(`${n.id}: animações ${st.anim}`) }
  }
  const anim = st.anim ? out(await wait(st.anim, `${n.id} animações`)) : null

  const raw = join(tmp, n.id); mkdirSync(raw, { recursive: true })
  const files = { rigged: rig.rigged_character_glb_url, Walk: rig.basic_animations?.walking_glb_url, Run: rig.basic_animations?.running_glb_url, clips: anim?.animation_glb_url }
  for (const [k, u] of Object.entries(files)) if (u) await download(u, join(raw, `${k}.glb`))
  if (!files.rigged) throw new Error(`${n.id}: rig sem GLB`)

  // um GLB só, com os clipes pelo nome que o motor procura (build.ts CLIP)
  const merged = join(raw, 'merged.glb')
  const blender = process.env.BLENDER || process.env.HD_PEOPLE_BLENDER || [join(dir, 'hd/.tmp/blender/blender-4.2.9-linux-x64/blender'), 'blender'].find(b => b === 'blender' || existsSync(b))
  const clipOrder = Object.keys(st.clips || {}).join(',')
  execFileSync(blender, ['-b', '--python-exit-code', '1', '--python', join(HERE, 'meshy_merge.py'), '--', raw, merged, clipOrder],
    { env: blenderEnv(join(dir, 'hd/.tmp/home')), stdio: 'inherit' })
  const folder = isAnimal(n) ? 'animals' : 'people'
  const dst = join(dir, 'hd', folder, `${n.id}.glb`); mkdirSync(dirname(dst), { recursive: true })
  // texturas a 1K (NPC ocupa pouco da tela): o GLB cai de ~9 MB para ~2,5 MB. O gltfpack do npm não tem BasisU (-tc).
  const small = join(raw, 'small.glb'), px = String(n.texture_px || 1024)
  execFileSync('npx', ['-y', '@gltf-transform/cli@4.1.1', 'resize', merged, small, '--width', px, '--height', px], { stdio: 'inherit' })
  execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', small, '-o', dst, '-cc'], { stdio: 'inherit' })
  const buf = readFileSync(dst)
  console.log(`${n.id}: ${(buf.length / 1024).toFixed(0)} KB`)
  return {
    id: n.id, kind: isAnimal(n) ? 'animal-ai' : 'person-ai', file: `hd/${folder}/${n.id}.glb`, title: n.title, author: 'Gerado no Meshy (plano Pro do dono do app)',
    license: 'Meshy Pro: saída privada, de propriedade do assinante', source: `meshy task ${st.model}`,
    bytes: statSync(dst).size, sha256: createHash('sha256').update(buf).digest('hex'), spec,
  }
}

async function main() {
  const args = process.argv.slice(2)
  const dry = args.includes('--dry')
  const [dir = process.env.IDIOMAS_WORLD_DIR || '/dados/world', ...only] = args.filter(a => a !== '--dry')
  const todo = NPCS.filter(n => !only.length || only.includes(n.id))
  const total = todo.reduce((s, n) => s + cost(n), 0)
  console.log(`${todo.length} personagem(ns), cerca de ${total} créditos`)
  if (dry) return
  const mf = join(dir, 'hd/manifest.json')
  const items = []
  for (const n of todo) items.push(await make(n, dir))
  const cur = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : { items: [] }
  const prev = Array.isArray(cur) ? cur : (cur.items || [])
  const ids = new Set(items.map(x => x.id))
  writeFileSync(mf, JSON.stringify({ ...(Array.isArray(cur) ? {} : cur), items: [...prev.filter(x => !((x.kind === 'person-ai' || x.kind === 'animal-ai') && ids.has(x.id))), ...items] }, null, 1))
  console.log('manifest', mf)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main()
