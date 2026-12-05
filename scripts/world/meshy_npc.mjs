// W21 (I-174): NPCs gerados pelo Meshy (plano Pro do Caio: saída privada e dele, sem crédito obrigatório).
// Para cada entrada de src/lib/world/meshy-npcs.json: Text to 3D com textura PBR → rigging (traz andar e correr)
// → animações da biblioteca (parado, aceno, conversa) → junta tudo num GLB com clipes Idle/Walk/Run/Wave/Interact
// (Blender do hd_people) → gltfpack → <dir>/hd/people/<id>.glb e kind=person-ai no manifest.
// Retoma do ponto em que parou (estado em <dir>/hd/.tmp/meshy/<id>.json), então rodar de novo não gasta crédito à toa.
// Chave: MESHY_API_KEY, ~/.config/meshy/api_key ou ~/.meshy_key (nunca no repositório).
// Uso: node scripts/world/meshy_npc.mjs /dados/world [id...]   |   --dry mostra o custo estimado e sai.
// --repack refaz os GLBs servidos com a textura cheia a partir do merged.glb (sem crédito; mantém a máscara de regiões).
// Máscara de regiões (issue #156, figurantes recoloridos no shader): --regions roda o npc_variants.py --mask-only depois
// do merge e grava <dir>/hd/people/<id>.regions.png (512², índice por pixel) + regions/regionMeans no item do manifest.
// --regions-only faz só isso a partir do merged.glb que já está em <dir>/hd/.tmp/meshy/<id>/: não chama a API do Meshy,
// não precisa de chave e não gasta crédito. Retomável: pula quem já tem a máscara em dia. --check <pasta> guarda a conferência.
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync, copyFileSync } from 'node:fs'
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
export const cost = n => 30 + (n.check === false ? 0 : 1) + 5 + 3 * Object.keys(n.actions || {}).length + 30 * (n.hold?.length || 0)
// meshy-7 foi descontinuado para geometria (aposenta em 31/12/2026); meshy-7.1 é o substituto (o 'latest' de hoje).
// O modelo não entra no hash da spec: trocar aqui não regenera os personagens já feitos.
export const AI_MODEL = 'meshy-7.1'
export const isAnimal = n => n.kind === 'animal'
/**
 * Qualidade pedida ao Meshy. `hero` (jogador e moradores fixos, vistos de perto): textura 4K e a malha densa do
 * próprio Meshy, sem remalhar para 20 mil (o que o site entrega). Figurante: remalha para `polycount` e 2K, como antes.
 * Fica fora do hash da spec, então mudar aqui não regenera ninguém já feito.
 */
export const isHero = n => n.quality === 'hero'
export const genQuality = n => isHero(n)
  ? { texture_resolution: '4k', should_remesh: false }
  : { texture_resolution: '2k', should_remesh: true, target_polycount: n.polycount || 20000 }
/**
 * Corpo do image-to-3D (Art Bible §7): estilizado, textura pintada, remalha para o teto da bíblia v2 (morador 30 mil, jogador e principais 60 mil).
 * `texture_resolution` do catálogo ('2k' padrão do Meshy, '4k', '8k') vai direto para a API; sem ele, o padrão do Meshy.
 */
export const imageBody = (n, imageUrl) => ({
  image_url: imageUrl, ai_model: AI_MODEL, should_texture: true, enable_pbr: false, texture_prompt: n.texture_prompt,
  ...(n.texture_resolution ? { texture_resolution: n.texture_resolution } : {}),
  should_remesh: true, topology: 'triangle', target_polycount: n.polycount || 30000, ...(isAnimal(n) ? {} : { pose_mode: 'a-pose' }), target_formats: ['glb'],
})
/**
 * Lado da textura no GLB servido. Sem `texture_px` no catálogo: a textura que o Meshy entregou, sem reduzir
 * (Caio, 05/12: "o Meshy faz algo lindo e vc piora demais pra rodar com medo"; o celular dele aguenta).
 */
export const texturePx = n => n.texture_px || null
const folderOf = n => isAnimal(n) ? 'animals' : 'people'
const kindOf = n => isAnimal(n) ? 'animal-ai' : 'person-ai'
const AI_KINDS = new Set(['person-ai', 'animal-ai', 'prop-ai'])

function apiKey() {
  if (process.env.MESHY_API_KEY) return process.env.MESHY_API_KEY.trim()
  for (const f of [join(homedir(), '.config/meshy/api_key'), join(homedir(), '.meshy_key')]) if (existsSync(f)) return readFileSync(f, 'utf8').trim()
  throw new Error('sem chave do Meshy: defina MESHY_API_KEY ou grave em ~/.config/meshy/api_key')
}

async function call(method, path, body) {
  const r = await fetch((path.startsWith('/v1/') ? API.replace(/\/v2$/, '') + path : API + path), { method, headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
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

/** Primeiro nome da lista (na ordem pedida) que existe exato na biblioteca; senão, o primeiro que contém um dos termos. */
export function pickByPriority(list, low) {
  for (const n of low) { const a = list.find(x => String(x.name).toLowerCase() === n); if (a) return a }
  for (const n of low) { const a = list.find(x => String(x.name).toLowerCase().includes(n)); if (a) return a }
  return null
}

/** Escolhe ids da biblioteca (grátis) pelo nome exato e, senão, pelo primeiro que contém o termo. */
async function pickActions(want, rigType = 'biped') {
  const lib = await call('GET', '/animations/library')
  const list = (Array.isArray(lib) ? lib : lib.result || lib.items || lib.data || []).filter(a => (a.rig_type || 'biped') === rigType)
  const ids = {}
  for (const [clip, names] of Object.entries(want)) {
    const low = names.map(n => n.toLowerCase())
    const hit = pickByPriority(list, low)
    if (hit) ids[clip] = hit.action_id; else console.warn(`  sem animação para ${clip} (${names.join(', ')})`)
  }
  return ids
}

const blenderBin = dir => process.env.BLENDER || process.env.HD_PEOPLE_BLENDER || [join(dir, 'hd/.tmp/blender/blender-4.2.9-linux-x64/blender'), 'blender'].find(b => b === 'blender' || existsSync(b))
const sha1 = x => createHash('sha1').update(x).digest('hex').slice(0, 12)
// `hold` (objetos de mão) e `actions` (clipes) ficam fora: mudar a cesta ou o idle não regera a malha
export const specOf = n => sha1(JSON.stringify({ ...n, hold: undefined, actions: undefined }))
export const actionsSpec = n => sha1(JSON.stringify(n.actions || {}))
/** Hash antigo (com os clipes dentro): o estado gravado antes desta mudança ainda vale para a malha. */
const LEGACY_HUMAN = { Idle: ['Idle'], Wave: ['Big Wave Hello', 'Wave'], Interact: ['Talking', 'Talk', 'Explain'] }
export function legacyActions(n, saved) {
  for (const a of [n.actions, LEGACY_HUMAN]) if (a && saved === sha1(JSON.stringify({ ...n, hold: undefined, actions: a }))) return a
  return null
}
export const propSpec = p => sha1(JSON.stringify({ prompt: p.prompt, polycount: p.polycount || 6000 }))
/** Corpo do text-to-3D de um objeto de mão: pintado, sem PBR, malha leve (vai na mão, visto de perto no close). */
export const propBody = p => ({
  prompt: p.prompt, ai_model: AI_MODEL, should_texture: true, texture_model: 'meshy-7', enable_pbr: false,
  texture_prompt: 'hand-painted stylized texture, flat colors with soft gradients and light brush strokes, no photographic detail',
  should_remesh: true, topology: 'triangle', target_polycount: p.polycount || 6000, target_formats: ['glb'],
})
/** Objeto de mão: text-to-3D → gltfpack → <dir>/hd/props/<id>.glb. Retomável pelo estado em .tmp/meshy/prop-<id>.json. */
async function makeProp(p, dir) {
  const tmp = join(dir, 'hd/.tmp/meshy'); mkdirSync(tmp, { recursive: true })
  // só o que muda o objeto entra no hash: mexer em offset/rot (posição na mão) não gera de novo
  const sf = join(tmp, `prop-${p.id}.json`), st = readJson(sf, {}), spec = propSpec(p)
  const legacy = st.model && !st.prompt  // estado antigo (hash com offset): vale se o objeto já foi gerado
  if (st.spec !== spec && !legacy) for (const k of Object.keys(st)) delete st[k]
  st.spec = spec; st.prompt = p.prompt
  const save = () => writeFileSync(sf, JSON.stringify(st, null, 1))
  if (!st.model) { const r = await call('POST', '/text-to-3d', propBody(p)); st.model = r.result || r.id; save(); console.log(`${p.id}: objeto ${st.model}`) }
  const t = out(await wait(st.model, `${p.id} objeto`))
  const url = t.model_urls?.glb
  if (!url) throw new Error(`${p.id}: sem GLB`)
  const raw = join(tmp, `prop-${p.id}.glb`); await download(url, raw)
  const dst = join(dir, 'hd/props', `${p.id}.glb`); mkdirSync(dirname(dst), { recursive: true })
  execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', raw, '-o', dst, '-cc'], { stdio: 'inherit' })
  const buf = readFileSync(dst)
  return { id: p.id, kind: 'prop-ai', file: `hd/props/${p.id}.glb`, title: p.id, author: 'Gerado no Meshy (plano Pro do dono do app)',
    license: 'Meshy Pro: saída privada, de propriedade do assinante', source: `meshy task ${st.model}`, bytes: buf.length,
    sha256: createHash('sha256').update(buf).digest('hex'), spec }
}
const readJson = (f, alt) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : alt)

/** merged.glb → textura reduzida → gltfpack → <dir>/hd/people/<id>.glb. Devolve o item do manifest. */
function pack(n, dir, st) {
  const raw = join(dir, 'hd/.tmp/meshy', n.id), merged = join(raw, 'merged.glb')
  const dst = join(dir, 'hd', folderOf(n), `${n.id}.glb`); mkdirSync(dirname(dst), { recursive: true })
  // textura cheia do Meshy, salvo `texture_px` no catálogo. O gltfpack do npm não tem BasisU (-tc); -cc só comprime a malha.
  const small = join(raw, 'small.glb'), px = texturePx(n)
  if (px) execFileSync('npx', ['-y', '@gltf-transform/cli@4.1.1', 'resize', merged, small, '--width', String(px), '--height', String(px)], { stdio: 'inherit' })
  else copyFileSync(merged, small)
  execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', small, '-o', dst, '-cc'], { stdio: 'inherit' })
  const buf = readFileSync(dst)
  console.log(`${n.id}: ${(buf.length / 1024).toFixed(0)} KB`)
  // npc_standin.py deixa standin_cor.png ao lado do merged.glb: boneco sintético de teste, não é saída do Meshy
  const standin = existsSync(join(raw, 'standin_cor.png'))
  return {
    id: n.id, kind: kindOf(n), file: `hd/${folderOf(n)}/${n.id}.glb`, title: standin ? `${n.title} (substituto sintético de teste)` : n.title,
    author: standin ? 'Projeto Idiomas: substituto sintético de teste (scripts/world/npc_standin.py)' : 'Gerado no Meshy (plano Pro do dono do app)',
    license: standin ? 'substituto sintético de teste, CC0 1.0' : 'Meshy Pro: saída privada, de propriedade do assinante',
    source: standin ? 'substituto sintético de teste (scripts/world/npc_standin.py)' : `meshy task ${st.model}`,
    bytes: statSync(dst).size, sha256: createHash('sha256').update(buf).digest('hex'), spec: specOf(n),
  }
}

/** Item do manifest com a máscara de regiões; não perde os outros campos. */
export const withRegions = (item, means) => ({ ...item, regions: `${item.id}.regions.png`, regionMeans: means })
/** Muda quando o gerador da máscara muda (ou o perfil): aí a máscara guardada não vale mais. */
export const regionsHash = id => sha1(readFileSync(join(HERE, 'npc_variants.py'), 'utf8') + '\0' + id)
/** Junta itens novos ao manifest: troca person-ai de mesmo id, mantém o resto e os campos de topo. */
export function mergeManifest(cur, items) {
  const prev = Array.isArray(cur) ? cur : (cur?.items || [])
  const ids = new Set(items.map(x => x.id))
  return { ...(Array.isArray(cur) || !cur ? {} : cur), items: [...prev.filter(x => !(AI_KINDS.has(x.kind) && ids.has(x.id))), ...items] }
}

/**
 * Máscara de regiões do personagem (perfil = id) a partir do merged.glb. Não fala com o Meshy.
 * Devolve as medianas por região (sRGB linear; null = região vazia) ou null se não há merged.glb.
 */
/** Só quem tem perfil no npc_variants.py ganha máscara. */
export function hasProfile(n, src = readFileSync(join(HERE, 'npc_variants.py'), 'utf8')) {
  const ok = new RegExp(`^\\s*'${n.id}':\\s*\\[`, 'm').test(src)
  if (!ok) console.log(`${n.id}: sem perfil de máscara no npc_variants.py; fica sem variação de cor`)
  return ok
}

function regions(n, dir, check) {
  const tmp = join(dir, 'hd/.tmp/meshy'), raw = join(tmp, n.id), merged = join(raw, 'merged.glb')
  if (!existsSync(merged)) { console.warn(`${n.id}: sem ${merged}; a máscara fica para depois do merge`); return null }
  const sf = join(tmp, `${n.id}.json`), st = readJson(sf, {})
  const png = join(dir, 'hd', isAnimal(n) ? 'animals' : 'people', `${n.id}.regions.png`), info = join(raw, `${n.id}.regions.json`), hash = regionsHash(n.id)
  const fresh = existsSync(png) && existsSync(info) && st.regions === hash && statSync(png).mtimeMs >= statSync(merged).mtimeMs
  if (fresh) console.log(`${n.id}: máscara em dia`)
  else {
    // sem o HOME isolado do hd_people: o Blender do apt precisa achar o numpy do usuário (ou NPC_PYDEPS)
    execFileSync(blenderBin(dir), ['-b', '--python-exit-code', '1', '--python', join(HERE, 'npc_variants.py'), '--', merged, raw, n.id, '--mask-only', ...(check ? ['--check', check] : [])], { stdio: 'inherit' })
    mkdirSync(dirname(png), { recursive: true })
    copyFileSync(join(raw, `${n.id}.regions.png`), png)
    st.regions = hash; writeFileSync(sf, JSON.stringify(st, null, 1))
  }
  return JSON.parse(readFileSync(info, 'utf8')).means
}

/** Conceito pintado ainda não está no repo: a entrada espera (não gasta crédito nem apaga o estado salvo). */
export const conceptMissing = n => !!n.image && !existsSync(join(HERE, '../..', n.image))

async function make(n, dir) {
  const tmp = join(dir, 'hd/.tmp/meshy'); mkdirSync(tmp, { recursive: true })
  const sf = join(tmp, `${n.id}.json`)
  const st = existsSync(sf) ? JSON.parse(readFileSync(sf, 'utf8')) : {}
  const save = () => writeFileSync(sf, JSON.stringify(st, null, 1))
  const spec = specOf(n)
  if (st.spec && st.spec !== spec) {
    const old = legacyActions(n, st.spec)
    if (old) st.actionsSpec = sha1(JSON.stringify(old))  // estado de antes: malha igual, só compara os clipes
    else { console.log(`${n.id}: catálogo mudou, gera de novo`); for (const k of Object.keys(st)) delete st[k] }
  }
  st.spec = spec
  // clipes mudaram (ex.: idle relaxado no lugar do de luta): refaz só as animações (3 créditos por ação) e o merge
  if (st.anim && st.actionsSpec && st.actionsSpec !== actionsSpec(n)) { console.log(`${n.id}: clipes mudaram, refaz só as animações`); delete st.anim; delete st.clips }
  st.actionsSpec = actionsSpec(n)

  if (!st.model && n.image) {
    // Art Bible §7: conceito pintado aprovado (imagem no repo) → image-to-3D. A imagem vai como data URI.
    const img = join(HERE, '../..', n.image)
    const mime = /\.png$/i.test(img) ? 'image/png' : 'image/jpeg'
    const r = await call('POST', '/v1/image-to-3d', imageBody(n, `data:${mime};base64,${readFileSync(img).toString('base64')}`))
    st.model = r.result || r.id; save(); console.log(`${n.id}: imagem→3D ${st.model}`)
  }
  if (!st.model) {
    const r = await call('POST', '/text-to-3d', {
      prompt: n.prompt, ai_model: AI_MODEL, should_texture: true, texture_model: 'meshy-7', enable_pbr: true,
      texture_prompt: n.texture_prompt, ...genQuality(n), pose_mode: 'a-pose', target_formats: ['glb'],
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
  const blender = blenderBin(dir)
  const clipOrder = Object.keys(st.clips || {}).join(',')
  execFileSync(blender, ['-b', '--python-exit-code', '1', '--python', join(HERE, 'meshy_merge.py'), '--', raw, merged, clipOrder],
    { env: blenderEnv(join(dir, 'hd/.tmp/home')), stdio: 'inherit' })
  return pack(n, dir, st)
}

async function main() {
  const args = process.argv.slice(2)
  const flag = f => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true }
  const ci = args.indexOf('--check'), check = ci >= 0 ? args.splice(ci, 2)[1] : null
  // --repack: refaz o GLB servido a partir do merged.glb já baixado (textura cheia), sem chamar o Meshy nem gastar crédito
  // --props: só os objetos de mão (hold) dos ids pedidos; a personagem não é tocada
  const propsOnly = flag('--props')
  const dry = flag('--dry'), repack = flag('--repack'), only$ = flag('--regions-only') || repack, withMask = flag('--regions') || only$
  const [dir = process.env.IDIOMAS_WORLD_DIR || '/dados/world', ...only] = args
  const todo = NPCS.filter(n => !only.length || only.includes(n.id))
  const total = only$ ? 0 : propsOnly ? todo.reduce((s, n) => s + 30 * (n.hold?.length || 0), 0) : todo.reduce((s, n) => s + cost(n), 0)
  console.log(`${todo.length} personagem(ns), cerca de ${total} créditos${only$ ? ' (só a máscara de regiões: não chama o Meshy)' : ''}`)
  if (dry) return
  const mf = join(dir, 'hd/manifest.json')
  const cur = readJson(mf, { items: [] })
  const prev = Array.isArray(cur) ? cur : (cur.items || [])
  const items = []
  for (const n of todo) {
    if (!only$) for (const p of n.hold || []) items.push(await makeProp(p, dir))
    if (propsOnly) continue
    let it
    if (only$) {
      it = prev.find(x => x.kind === kindOf(n) && x.id === n.id)
      const glb = join(dir, 'hd', folderOf(n), `${n.id}.glb`), merged = join(dir, 'hd/.tmp/meshy', n.id, 'merged.glb')
      if ((repack || !it || !existsSync(glb)) && existsSync(merged)) it = pack(n, dir, readJson(join(dir, 'hd/.tmp/meshy', `${n.id}.json`), {}))
      if (!it) { console.warn(`${n.id}: sem item no manifest e sem merged.glb; pulei`); continue }
    } else if (conceptMissing(n)) { console.warn(`${n.id}: falta o conceito ${n.image}; pulei (Art Bible §7: conceito antes do Meshy)`); continue }
    else it = await make(n, dir)
    const means = withMask && hasProfile(n) ? regions(n, dir, check) : null
    items.push(means ? withRegions(it, means) : it)
  }
  writeFileSync(mf, JSON.stringify(mergeManifest(cur, items), null, 1))
  console.log('manifest', mf)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main()
