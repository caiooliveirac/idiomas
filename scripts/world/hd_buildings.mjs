// W21 (D-85, adendo 3): baixa do Objaverse (Hugging Face allenai/objaverse) as casas fotográficas do Lost_Gecko (CC-BY 4.0),
// converte o material spec-gloss para metal-rough (o three.js não lê KHR_materials_pbrSpecularGlossiness) e compacta com gltfpack.
// Saída: <dir>/hd/buildings/<id>.glb e as entradas no <dir>/hd/manifest.json. Só o site serve (Artifact fica com o kit leve).
// Uso: node scripts/world/hd_buildings.mjs /dados/world
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'

const HD_BUILDINGS = JSON.parse(readFileSync(new URL('../../src/lib/world/hd-buildings.json', import.meta.url), 'utf8'))
const dir = process.argv[2] || process.env.IDIOMAS_WORLD_DIR || '/dados/world'
const HF = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/'
const out = join(dir, 'hd/buildings'), tmp = join(dir, 'hd/.tmp')
mkdirSync(out, { recursive: true }); mkdirSync(tmp, { recursive: true })

const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return Buffer.from(await r.arrayBuffer()) }
const paths = JSON.parse(gunzipSync(await get(HF + 'object-paths.json.gz')).toString())

const items = []
for (const b of HD_BUILDINGS) {
  if (b.kind === 'person') continue
  const dst = join(out, `${b.id}.glb`)
  if (!existsSync(dst)) {
    const raw = join(tmp, `${b.uid}.glb`), mr = join(tmp, `${b.uid}.mr.glb`)
    writeFileSync(raw, await get(HF + paths[b.uid]))
    execFileSync('npx', ['-y', '@gltf-transform/cli@4.1.1', 'metalrough', raw, mr], { stdio: 'ignore' })
    execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', mr, '-o', dst, '-cc'], { stdio: 'ignore' })
  }
  const buf = readFileSync(dst)
  items.push({ id: b.id, kind: 'building', file: `hd/buildings/${b.id}.glb`, title: b.title, author: b.author, license: 'CC-BY-4.0',
    source: `https://sketchfab.com/3d-models/${b.uid}`, via: 'Objaverse (allenai/objaverse no Hugging Face)', bytes: statSync(dst).size,
    sha256: createHash('sha256').update(buf).digest('hex') })
  console.log(b.id, (buf.length / 1024).toFixed(0) + ' KB')
}
const mf = join(dir, 'hd/manifest.json')
const cur = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : { items: [] }
const list = (Array.isArray(cur) ? cur : cur.items).filter(x => x.kind !== 'building')
writeFileSync(mf, JSON.stringify({ ...(Array.isArray(cur) ? {} : cur), items: [...list, ...items] }, null, 1))
console.log('manifest', mf, items.length, 'casas')
