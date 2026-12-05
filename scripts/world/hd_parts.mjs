// W21 (issue #138): biblioteca de peças dos NPCs do pacote HD. Um corpo base por sexo, cabelos, roupas e sapatos
// trocáveis no mesmo esqueleto (MakeHuman + pacotes CC0 da comunidade), peles 2K à parte e presets de rosto em morph.
// Saída: <dir>/hd/people/parts/{f,m}/*.glb, skins/*.webp e manifest.json (licença, bytes, sha256 e triângulos por peça).
// Uso: node scripts/world/hd_parts.mjs /dados/world
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveWorld } from '../../server/worldPath.mjs'
import { blenderBin, blenderEnv, download, ensureAddon, ensureAssets } from './hd_people.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CATALOG = JSON.parse(readFileSync(new URL('../../src/lib/world/people-parts.json', import.meta.url), 'utf8'))
const PACKS = 'https://files.makehumancommunity.org/asset_packs/'
const SOURCE = pack => pack === 'makehuman_system_assets'
  ? PACKS + 'makehuman_system_assets/makehuman_system_assets_cc0.zip'
  : `${PACKS}${pack.replace(/_cc0$/, '')}/${pack}.zip`

function sha(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

async function main() {
  const dir = process.argv[2] || process.env.IDIOMAS_WORLD_DIR || '/dados/world'
  const out = join(dir, 'hd/people/parts')
  const tmp = join(dir, 'hd/.tmp')
  const raw = join(tmp, 'parts-raw')
  for (const d of [out, join(out, 'f'), join(out, 'm'), join(out, 'skins'), raw]) mkdirSync(d, { recursive: true })
  const home = process.env.HD_PEOPLE_HOME || join(tmp, 'home')
  const blender = await blenderBin(tmp)
  const { assets, ual } = await ensureAssets(tmp)
  await ensureAddon(home, blender, tmp)
  for (const pack of CATALOG.packs) {
    const zip = join(tmp, `${pack}_cc0.zip`)
    if (existsSync(join(assets, '.packs', pack))) continue
    await download(SOURCE(pack + '_cc0'), zip)
    execFileSync('unzip', ['-q', '-o', zip, '-d', assets], { stdio: 'inherit' })
    mkdirSync(join(assets, '.packs', pack), { recursive: true })
  }
  if (!process.env.HD_PARTS_SKIP_BLENDER) {
    execFileSync(blender, ['-b', '--python-exit-code', '1', '--python', join(HERE, 'hd_parts.py'), '--', raw, assets, ual], { env: blenderEnv(home), stdio: 'inherit' })
  }
  const build = { sexes: {}, skins: [] }
  for (const name of ['build-all.json', 'build-f.json', 'build-m-skins.json']) {
    if (!existsSync(join(raw, name))) continue
    const b = JSON.parse(readFileSync(join(raw, name), 'utf8'))
    Object.assign(build.sexes, b.sexes)
    if (b.skins.length) build.skins = b.skins
  }
  const pack = (src, dst) => execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', src, '-o', dst, '-cc', '-kv'], { stdio: 'inherit' })
  const file = rel => {
    // tipo que o servidor não entrega em /world/ (server/worldPath.mjs) daria 404 em produção: para aqui
    if (resolveWorld(`/world/hd/people/parts/${rel}`) !== `hd/people/parts/${rel}`) throw new Error(`server/worldPath.mjs não serve ${rel}`)
    return fileInfo(rel)
  }
  const fileInfo = rel => ({ file: `hd/people/parts/${rel}`, bytes: statSync(join(out, rel)).size, sha256: sha(join(out, rel)) })

  const bodies = {}
  const parts = []
  for (const [sex, spec] of Object.entries(CATALOG.bodies)) {
    const info = build.sexes[sex]
    if (!info) throw new Error('sem build de ' + sex)
    pack(join(raw, sex, 'body.raw.glb'), join(out, sex, 'body.glb'))
    const tris = Object.values(info.body.tris).reduce((a, b) => a + b, 0)
    bodies[sex] = {
      ...file(`${sex}/body.glb`), title: spec.title, h: spec.h, tris, trisBy: info.body.tris, faces: info.faces,
      author: 'MakeHuman Community (malha base, olhos, sobrancelhas, cílios); animações Quaternius', license: 'CC0-1.0',
      source: SOURCE('makehuman_system_assets'),
    }
    for (const p of CATALOG.parts) {
      if (!p.sex.includes(sex)) continue
      pack(join(raw, sex, `${p.id}.raw.glb`), join(out, sex, `${p.id}.glb`))
      parts.push({
        id: p.id, slot: p.slot, sex, title: p.title, ...file(`${sex}/${p.id}.glb`),
        tris: info.parts[p.id].tris, maskBit: info.parts[p.id].maskBit, ...(p.plaid ? { plaid: true } : {}),
        author: p.author, license: p.license, source: SOURCE(p.pack), asset: p.src,
      })
    }
  }
  const skins = CATALOG.skins.map(s => {
    const b = build.skins.find(x => x.id === s.id)
    if (!b) throw new Error('sem pele ' + s.id)
    const size = process.env.HD_PARTS_SKIN || '2048'
    execFileSync('convert', [b.diffuse, '-resize', `${size}x${size}`, '-quality', '80', join(out, 'skins', `${s.id}.webp`)])
    execFileSync('convert', [join(raw, 'skins', `${s.id}-n.png`), '-quality', '70', join(out, 'skins', `${s.id}-n.webp`)])
    const d = file(`skins/${s.id}.webp`), n = file(`skins/${s.id}-n.webp`)
    return {
      id: s.id, sex: s.sex, tone: s.tone, ...d, px: Number(size), normal: n.file, normalBytes: n.bytes, normalSha256: n.sha256,
      normalNote: 'relevo fino derivado da luminância do difuso', author: s.author, license: s.license, source: SOURCE(s.pack), asset: s.src,
    }
  })
  const manifest = {
    version: 1, license: 'CC0-1.0', generator: 'scripts/world/hd_parts.mjs',
    tool: 'MPFB2 (GPL-3.0) só na geração; não é distribuído',
    animation: 'Quaternius Universal Animation Library, CC0 (https://github.com/J-Ponzo/gltf-universal-animation-library)',
    bodies, parts, skins, faces: CATALOG.faces.map(f => ({ id: f.id, title: f.title })), palettes: CATALOG.palettes,
  }
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 1))
  console.log('manifest', join(out, 'manifest.json'), parts.length, 'peças', skins.length, 'peles')
}

await main()
