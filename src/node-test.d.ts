// Tipos mínimos do Node para os testes que leem arquivos do repositório (fixtures e specs).
// O projeto não depende de @types/node; o app não usa nada disto.
declare module 'node:fs' {
  export function readFileSync(p: URL | string): Uint8Array
  export function readFileSync(p: URL | string, enc: 'utf8'): string
  export function readdirSync(p: URL | string): string[]
}
