// Pipeline W22 de arte opcional. Uso: IDIOMAS_WORLD_DIR=/dados/world node scripts/world/build_region.mjs de
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import kit from '../../src/lib/world/kit.json' with { type: 'json' }
import { APACHE, CC0, MANIFEST_LIMIT, validateManifest } from '../../src/lib/world/regions/manifest.mjs'

const root = fileURLToPath(new URL('../..', import.meta.url))
const basisPath = join(root, 'node_modules/three/examples/jsm/libs/basis')
const assetPage = 'https://polyhaven.com/a/white_plaster_rough_01'
const diffuse = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/white_plaster_rough_01/white_plaster_rough_01_diff_1k.jpg'
const normal = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/white_plaster_rough_01/white_plaster_rough_01_nor_gl_1k.jpg'
const basis = 'https://github.com/BinomialLLC/basis_universal'
const basisLicense = 'https://raw.githubusercontent.com/BinomialLLC/basis_universal/v2_0_3/LICENSE'
const basisThree = 'https://github.com/mrdoob/three.js/tree/r187/examples/jsm/libs/basis'
const artRecipe = 'https://github.com/caiooliveirac/idiomas/blob/main/scripts/world/region_linden.py'
const codec = ['basis-js', 'basis-wasm']
const textureCredit = { author: 'Rob Tuytel / Poly Haven', origin: assetPage, license: 'CC0-1.0', licenseUrl: CC0 }
const codeCredit = { author: 'Binomial LLC', origin: basis, license: 'Apache-2.0', licenseUrl: APACHE, modifications: 'Sem alterações.' }
const peopleBytes = kit.filter(entry => ['adventurer', 'worker'].includes(entry.id)).reduce((sum, entry) => sum + entry.bytes, 0)
const plaster = [
  { id: 'plaster-grain', type: 'texture', title: 'White Plaster Rough 01 · pigmento', variant: 'light', lod: 'shared',
    format: 'ktx2', conversion: 'grain', dependencies: codec, ...textureCredit, source: diffuse,
    sourceSha256: '8d3b209ec5bbcee3db7a883c6c2eee982b7c18a268e6f43766ee540c7c28ebcb',
    modifications: 'Redução para 256 px, dessaturação e contraste suavizado, mipmaps e Basis ETC1S.' },
  { id: 'plaster-normal', type: 'texture', title: 'White Plaster Rough 01 · normal GL', variant: 'high', lod: 'shared',
    format: 'ktx2', conversion: 'normal', dependencies: codec, ...textureCredit, source: normal,
    sourceSha256: 'f9d15f0adb27a3cbcffe11bea7a14d486d036b0251e01ec24c3ca0ae05aef54b',
    modifications: 'Redução para 512 px, renormalização, mipmaps e Basis UASTC.' },
]
const basisRuntime = [
  { id: 'basis-js', type: 'decoder', title: 'Basis Universal · wrapper da versão distribuída pelo three r187', variant: 'light', lod: 'shared',
    format: 'js', dependencies: ['basis-license'], ...codeCredit, source: basisThree + '/basis_transcoder.js',
    sourceSha256: '8478b5b6d6b74e7d3082b89f6417321d8d1dc0307f2b30d4484bb11b441696a1', local: 'basis_transcoder.js' },
  { id: 'basis-wasm', type: 'decoder', title: 'Basis Universal · transcoder da versão distribuída pelo three r187', variant: 'light', lod: 'shared',
    format: 'wasm', dependencies: ['basis-license'], ...codeCredit, source: basisThree + '/basis_transcoder.wasm',
    sourceSha256: '6cf17dc889352c42e9acf8897107978d127005fe3386c36a0e3845e27967630a', local: 'basis_transcoder.wasm' },
  { id: 'basis-license', type: 'license', title: 'Licença do Basis Universal', variant: 'light', lod: 'shared',
    format: 'txt', dependencies: [], ...codeCredit, source: basisLicense,
    sourceSha256: '065fcf48d6af21c0b75e23be5ed5753aee75c892e1c2cf178fa6736305614a5c' },
]
const budgets = { light: 2_100_000 - peopleBytes, high: 2_600_000 - peopleBytes }
export const deCatalog = {
  regionId: 'de-altstadt', lang: 'de', ...budgets,
  entries: [...plaster,
    { id: 'linden', type: 'model', title: 'Winterlinde · lindeira estilizada', variant: 'high', lod: 'near',
      format: 'glb', dependencies: [], author: 'Projeto Idiomas', origin: artRecipe, source: artRecipe, recipe: 'scripts/world/region_linden.py',
      license: 'CC0-1.0', licenseUrl: CC0, modifications: 'Exportação Blender com pigmento nos vértices e compressão Meshopt.' },
    ...basisRuntime],
}
export const frCatalog = { regionId: 'fr-saint-claire', lang: 'fr', ...budgets, entries: [...plaster, ...basisRuntime] }
const catalogs = [deCatalog, frCatalog]

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const run = (bin, args) => execFileSync(bin, args, { cwd: root, stdio: 'inherit' })

async function verifiedSource(entry) {
  let bytes
  if (entry.local) bytes = await readFile(join(basisPath, entry.local))
  else {
    const response = await fetch(entry.source, { signal: AbortSignal.timeout(40_000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${entry.source}`)
    bytes = Buffer.from(await response.arrayBuffer())
  }
  if (sha256(bytes) !== entry.sourceSha256) throw new Error(`SHA-256 da fonte mudou: ${entry.id}`)
  return bytes
}

async function texture(entry, scratch, conversion) {
  const jpg = join(scratch, entry.id + '.jpg'), png = join(scratch, entry.id + '.png')
  const ktx = join(scratch, entry.id + '.ktx2')
  await writeFile(jpg, await verifiedSource(entry))
  const isNormal = conversion === 'normal'
  const resize = isNormal ? ['-resize', '512x512!'] : ['-colorspace', 'gray', '-blur', '0x0.65', '-resize', '256x256!', '-level', '4%,98%,0.91']
  run(process.env.IM_CONVERT || 'convert', [jpg, ...resize, `PNG24:${png}`])
  const encoding = isNormal
    ? ['--uastc', '2', '--zcmp', '5', '--normal_mode', '--normalize', '--assign_oetf', 'linear']
    : ['--encode', 'etc1s', '--qlevel', '145', '--assign_oetf', 'linear']
  run(process.env.TOKTX || 'toktx', ['--t2', '--genmipmap', ...encoding, ktx, png])
  return readFile(ktx)
}

async function model(id, scratch, recipe) {
  const raw = join(scratch, `${id}.raw.glb`), packed = join(scratch, `${id}.glb`)
  run(process.env.BLENDER || 'blender', ['-b', '--python-use-system-env', '--python-exit-code', '1', '--python', recipe, '--', raw])
  if (process.env.GLTFPACK) run(process.env.GLTFPACK, ['-i', raw, '-o', packed, '-cc'])
  else run('npx', ['-y', 'gltfpack@0.24.0', '-i', raw, '-o', packed, '-cc'])
  return readFile(packed)
}

export async function verifyFiles(manifest, expected, read) {
  validateManifest(manifest, expected)
  if (manifest.revision !== sha256(JSON.stringify(manifest.entries))) throw new Error('Revisão do manifesto inválida')
  for (const entry of manifest.entries) {
    const bytes = await read(entry.file)
    if (bytes.length !== entry.bytes || sha256(bytes) !== entry.sha256) throw new Error(`Arquivo divergente: ${entry.file}`)
  }
}

async function writeAtomic(path, content) {
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temporary, content, { flag: 'wx' })
    await rename(temporary, path)
  } finally { await rm(temporary, { force: true }) }
}

async function build() {
  const selected = process.argv[2]
  const candidates = catalogs.filter(catalog => selected === catalog.lang || selected === catalog.regionId)
  if (candidates.length !== 1 || !process.env.IDIOMAS_WORLD_DIR) {
    throw new Error(`Uso: IDIOMAS_WORLD_DIR=/dados/world node scripts/world/build_region.mjs <${catalogs.map(catalog => catalog.regionId).join('|')}>`)
  }
  const [catalog] = candidates
  const worldDir = resolve(process.env.IDIOMAS_WORLD_DIR)
  if (worldDir === resolve(root) || worldDir.startsWith(resolve(root) + '/')) throw new Error('Escolha IDIOMAS_WORLD_DIR fora do checkout.')
  const dest = join(worldDir, 'regions', catalog.lang, catalog.regionId)
  const scratch = await mkdtemp(join(tmpdir(), `idiomas-${catalog.regionId}-`))
  const results = new Map()
  try {
    const entries = []
    for (const { local, recipe, conversion, ...entry } of catalog.entries) {
      const sourceRecipe = recipe && join(root, recipe)
      const bytes = conversion ? await texture(entry, scratch, conversion)
        : sourceRecipe ? await model(entry.id, scratch, sourceRecipe) : await verifiedSource({ ...entry, local })
      const digest = sha256(bytes), file = `${entry.id}.${digest}.${entry.format}`
      entries.push({ ...entry, sourceSha256: entry.sourceSha256 || sha256(await readFile(sourceRecipe)), file, bytes: bytes.length, sha256: digest })
      results.set(file, bytes)
    }
    const manifest = { schema: 1, lang: catalog.lang, regionId: catalog.regionId, revision: sha256(JSON.stringify(entries)), entries }
    const json = JSON.stringify(manifest, null, 2) + '\n'
    if (Buffer.byteLength(json) > MANIFEST_LIMIT) throw new Error('Manifesto acima do limite')
    await verifyFiles(manifest, catalog, file => results.get(file))
    await mkdir(dest, { recursive: true })
    for (const [file, bytes] of results) await writeAtomic(join(dest, file), bytes)
    await verifyFiles(manifest, catalog, file => readFile(join(dest, file)))
    await writeAtomic(join(dest, 'manifest.json'), json)
    console.log(dest, manifest.revision, results.size, 'arquivos')
  } finally { await rm(scratch, { recursive: true, force: true }) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await build()
