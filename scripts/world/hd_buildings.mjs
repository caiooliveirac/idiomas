// W21 (D-85, adendo 3): baixa os prédios do Objaverse (Hugging Face allenai/objaverse),
// converte o material spec-gloss para metal-rough (o three.js não lê KHR_materials_pbrSpecularGlossiness) e compacta com gltfpack.
// Saída: <dir>/hd/buildings/<id>.glb e as entradas no <dir>/hd/manifest.json. Só o site serve (Artifact fica com o kit leve).
// Uso: node scripts/world/hd_buildings.mjs /dados/world
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs'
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

// Edita o JSON e, no recorte, os índices do GLB original. O gltfpack descarta geometria órfã.
const editSource = (glb, b) => {
  const len = glb.readUInt32LE(12)
  const model = JSON.parse(glb.subarray(20, 20 + len).toString('utf8'))
  const rest = glb.subarray(20 + len)
  if (b.drop) {
    let removed = 0
    for (const node of model.nodes) {
      if (node.mesh === undefined) continue
      const mesh = model.meshes[node.mesh]
      if (b.drop.some(word => mesh.name?.includes(word) || node.name?.includes(word))) {
        delete node.mesh
        removed++
      }
    }
    if (!removed) throw new Error(`drop não achou malha: ${b.id}`)
    delete model.animations
  }
  if (b.cropMusicSchool) cropMusicSchool(model, rest.subarray(8))
  let txt = Buffer.from(JSON.stringify(model), 'utf8')
  txt = Buffer.concat([txt, Buffer.alloc((4 - (txt.length % 4)) % 4, 0x20)])
  const head = Buffer.from(glb.subarray(0, 20))
  head.writeUInt32LE(20 + txt.length + rest.length, 8)
  head.writeUInt32LE(txt.length, 12)
  return Buffer.concat([head, txt, rest])
}

// O SketchUp exportou o anexo e o bloco principal nas mesmas malhas por material.
// Seleciona faces inteiras no espaço da fonte, preservando seus UVs e normais.
function cropMusicSchool(model, bin) {
  const sketchup = model.nodes.find(node => node.name === 'SketchUp')
  if (!sketchup?.children) throw new Error('Grupo original da Music School ausente')
  const offset = accessor => (model.bufferViews[accessor.bufferView].byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  const angle = 2 * Math.PI / 3
  const cos = Math.cos(angle), sin = Math.sin(angle)
  let kept = 0
  let removed = 0
  sketchup.children = sketchup.children.filter(index => !model.nodes[index].name?.startsWith('image_'))
  for (const index of sketchup.children) {
    const node = model.nodes[index]
    if (node.mesh === undefined) continue
    const mesh = model.meshes[node.mesh]
    mesh.primitives = mesh.primitives.filter(primitive => {
      if ((primitive.mode ?? 4) !== 4) return false // linhas de contorno do SketchUp
      const indices = model.accessors[primitive.indices]
      const positions = model.accessors[primitive.attributes.POSITION]
      const stride = model.bufferViews[positions.bufferView].byteStride ?? 12
      const startPosition = offset(positions)
      if (indices.componentType !== 5125 || positions.componentType !== 5126) throw new Error('Formato inesperado na Music School')
      const inside = vertex => {
        const at = startPosition + stride * vertex
        const x = bin.readFloatLE(at), y = bin.readFloatLE(at + 4)
        const along = cos * x - sin * y
        const across = -sin * x - cos * y
        // Preserva o ressalto do bloco e a entrada (escada e marquise) na frente.
        const entrance = along >= -288 && along <= -115 && across <= 316
        const facade = across <= (along < -800 ? 285 : 230)
        return along <= 138 && (facade || entrance)
      }
      const start = offset(indices)
      let write = 0
      for (let read = 0; read < indices.count; read += 3) {
        const a = bin.readUInt32LE(start + 4 * read)
        const b = bin.readUInt32LE(start + 4 * (read + 1))
        const c = bin.readUInt32LE(start + 4 * (read + 2))
        if (!inside(a) || !inside(b) || !inside(c)) {
          removed++
          continue
        }
        bin.writeUInt32LE(a, start + 4 * write++)
        bin.writeUInt32LE(b, start + 4 * write++)
        bin.writeUInt32LE(c, start + 4 * write++)
        kept++
      }
      if (write) indices.count = write
      return write > 0
    })
    if (!mesh.primitives.length) delete node.mesh
  }
  if (!kept || !removed) throw new Error('Recorte da Music School não separou os volumes')
}

const items = []
for (const b of HD_BUILDINGS) {
  // Pessoas realistas saem de scripts/world/hd_people.mjs (MakeHuman), não do Objaverse.
  if (b.kind === 'person') continue
  const license = { by: 'CC-BY-4.0', cc0: 'CC0-1.0' }[b.license ?? 'by']
  if (!license) throw new Error(`Licença inválida: ${b.id} (${b.license})`)
  const dst = join(out, `${b.id}.glb`)
  if (!existsSync(dst)) {
    const work = mkdtempSync(join(tmp, `${b.id}-`))
    try {
      const raw = join(work, 'source.glb')
      const mr = join(work, 'model.glb')
      const glb = await get(HF + paths[b.uid])
      writeFileSync(raw, b.drop || b.cropMusicSchool ? editSource(glb, b) : glb)
      execFileSync('npx', ['-y', '@gltf-transform/cli@4.1.1', 'metalrough', raw, mr], { stdio: 'inherit' })
      const packed = join(work, 'packed.glb')
      execFileSync('npx', ['-y', 'gltfpack@0.24.0', '-i', mr, '-o', packed, '-cc'], { stdio: 'inherit' })
      renameSync(packed, dst)
    } finally {
      rmSync(work, { recursive: true, force: true })
    }
  }
  const buf = readFileSync(dst)
  items.push({ id: b.id, kind: 'building', file: `hd/buildings/${b.id}.glb`, title: b.title, author: b.author, license,
    source: `https://sketchfab.com/3d-models/${b.uid}`, via: 'Objaverse (allenai/objaverse no Hugging Face)', bytes: statSync(dst).size,
    sha256: createHash('sha256').update(buf).digest('hex') })
  console.log(b.id, (buf.length / 1024).toFixed(0) + ' KB')
}
const mf = join(dir, 'hd/manifest.json')
const cur = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : { items: [] }
const list = (Array.isArray(cur) ? cur : cur.items).filter(x => x.kind !== 'building')
writeFileSync(mf, JSON.stringify({ ...(Array.isArray(cur) ? {} : cur), items: [...list, ...items] }, null, 1))
console.log('manifest', mf, items.length, 'casas')
