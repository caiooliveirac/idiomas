// W21 (D-85, adendo 3, I-174): gera pessoas realistas CC0 para o pacote HD do site.
// Corpo e textura: MakeHuman system assets (CC0). Animações: Universal Animation Library do Quaternius (CC0),
// retargetadas no Blender com o rig game_engine. Saída: <dir>/hd/people/<id>.glb e kind=person no manifest.
// Uso: node scripts/world/hd_people.mjs /dados/world
// Atalhos desta máquina (opcionais): HD_PEOPLE_BLENDER, HD_PEOPLE_ASSETS, HD_PEOPLE_UAL, HD_PEOPLE_HOME.
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync, createWriteStream, realpathSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const CATALOG = JSON.parse(readFileSync(new URL('../../src/lib/world/hd-buildings.json', import.meta.url), 'utf8'))

function phenotype(b) {
  // MakeHuman: gender 0 = mulher, 1 = homem. A chave entra no manifest para um GLB antigo (gênero invertido) ser refeito.
  return createHash('sha256').update(JSON.stringify({
    gender: b.gender, age: b.age, muscle: b.muscle, weight: b.weight, height: b.height,
    race: b.race, skin: b.skin, hair: b.hair, clothes: b.clothes,
  })).digest('hex')
}

const people = CATALOG.filter(b => b.kind === 'person')

export async function download(url, dest) {
  if (existsSync(dest) && statSync(dest).size > 0) return
  const r = await fetch(url)
  if (!r.ok || !r.body) throw new Error(`${r.status} ${url}`)
  await pipeline(Readable.fromWeb(r.body), createWriteStream(dest))
  console.log('baixou', dest, statSync(dest).size)
}

function blenderVersion(bin) {
  const r = spawnSync(bin, ['--version'], { encoding: 'utf8' })
  const m = `${r.stdout || ''}${r.stderr || ''}`.match(/Blender (\d+)\.(\d+)/)
  return m ? [Number(m[1]), Number(m[2])] : [0, 0]
}

function mpfbOk(major, minor) {
  return major > 4 || (major === 4 && minor >= 2)
}

function resolveBlender(bin, pathEnv) {
  let found = bin
  if (!bin.includes('/')) {
    for (const dir of String(pathEnv || '').split(':')) {
      if (!dir) continue
      const candidate = join(dir, bin)
      if (existsSync(candidate)) {
        found = candidate
        break
      }
    }
  }
  try {
    return realpathSync(found)
  } catch {
    return found
  }
}

function isDir(path) {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

// Pasta em que esse executável lê extensões quando o HOME está isolado.
// 4.2.x usa .../blender/4.2/; o 4.3+ não abre a pasta 4.2. `portable/` ao lado do binário substitui o config.
export function addonDirForBlender(home, bin, pathEnv = process.env.PATH) {
  const resolved = resolveBlender(bin, pathEnv)
  const [major, minor] = blenderVersion(resolved)
  if (!mpfbOk(major, minor)) {
    throw new Error(`Blender ${major}.${minor} em ${bin} não serve; o MPFB2 pede 4.2 ou mais novo`)
  }
  const portable = join(dirname(resolved), 'portable')
  if (isDir(portable)) return join(portable, 'extensions', 'user_default')
  return join(home, '.config', 'blender', `${major}.${minor}`, 'extensions', 'user_default')
}

// XDG_CONFIG_HOME e BLENDER_USER_* fariam o Blender ignorar o HOME isolado e não ver o addon.
const BLOCKED_ENV = ['XDG_CONFIG_HOME', 'BLENDER_USER_RESOURCES', 'BLENDER_USER_CONFIG', 'BLENDER_USER_SCRIPTS', 'BLENDER_USER_EXTENSIONS', 'BLENDER_USER_DATAFILES']

export function blenderEnv(home, base = process.env) {
  const env = { ...base, HOME: home }
  for (const key of BLOCKED_ENV) delete env[key]
  return env
}

export async function blenderBin(tmp) {
  if (process.env.HD_PEOPLE_BLENDER) return process.env.HD_PEOPLE_BLENDER
  const sys = blenderVersion('blender')
  if (mpfbOk(sys[0], sys[1])) return 'blender'
  const root = join(tmp, 'blender')
  const bin = join(root, 'blender-4.2.9-linux-x64/blender')
  if (!existsSync(bin)) {
    mkdirSync(root, { recursive: true })
    const tar = join(tmp, 'blender-4.2.9-linux-x64.tar.xz')
    await download('https://download.blender.org/release/Blender4.2/blender-4.2.9-linux-x64.tar.xz', tar)
    execFileSync('tar', ['-xJf', tar, '-C', root], { stdio: 'inherit' })
  }
  return bin
}

export async function ensureAssets(tmp) {
  const assets = process.env.HD_PEOPLE_ASSETS || join(tmp, 'mh-assets')
  if (!existsSync(join(assets, 'skins'))) {
    const zip = join(tmp, 'makehuman_system_assets_cc0.zip')
    await download('https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip', zip)
    mkdirSync(assets, { recursive: true })
    execFileSync('unzip', ['-q', '-o', zip, '-d', assets], { stdio: 'inherit' })
  }
  const ual = process.env.HD_PEOPLE_UAL || join(tmp, 'ual/AnimationLibrary_Godot_Standard.gltf')
  if (!existsSync(ual)) {
    const base = 'https://github.com/J-Ponzo/gltf-universal-animation-library/raw/main/glTF/'
    mkdirSync(dirname(ual), { recursive: true })
    await download(base + 'AnimationLibrary_Godot_Standard.gltf', join(dirname(ual), 'AnimationLibrary_Godot_Standard.gltf'))
    await download(base + 'AnimationLibrary_Godot_Standard.bin', join(dirname(ual), 'AnimationLibrary_Godot_Standard.bin'))
  }
  return { assets, ual }
}

export async function ensureAddon(home, bin, tmp) {
  const ext = addonDirForBlender(home, bin)
  const dest = join(ext, 'mpfb', '__init__.py')
  if (existsSync(dest)) return
  const zip = join(tmp, 'mpfb2-latest.zip')
  await download('https://files.makehumancommunity.org/plugins/mpfb2-latest.zip', zip)
  mkdirSync(ext, { recursive: true })
  execFileSync('unzip', ['-q', '-o', zip, '-d', ext], { stdio: 'inherit' })
}

async function main() {
  const dir = process.argv[2] || process.env.IDIOMAS_WORLD_DIR || '/dados/world'
  const out = join(dir, 'hd/people')
  const tmp = join(dir, 'hd/.tmp')
  mkdirSync(out, { recursive: true })
  mkdirSync(tmp, { recursive: true })
  const mf = join(dir, 'hd/manifest.json')
  const cur = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : { items: [] }
  const prevItems = Array.isArray(cur) ? cur : (cur.items || [])
  const prevById = new Map(prevItems.filter(x => x.kind === 'person').map(x => [x.id, x]))
  const pending = people.filter(b => !existsSync(join(out, `${b.id}.glb`)) || prevById.get(b.id)?.phenotype !== phenotype(b))

  if (pending.length) {
    console.log('refaz', pending.map(b => b.id).join(' '))
    const home = process.env.HD_PEOPLE_HOME || join(tmp, 'home')
    const blender = await blenderBin(tmp)
    const { assets, ual } = await ensureAssets(tmp)
    await ensureAddon(home, blender, tmp)
    const rawDir = join(tmp, 'people-raw')
    mkdirSync(rawDir, { recursive: true })
    execFileSync(blender, ['-b', '--python-exit-code', '1', '--python', join(HERE, 'hd_people.py'), '--', rawDir, assets, ual, ...pending.map(b => b.id)], {
      env: blenderEnv(home),
      stdio: 'inherit',
    })
    for (const b of pending) {
      const raw = join(rawDir, `${b.id}.raw.glb`)
      const dst = join(out, `${b.id}.glb`)
      execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', raw, '-o', dst, '-cc'], { stdio: 'inherit' })
      const bytes = statSync(dst).size
      console.log(b.id, (bytes / 1024).toFixed(0) + ' KB')
      if (bytes > 4 * 1024 * 1024) console.warn(b.id, 'acima de 4 MB depois do gltfpack')
    }
  }

  const items = people.map(b => {
    const dst = join(out, `${b.id}.glb`)
    const buf = readFileSync(dst)
    return {
      id: b.id, kind: 'person', file: `hd/people/${b.id}.glb`, title: b.title, author: b.author, license: 'CC0-1.0',
      source: 'https://www.makehumancommunity.org (makehuman system assets, CC0)',
      animation: 'Quaternius Universal Animation Library, CC0 (https://github.com/J-Ponzo/gltf-universal-animation-library)',
      bytes: statSync(dst).size, sha256: createHash('sha256').update(buf).digest('hex'), phenotype: phenotype(b),
    }
  })
  const list = prevItems.filter(x => x.kind !== 'person')
  writeFileSync(mf, JSON.stringify({ ...(Array.isArray(cur) ? {} : cur), items: [...list, ...items] }, null, 1))
  console.log('manifest', mf, items.length, 'pessoas')
}

function isDirectRun() {
  const arg = process.argv[1]
  if (!arg) return false
  try {
    const invoked = pathToFileURL(realpathSync(arg)).href
    const self = pathToFileURL(realpathSync(fileURLToPath(import.meta.url))).href
    return invoked === self
  } catch {
    return false
  }
}

if (isDirectRun()) await main()
