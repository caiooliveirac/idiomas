// Contrato compartilhado entre o cliente e o gerador. URLs relativas são determinadas pelo hash.
export const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'
export const CC_BY = 'https://creativecommons.org/licenses/by/4.0/'
export const APACHE = 'https://www.apache.org/licenses/LICENSE-2.0'
export const MANIFEST_LIMIT = 16_384

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const HASH = /^[a-f0-9]{64}$/
const ART = { glb: 'model', ktx2: 'texture' }
const RUNTIME = { js: 'decoder', wasm: 'decoder', txt: 'license' }
const LICENSES = { 'CC0-1.0': CC0, 'CC-BY-4.0': CC_BY, 'Apache-2.0': APACHE }
const https = value => typeof value === 'string' && value.startsWith('https://') && URL.canParse(value)

export function selectEntries(manifest, variant) {
  return manifest.entries.filter(entry => variant === 'high' || entry.variant === 'light')
}

export function validateManifest(manifest, { regionId, lang, light, high }) {
  const fail = message => { throw new Error(`Manifesto regional: ${message}`) }
  if (!manifest || manifest.schema !== 1 || manifest.lang !== lang || !/^[a-z]{2}$/.test(lang) ||
    manifest.regionId !== regionId || !ID.test(regionId) || !HASH.test(manifest.revision) ||
    !Array.isArray(manifest.entries) || manifest.entries.length === 0 || manifest.entries.length > 24) fail('cabeçalho inválido')
  const entries = new Map()
  for (const entry of manifest.entries) {
    if (!entry || !ID.test(entry.id) || entries.has(entry.id) || !['light', 'high'].includes(entry.variant) ||
      !['shared', 'near'].includes(entry.lod) || !HASH.test(entry.sha256) ||
      !Number.isSafeInteger(entry.bytes) || entry.bytes <= 0 ||
      !Array.isArray(entry.dependencies) || new Set(entry.dependencies).size !== entry.dependencies.length ||
      ![entry.title, entry.author, entry.modifications].every(value => typeof value === 'string' && value.trim()) ||
      !https(entry.origin) || !https(entry.source) || !HASH.test(entry.sourceSha256) ||
      !Object.hasOwn(LICENSES, entry.license) || LICENSES[entry.license] !== entry.licenseUrl) fail('entrada ou crédito inválido')
    const type = Object.hasOwn(ART, entry.format) ? ART[entry.format] : Object.hasOwn(RUNTIME, entry.format) ? RUNTIME[entry.format] : null
    if (type !== entry.type || entry.file !== `${entry.id}.${entry.sha256}.${entry.format}` ||
      (type === 'decoder' || type === 'license' ? entry.license !== 'Apache-2.0' : entry.license === 'Apache-2.0')) fail(`arquivo inválido: ${entry.id}`)
    entries.set(entry.id, entry)
  }

  const visiting = new Set(), visited = new Set()
  function visit(entry) {
    if (visited.has(entry.id)) return
    if (visiting.has(entry.id)) fail(`ciclo de dependências: ${entry.id}`)
    visiting.add(entry.id)
    for (const dependency of entry.dependencies) {
      const target = entries.get(dependency)
      if (!target || (entry.variant === 'light' && target.variant !== 'light')) fail(`dependência inválida: ${entry.id}/${dependency}`)
      visit(target)
    }
    visiting.delete(entry.id)
    visited.add(entry.id)
  }
  for (const entry of entries.values()) visit(entry)
  for (const [variant, limit] of [['light', light], ['high', high]]) {
    const bytes = selectEntries(manifest, variant).reduce((sum, entry) => sum + entry.bytes, 0)
    if (bytes + new TextEncoder().encode(JSON.stringify(manifest)).length > limit) fail(`teto excedido no modo ${variant}`)
  }
  return manifest
}
