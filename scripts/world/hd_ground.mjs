// W21 (#145): mapas PBR 2K do Poly Haven no pacote externo, sem peso no Artifact.
// Uso: node scripts/world/hd_ground.mjs /dados/world (Node e ImageMagick no gerador).
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2] || process.env.IDIOMAS_WORLD_DIR || '/dados/world'
const hd = join(dir, 'hd')
const manifest = join(hd, 'manifest.json')
const maps = [
  ['cobble', 'cobblestone_pavement', 'Cobblestone Pavement', 'Charlotte Baglioni'],
  ['asphalt', 'asphalt_07', 'Asphalt 07', 'Charlotte Baglioni'],
  ['paving', 'floor_pavement', 'Floor Pavement', 'Charlotte Baglioni e Dario Barresi'],
  ['grass', 'leafy_grass', 'Leafy Grass', 'Charlotte Baglioni'],
]
const channels = [
  ['c', 'Diffuse', '84', '4:2:0'],
  ['n', 'nor_gl', '82', '4:4:4'],
  ['arm', 'arm', '82', '4:4:4'],
]
const hash = (algorithm, bytes) => createHash(algorithm).update(bytes).digest('hex')
const readManifest = () => {
  const data = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : {}
  return Array.isArray(data) ? { items: data } : data
}
async function fetchFile(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(90_000) })
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

mkdirSync(join(hd, 'tex'), { recursive: true })
const tmp = mkdtempSync(join(hd, '.ground-'))
try {
  const previous = new Map((readManifest().items || []).filter(x => x.kind === 'ground').map(x => [x.id, x]))
  const next = []
  for (const [zone, asset, title, author] of maps) {
    let files
    for (const [suffix, channel, quality, sampling] of channels) {
      const id = `ground-${zone}-${suffix}`
      const file = `hd/tex/${id}.jpg`
      const dst = join(dir, file)
      const known = previous.get(id)
      const sameFile = known?.file === file && known?.asset === asset && known?.resolution === '2k' && existsSync(dst)
        && hash('sha256', readFileSync(dst)) === known.sha256
      if (sameFile) {
        next.push(known)
        continue
      }
      files ??= JSON.parse(await fetchFile(`https://api.polyhaven.com/files/${asset}`))
      const remote = files[channel]?.['2k']?.jpg
      if (!remote?.url || !remote.md5) throw new Error(`Mapa 2K ausente: ${asset}/${channel}`)
      const original = await fetchFile(remote.url)
      if (hash('md5', original) !== remote.md5) throw new Error(`Download divergente: ${remote.url}`)
      const raw = join(tmp, 'raw.jpg')
      const packed = join(tmp, `${id}.jpg`)
      writeFileSync(raw, original)
      // Mantém as dimensões. Normal e ARM preservam os três canais sem subamostragem.
      execFileSync(process.env.HD_GROUND_CONVERT || 'convert',
        [raw, '-strip', '-sampling-factor', sampling, '-quality', quality, packed], { stdio: 'inherit' })
      const bytes = readFileSync(packed)
      next.push({
        id, kind: 'ground', file, asset, resolution: '2k', title, author, license: 'CC0-1.0',
        source: `https://polyhaven.com/a/${asset}`, download: remote.url, channel, bytes: bytes.length,
        sha256: hash('sha256', bytes),
      })
    }
  }
  const bytes = next.reduce((sum, item) => sum + item.bytes, 0)
  if (bytes > 15_000_000) throw new Error(`Mapas de chão acima de 15 MB: ${bytes} bytes`)
  const cur = readManifest()
  for (const item of next) {
    const packed = join(tmp, `${item.id}.jpg`)
    if (existsSync(packed)) renameSync(packed, join(dir, item.file))
  }
  const draft = join(tmp, 'manifest.json')
  writeFileSync(draft, JSON.stringify({ ...cur, items: [...(cur.items || []).filter(x => x.kind !== 'ground'), ...next] }, null, 1) + '\n')
  renameSync(draft, manifest)
  console.log(`${next.length} mapas de 2K, ${(bytes / 1e6).toFixed(2)} MB em ${join(hd, 'tex')}`)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
