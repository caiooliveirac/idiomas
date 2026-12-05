// Auxiliar exclusivamente dos testes Vitest de #371. Isola a escrita em uma
// pasta temporária, sem ampliar os tipos do Node usados pelo app (nem @types/node).
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'

export function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), 'inventario-'))
  const put = (file, content) => {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
  const read = file => readFileSync(join(root, file), 'utf8')
  try {
    run(root, put, read)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
