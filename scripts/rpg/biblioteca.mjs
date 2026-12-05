#!/usr/bin/env node
// Node >=22.18 (strip types): usa exatamente o validador do app, sem rede.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { validarEntradas } from '../../src/lib/rpg/biblioteca/schema.ts'

const DIR = fileURLToPath(new URL('../../src/data/rpg/biblioteca/', import.meta.url))

export function lerCatalogo(dir = DIR) {
  return readdirSync(dir).filter(f => f.endsWith('.json')).sort().flatMap(f => {
    const dados = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    if (!Array.isArray(dados)) throw new Error(f + ': esperado array JSON de padrões')
    return dados
  })
}

function exigirValido(dados) {
  const erros = validarEntradas(dados)
  if (erros.length) throw new Error(erros.join('\n'))
}

/** Não mescla nem modifica as entradas; todo lote precisa passar junto do catálogo existente. */
export function prepararLote(catalogo, lote) {
  exigirValido(catalogo)
  exigirValido(lote)
  exigirValido([...catalogo, ...lote])
  return JSON.stringify(lote, null, 2) + '\n'
}

export function incorporarLote(arquivo, dir = DIR) {
  const catalogo = lerCatalogo(dir)
  const lote = JSON.parse(readFileSync(arquivo, 'utf8'))
  const conteudo = prepararLote(catalogo, lote)
  const hash = createHash('sha256').update(conteudo).digest('hex').slice(0, 16)
  const destino = join(dir, `lote-${hash}.json`)
  // Só após validar tudo. wx impede sobrescrever até em caso de colisão de hash.
  writeFileSync(destino, conteudo, { encoding: 'utf8', flag: 'wx' })
  return { destino, novos: lote.length, total: catalogo.length + lote.length }
}

function main(args) {
  if (args.length === 0) {
    const dados = lerCatalogo()
    exigirValido(dados)
    console.log(`Biblioteca válida: ${dados.length} padrões em ${readdirSync(DIR).filter(f => f.endsWith('.json')).length} arquivos.`)
  } else if (args.length === 2 && args[0] === '--lote') {
    const r = incorporarLote(args[1])
    console.log(`Incorporados ${r.novos} padrões em ${r.destino}; total ${r.total}.`)
  } else {
    throw new Error('Uso: node scripts/rpg/biblioteca.mjs [--lote arquivo.json]')
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)) }
  catch (e) { console.error('Biblioteca:', e.message); process.exitCode = 1 }
}
