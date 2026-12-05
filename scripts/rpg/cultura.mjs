// Node 24: valida, incorpora um lote curado ou sugere registros para pesquisa.
// Nenhum acesso à rede é necessário para validar/incorporar.
import { readFile, writeFile, rename, unlink } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { validarLote } from '../../src/lib/rpg/cultura/schema.ts'
import { WORLD_EVENTS } from '../../src/lib/rpg/calendar.ts'

// O Vite resolve o import sem extensão de routines.ts; no Node, resolvê-lo para
// o mesmo arquivo TS. Não manter uma segunda lista de lugares/eventos no script.
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './calendar' && context.parentURL?.endsWith('/rpg/routines.ts')) {
      return nextResolve('./calendar.ts', context)
    }
    return nextResolve(specifier, context)
  },
})
const { LUGARES } = await import('../../src/lib/rpg/routines.ts')
hook.deregister()

const catalogo = fileURLToPath(new URL('../../src/data/rpg/cultura/de-freiburg.json', import.meta.url))
const readJSON = async path => JSON.parse(await readFile(path, 'utf8'))
const validar = dados => validarLote(dados, new Set(Object.keys(LUGARES)), new Set(WORLD_EVENTS.map(e => e.id)))
const exigirValido = dados => {
  const erros = validar(dados)
  if (erros.length) throw new Error(erros.join('\n'))
}

function candidato({ idExterno, titulo, descricao, url, provedor, direitosInformados }) {
  return {
    idExterno, titulo, descricao, url, provedor, direitosInformados,
    classe: 'hipotese', certeza: 'baixa',
    nota: 'Candidato não curado. Conferir fonte institucional, cronologia, pertinência a Freiburg e direitos do registro original. Não incorporar diretamente.',
  }
}

async function consulta(url) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(20_000),
    headers: { Accept: 'application/json', 'User-Agent': 'Idiomas-Cultura/1.0 (curadoria manual de acervos públicos)' },
  }).catch(() => null)
  // Não imprimir a URL nem o erro bruto: a consulta Europeana leva a chave na query.
  if (!r?.ok) throw new Error('Serviço de descoberta indisponível' + (r ? ' (HTTP ' + r.status + ')' : ''))
  return r.json().catch(() => { throw new Error('Resposta de descoberta inválida') })
}

async function sugerir(provedor, termo) {
  if (provedor === 'wikidata') {
    const url = new URL('https://www.wikidata.org/w/api.php')
    url.search = new URLSearchParams({ action: 'wbsearchentities', format: 'json', language: 'de', search: termo, limit: '10' }).toString()
    const r = await consulta(url)
    if (!Array.isArray(r.search)) throw new Error('Resposta Wikidata sem resultados interpretáveis')
    return r.search.filter(x => /^Q\d+$/.test(x.id)).map(x => candidato({
      idExterno: x.id, titulo: x.label, descricao: x.description || '',
      url: 'https://www.wikidata.org/wiki/' + x.id, provedor,
      direitosInformados: null,
    }))
  }
  if (provedor === 'europeana') {
    const key = process.env.EUROPEANA_API_KEY
    if (!key) throw new Error('Defina EUROPEANA_API_KEY fora do repositório para consultar a Europeana.')
    const url = new URL('https://api.europeana.eu/record/v2/search.json')
    url.search = new URLSearchParams({ wskey: key, query: termo, rows: '10', profile: 'rich' }).toString()
    const r = await consulta(url)
    if (r.success !== true) throw new Error('A Europeana não aceitou a consulta')
    return (r.items || []).filter(x => typeof x.id === 'string' && x.id.startsWith('/')).map(x => candidato({
      idExterno: x.id, titulo: (x.title || []).join(' / '), descricao: (x.dcDescription || []).join(' / '),
      url: 'https://www.europeana.eu/item' + x.id, provedor, direitosInformados: x.rights || null,
    }))
  }
  throw new Error('Provedor desconhecido: use wikidata ou europeana.')
}

async function main() {
  const [acao = 'validar', ...args] = process.argv.slice(2)
  if (acao === 'validar') {
    if (args.length > 1) throw new Error('Uso: validar [arquivo.json]')
    const dados = await readJSON(args[0] || catalogo)
    exigirValido(dados)
    console.log(`Catálogo válido: ${dados.length} entradas.`)
    return
  }
  if (acao === 'incorporar' && args.length === 1) {
    const atuais = await readJSON(catalogo), lote = await readJSON(args[0])
    exigirValido(atuais)
    exigirValido(lote)
    if (lote.some(f => !f.id.startsWith('fato-fr-'))) throw new Error('Este catálogo exige IDs fato-fr-…')
    const unidos = [...atuais, ...lote]
    exigirValido(unidos) // inclui colisões: nunca sobrescreve/reclassifica um ID em silêncio
    const tmp = catalogo + '.tmp-' + process.pid
    try {
      await writeFile(tmp, JSON.stringify(unidos, null, 2) + '\n', { flag: 'wx' })
      await rename(tmp, catalogo)
    } finally {
      await unlink(tmp).catch(() => {})
    }
    console.log(`${lote.length} entradas incorporadas; total ${unidos.length}.`)
    return
  }
  if (acao === 'sugerir' && args.length >= 2) {
    console.log(JSON.stringify(await sugerir(args[0], args.slice(1).join(' ')), null, 2))
    return
  }
  throw new Error('Uso: cultura.mjs validar [arquivo.json] | incorporar lote.json | sugerir wikidata|europeana consulta')
}
main().catch(e => { console.error(e.message); process.exitCode = 1 })
