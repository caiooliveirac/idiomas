// Gera o pacote opt-in da Altstadt a partir dos GLBs brutos. Contrato e receitas em
// docs/evidencias/issue-141/integracao.md. A saída fica em IDIOMAS_WORLD_DIR.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(here, '../..')
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const hash = data => createHash('sha256').update(data).digest('hex')
const contract = json(join(repo, 'src/lib/world/pilot-contract.json'))
const revision = 'fdbcedc08e864897deab59231f5c80e590997171'
const pr138 = 'https://github.com/caiooliveirac/idiomas/pull/148'
const credits138 = {
  author: 'MakeHuman Community, MRT (toigo), Joel Palmius e Quaternius',
  origin: '#138 / PR #148 @ ' + revision, license: 'CC0-1.0',
  source: pr138, animation: 'https://github.com/J-Ponzo/gltf-universal-animation-library',
}
const sourceFiles = [
  'scripts/world/hd_parts.mjs', 'scripts/world/hd_parts.py', 'scripts/world/hd_people.mjs', 'scripts/world/hd_people.py',
  'src/lib/world/people-parts.json', 'src/lib/world/hd-buildings.json', 'server/worldPath.mjs',
]

function prepare138(work) {
  const cache = externalDir(process.env.PILOT_138_DIR || work + '-fontes-141')
  if (cache === work || cache.startsWith(work + '/')) throw new Error('guarde a fonte da #138 fora da pasta servida')
  const build = join(cache, 'hd/.tmp/parts-raw')
  const index = join(cache, 'hd/people/parts/manifest.json')
  if (!existsSync(index)) {
    const upstream = mkdtempSync(join(tmpdir(), 'idiomas-138-'))
    try {
      const archive = execFileSync('git', ['archive', revision, ...sourceFiles], { cwd: repo })
      execFileSync('tar', ['-x', '-C', upstream], { input: archive })
      execFileSync(process.execPath, [join(upstream, 'scripts/world/hd_parts.mjs'), cache], { stdio: 'inherit' })
    } finally {
      rmSync(upstream, { recursive: true, force: true })
    }
  }
  const manifest = json(index)
  const raw = json(join(build, 'build-all.json'))
  const template = join(build, 'f/body.raw.glb')
  const sources = [{ file: template, ...credits138, ...originOf(manifest.bodies.f) }]
  const part = (id, spec) => {
    const p = manifest.parts.find(x => x.sex === 'f' && x.id === id)
    const file = join(build, 'f', id + '.raw.glb')
    sources.push({ file, ...credits138, ...originOf(p) })
    return { file, ...spec }
  }
  const skinId = 'skin-f-sardas'
  const { diffuse } = raw.skins.find(x => x.id === skinId)
  const normal = join(build, 'skins', skinId + '-n.png')
  const skinCredit = originOf(manifest.skins.find(x => x.id === skinId))
  sources.push({ file: diffuse, ...credits138, ...skinCredit }, { file: normal, ...credits138, ...skinCredit })
  const masks = { saia: ['top-sueter', 'bottom-saia', 'shoes-bota'], calca: ['top-camiseta-f', 'bottom-calca', 'shoes-bota'] }
  const bits = ids => ids.reduce((mask, id) => mask | (1 << raw.sexes.f.parts[id].maskBit), 0)
  return {
    candidate: 'X', credits: credits138, release: 'redistribuível', sources, template,
    blender: join(cache, 'hd/.tmp/blender/blender-4.2.9-linux-x64/blender'),
    bodies: [{ id: 'base' }, { id: 'rosto-fino', shapes: { 'face-fino': 0.75, 'face-suave': 0.25 } }],
    colors: ['#c59461', '#56758a', '#668069'],
    bodyTriangles: 2850, textureSize: 512, skin: { diffuse, normal },
    masks: Object.fromEntries(Object.entries(masks).map(([name, ids]) => [name, bits(ids)])),
    parts: [
      part('hair-bob-franja', { hair: 'chanel', triangles: 850, cutout: true, factor: [0.64, 0.37, 0.20] }),
      part('hair-rabo', { hair: 'rabo', triangles: 850, cutout: true, factor: [0.32, 0.18, 0.09] }),
      part('top-sueter', { outfit: 'saia', triangles: 850, tint: true }),
      part('bottom-saia', { outfit: 'saia', triangles: 1100, factor: [0.15, 0.18, 0.24] }),
      part('top-camiseta-f', { outfit: 'calca', triangles: 850, tint: true }),
      part('bottom-calca', { outfit: 'calca', triangles: 1100, factor: [0.16, 0.17, 0.21] }),
      part('shoes-bota', { triangles: 620, factor: [0.13, 0.07, 0.07], footwear: true }),
    ],
    manual: 'Seleção das peças e paletas da #138, dois presets de rosto, máscara por conjunto, corte de alfa e alvos de redução por peça.',
  }
}

function originOf({ author, license, source, asset }) {
  return { author, license, source, ...(asset ? { asset } : {}) }
}

function providerRecipe(file) {
  const recipe = json(file)
  const from = filename => resolve(dirname(file), filename)
  if (!['Y', 'Z'].includes(recipe.candidate)) throw new Error('use Y ou Z na receita de provedor')
  if (recipe.template == null || recipe.source == null) throw new Error('informe o corpo bruto da #138 e o GLB do provedor')
  const template = from(recipe.template)
  const source = from(recipe.source)
  const parts = (recipe.parts || []).map(p => ({ ...p, file: p.file ? from(p.file) : source }))
  if (parts.some(p => p.file === source && (!Array.isArray(p.nodes) || !p.nodes.length))) {
    throw new Error('informe os nomes dos nós ao separar uma peça do GLB principal')
  }
  const used = parts.filter(p => p.file === source).flatMap(p => p.nodes)
  if (new Set(used).size !== used.length) throw new Error('um nó do GLB principal foi listado em mais de uma peça')
  return {
    bodyTriangles: 11000, textureSize: 512, colors: ['#ffffff'], ...recipe, template, source, parts,
    bodies: [{ id: 'base' }],
    sources: [{ file: template, ...credits138 }, ...[...new Set([source, ...parts.map(p => p.file)])].map(path => ({ file: path, ...recipe.credits }))],
  }
}

function validate(recipe) {
  const { release, sources, parts, bodyTriangles, textureSize, manual, colors } = recipe
  if (!['redistribuível', 'privado'].includes(release) || typeof manual !== 'string' || !manual.trim()) {
    throw new Error('registre a situação de redistribuição e o trabalho manual ou a limitação')
  }
  if (![bodyTriangles, ...parts.map(p => p.triangles)].every(n => Number.isInteger(n) && n > 0 && n <= contract.character.triangles)
    || !Number.isInteger(textureSize) || textureSize < 32 || textureSize > 1024) throw new Error('alvos de redução inválidos')
  if (!Array.isArray(colors) || !colors.length || !colors.every(c => typeof c === 'string' && /^#[a-f0-9]{6}$/i.test(c))) throw new Error('paleta inválida')
  for (const part of parts) {
    if (part.hair && part.outfit) throw new Error('cada peça entra no cabelo ou na roupa')
    if ([part.hair, part.outfit].some(x => x !== undefined && !/^[a-z0-9-]+$/.test(x))) throw new Error('ID de peça inválido')
  }
  for (const credit of sources) {
    if (![credit.author, credit.origin, credit.license].every(s => typeof s === 'string' && s.trim())) {
      throw new Error('informe autor, origem (inclua o ID da tarefa), URL e licença de cada fonte')
    }
    const url = URL.parse(credit.source)
    if (url?.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
      throw new Error('informe uma URL pública de procedência, sem parâmetros nem credenciais')
    }
    if (release === 'redistribuível' && !['CC0-1.0', 'CC-BY-4.0'].includes(credit.license)) {
      throw new Error('o piloto da W22 exige CC0 ou CC BY para redistribuição')
    }
  }
  return sources.map(({ file, ...credit }) => ({ ...credit, file: basename(file), sha256: hash(readFileSync(file)) }))
}

function inspect(bytes, recipe) {
  if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) {
    throw new Error('GLB 2.0 inválido')
  }
  const end = 20 + bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.toString('utf8', 20, end))
  const { nodes, meshes, skins, accessors, images = [], bufferViews, animations = [], textures = [], materials = [] } = gltf
  const joints = new Set(skins?.[0]?.joints)
  const names = [...joints].map(i => nodes[i].name)
  if (skins?.length !== 1 || names.length !== 53 || !['pelvis', 'ball_l', 'head'].every(n => names.includes(n))) {
    throw new Error('o GLB deve usar um único esqueleto game_engine da #138, com 53 ossos')
  }
  const boneNames = new Set(names)
  if (boneNames.size !== joints.size) throw new Error('nomes de ossos duplicados')
  const clipNames = animations.map(a => a.name)
  if (clipNames.length !== contract.clips.length || !contract.clips.every(c => clipNames.includes(c))
    || animations.some(a => !a.channels.length || !a.channels.some(c => joints.has(c.target.node) && accessors[a.samplers[c.sampler].input].max?.[0] > 0))) {
    throw new Error('clipes da #138 ausentes ou sem movimento temporizado: ' + clipNames.join(', '))
  }
  if (images.some(i => i.bufferView == null) || gltf.buffers.some(b => b.uri)) throw new Error('o pacote precisa ser autocontido')
  const imageSizes = images.map(image => {
    const view = bufferViews[image.bufferView]
    const start = end + 8 + (view.byteOffset || 0)
    const data = bytes.subarray(start, start + view.byteLength)
    const [width, height] = execFileSync('identify', ['-ping', '-format', '%w %h', '-'], { input: data, encoding: 'utf8' }).trim().split(/\s+/).map(Number)
    if (!(width > 0 && height > 0 && Math.max(width, height) <= recipe.textureSize)) throw new Error('textura fora do limite de resolução')
    return { name: image.name, width, height }
  })
  const parents = new Map()
  for (const node of nodes) for (const child of node.children || []) parents.set(nodes[child], node)
  const loaded = nodes.filter(n => n.mesh !== undefined).map(n => {
    const primitives = meshes[n.mesh].primitives
    if (n.skin !== 0 || primitives.some(p => p.mode != null && p.mode !== 4 || p.attributes.WEIGHTS_0 == null || p.attributes.JOINTS_0 == null)) {
      throw new Error(n.name + ' não é uma malha triangular ligada ao esqueleto comum')
    }
    return {
      // O gltfpack insere um filho para a transformação de desquantização.
      ...parents.get(n)?.extras, ...n.extras,
      triangles: primitives.reduce((sum, p) => sum + accessors[p.indices ?? p.attributes.POSITION].count / 3, 0),
      draws: primitives.length,
    }
  })
  const bodies = recipe.bodies.map(b => b.id)
  const slot = key => [...new Set(recipe.parts.map(p => p[key]).filter(Boolean))]
  const hair = slot('hair'); if (!hair.length) hair.push('fixo')
  const outfits = slot('outfit'); if (!outfits.length) outfits.push('fixo')
  const combinations = []
  for (const b of bodies) for (const h of hair) for (const o of outfits) {
    const equipped = loaded.filter(n => (!n.pilotBody || n.pilotBody === b) && (!n.pilotHair || n.pilotHair === h) && (!n.pilotOutfit || n.pilotOutfit === o))
    if (!equipped.some(n => n.pilotBody === b) || (h !== 'fixo' && !equipped.some(n => n.pilotHair === h))
      || (o !== 'fixo' && !equipped.some(n => !n.pilotBody && n.pilotOutfit === o))) throw new Error('combinação de peças incompleta')
    combinations.push({ body: b, hair: h, outfit: o, triangles: equipped.reduce((n, p) => n + p.triangles, 0), draws: equipped.reduce((n, p) => n + p.draws, 0) })
  }
  const equippedTriangles = Math.max(...combinations.map(c => c.triangles))
  if (bytes.length > contract.character.bytes || equippedTriangles > contract.character.triangles) {
    throw new Error(`limite da #138 excedido: ${bytes.length} bytes e até ${equippedTriangles} triângulos equipados`)
  }
  return {
    bodies, hair, outfits, colors: recipe.colors, bones: names.length, clips: clipNames,
    meshes: meshes.length, materials: materials.length, textures: textures.length, images: imageSizes,
    triangles: loaded.reduce((sum, n) => sum + n.triangles, 0), equippedTriangles, combinations,
  }
}

function externalDir(path) {
  mkdirSync(path, { recursive: true })
  const dir = realpathSync(path)
  const rel = relative(repo, dir)
  if (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('../')) throw new Error('use uma pasta de IDIOMAS_WORLD_DIR fora do repositório')
  return dir
}

function adapt(recipe, work) {
  const started = performance.now()
  const sources = validate(recipe)
  const state = mkdtempSync(join(tmpdir(), 'idiomas-piloto-141-'))
  try {
    const blender = process.env.BLENDER || (recipe.blender && existsSync(recipe.blender) ? recipe.blender : 'blender')
    const version = execFileSync(blender, ['--version'], { encoding: 'utf8' }).split('\n')[0]
    const [major, minor] = version.match(/(\d+)\.(\d+)/).slice(1).map(Number)
    if (major !== 4 || minor !== 2) throw new Error('use Blender 4.2 LTS (defina BLENDER se necessário)')
    const config = join(state, 'receita.json'), raw = join(state, 'raw.glb'), stats = join(state, 'medidas.json'), packed = join(state, 'modelo.glb')
    writeFileSync(config, JSON.stringify({ ...recipe, height: contract.height }))
    execFileSync(blender, ['-b', '-t', '2', '--python-exit-code', '1', '--python', join(here, 'pilot_people.py'), '--', config, raw, stats], { stdio: 'inherit' })
    execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', raw, '-o', packed, '-cc', '-kn', '-ke', '-km'], { stdio: 'inherit' })
    const bytes = readFileSync(packed)
    const metrics = inspect(bytes, recipe)
    const sha256 = hash(bytes)
    const folder = `hd/piloto-141/${recipe.candidate.toLowerCase()}`
    const file = `${folder}/${sha256}.glb`
    const out = externalDir(join(work, folder))
    const entry = {
      ...recipe.credits, release: recipe.release, ...(recipe.release === 'privado' ? { aviso: 'Uso local. Redistribuição vedada neste pacote.' } : {}),
      ...metrics, ...json(stats), file, sha256, bytes: bytes.length, sources, tool: `${version}; gltfpack 0.24.0`,
      manual: recipe.manual, seconds: Math.round((performance.now() - started) / 100) / 10,
    }
    // Publica o manifesto por último, depois que o caminho imutável está completo.
    const staged = mkdtempSync(join(out, '.geracao-'))
    try {
      writeFileSync(join(staged, 'modelo.glb'), bytes)
      writeFileSync(join(staged, 'manifest.json'), JSON.stringify({ version: 1, candidates: { [recipe.candidate]: entry } }, null, 2) + '\n')
      renameSync(join(staged, 'modelo.glb'), join(work, file))
      renameSync(join(staged, 'manifest.json'), join(out, 'manifest.json'))
    } finally {
      rmSync(staged, { recursive: true, force: true })
    }
    console.log(`${recipe.candidate}: ${file}, ${entry.bytes} bytes, até ${entry.equippedTriangles} triângulos por morador`)
  } finally {
    rmSync(state, { recursive: true, force: true })
  }
}

const [recipe, dir = process.env.IDIOMAS_WORLD_DIR] = process.argv.slice(2)
if (!recipe || !dir) throw new Error('uso: node scripts/world/pilot_people.mjs <--makehuman|receita.json> <IDIOMAS_WORLD_DIR>')
const work = externalDir(dir)
adapt(recipe === '--makehuman' ? prepare138(work) : providerRecipe(recipe), work)
