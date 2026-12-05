// D-100 (#371): mesmo inventário local e determinístico usado pelo operador e pelo CI.
// Somente teste nesta pasta; nenhum código do produto depende do script.
import { describe, it, expect } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import {
  scanCheckboxes, validateProgram, generateInventory, checkInventory,
} from '../../scripts/programa/inventario.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))

function fixture(run: (root: string, put: (file: string, content: string) => void) => void) {
  const root = mkdtempSync(join(tmpdir(), 'inventario-'))
  const put = (file: string, content: string) => {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
  try {
    run(root, put)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const first = { id: 'W01', title: 'Primeiro', state: 'em andamento', next: 'verificar', spec: 'docs/specs/W01-eventos.md', depends: [] }
const second = { id: 'W02', title: 'Segundo', state: 'em andamento', next: 'verificar', spec: 'docs/specs/W02-agenda.md', depends: ['W01'] }

const minimalNotes = {
  base: 'fixture', context: [], baseline: { commit: 'fixture', specOpen: 1, insightOpen: 1, specs: {}, explanation: [] },
  gaps: {}, maintenance: { owner: 'coordenador', date: '2026-12-19' },
  workstreams: {}, items: {}, physical: [], corrections: [],
  failure: { description: 'fixture', output: 'fixture', restoration: 'fixture' },
}

describe('program-state e inventário do programa (D-100)', () => {
  it('valida a árvore real e o inventário versionado byte a byte', () => {
    // Se algum id/spec/dependência estiver incorreto ou o relatório defasado, falha
    // no npm run check sem sobrescrever o relatório e sem acessar a rede.
    expect(() => checkInventory(ROOT)).not.toThrow()
  })

  it('rejeita spec inexistente mesmo com outras specs válidas', () => fixture((root, put) => {
    put(first.spec, '# W01\n')
    expect(() => validateProgram({ workstreams: [first, second] }, root)).toThrow('W02: spec inexistente: docs/specs/W02-agenda.md')
  }))

  it('rejeita dependência inexistente e aceita referência adiante', () => fixture((root, put) => {
    put(first.spec, '# W01\n')
    put(second.spec, '# W02\n')
    expect(() => validateProgram({ workstreams: [second, first] }, root)).not.toThrow()
    expect(() => validateProgram({ workstreams: [first, { ...second, depends: ['W99'] }] }, root)).toThrow('W02: dependência inexistente: W99')
  }))

  it('rejeita id repetido, mesmo com specs distintas', () => fixture((root, put) => {
    put(first.spec, '# W01\n')
    put(second.spec, '# W02\n')
    expect(() => validateProgram({ workstreams: [first, { ...second, id: first.id }] }, root)).toThrow('id repetido: W01')
  }))

  it('conta listas, sublistas e primeira coluna de tabelas; ignora código e exemplos', () => {
    const boxes = scanCheckboxes([
      '# Spec', 'Menção a `- [ ]` e [x] no texto.',
      '    - [ ] código indentado',
      '- [ ] tarefa', '  - [x] subtarefa', '', '        - [ ] código na sublista',
      '1. [X] tarefa numerada', '* [ ] outra', '+ [ ] mais',
      '````md', '- [ ] exemplo', '```', '- [x] ainda dentro da fence', '````',
      '~~~', '| [ ] | exemplo | sem contar |', '~~~',
      '- ```md', '  - [ ] exemplo em lista', '  ```',
      '<!--', '- [ ] exemplo comentado', '-->',
      '| ✓ | ID | Descrição |', '|---|---|---|', '| [ ] | I-01 | ideia |',
      '| [x] | Base | dado |', '| outro | [ ] | não é caixa da tabela |',
      '- [ ] fim',
    ].join('\n'))
    expect(boxes.map(b => [b.key, b.closed])).toEqual([
      ['tarefa', false], ['subtarefa', true], ['tarefa numerada', true],
      ['outra', false], ['mais', false], ['I-01', false], ['Base', true], ['fim', false],
    ])
  })

  it('inclui subpastas Markdown; alteração de caixa invalida o arquivo salvo, sem regravar', () => fixture((root, put) => {
    const result = 'docs/evidencias/issue-366/inventario.md'
    put(first.spec, '# W01\n- [x] pronto\n')
    put('docs/specs/W01/fatia.md', '- [ ] subpasta\n')
    put('docs/specs/W01/fixture.json', '{"exemplo":"- [ ] não é uma spec"}')
    put('docs/INSIGHTS-CHECKLIST.md', '| [ ] | I-01 | ideia |\n')
    put('docs/program-state.json', JSON.stringify({ workstreams: [first] }))
    put('scripts/programa/inventario-notas.json', JSON.stringify(minimalNotes))
    const generated = generateInventory(root)
    expect(generated).toContain('**Specs (total)** |  | 1 | 1')
    expect(generated).toContain('subpasta')
    expect(generated).not.toContain('fixture.json')
    expect(generated).toContain('bloqueado: nova pendência sem anotação')
    expect(generated).toContain('coordenador')
    put(result, generated)
    expect(() => checkInventory(root)).not.toThrow()
    put('docs/specs/W01/fatia.md', '- [ ] outra\n')
    expect(() => checkInventory(root)).toThrow('inventario.md: desatualizado') // mesmo total, texto mudou
    put('docs/specs/W01/fatia.md', '- [ ] subpasta\n- [ ] nova\n')
    expect(() => checkInventory(root)).toThrow('inventario.md: desatualizado')
    expect(readFileSync(join(root, result), 'utf8')).toBe(generated)
  }))

  it('atribui W24 pelo registro e conta separadamente a seção provisória M1', () => fixture((root, put) => {
    const connected = { ...first, id: 'W24', spec: 'docs/specs/W22-mundo-conectado.md' }
    const pwa = { ...first, id: 'W22', spec: 'docs/specs/W22-pwa.md' }
    const gate = { ...first, id: 'W26', spec: 'docs/missoes-propostas.md', specSection: 'M1 — Gate' }
    put(connected.spec, '- [ ] travessia\n')
    put(pwa.spec, '- [x] offline\n')
    put('docs/specs/W24/contratos.md', '- [ ] contrato\n')
    put(gate.spec, '## M1 — Gate\n- [ ] conferir\n## M2 — Sync\n- [ ] outra missão\n')
    put('docs/INSIGHTS-CHECKLIST.md', '')
    put('docs/program-state.json', JSON.stringify({ workstreams: [connected, pwa, gate] }))
    put('scripts/programa/inventario-notas.json', JSON.stringify(minimalNotes))
    const generated = generateInventory(root)
    expect(generated).toContain('specs/W22-mundo-conectado.md) | W24 | 1 | 0')
    expect(generated).toContain('**Specs (total)** |  | 2 | 1')
    expect(generated).toContain('— conferir')
    expect(generated).not.toContain('— outra missão')
    expect(generated).toContain('fora do total de specs) | W26 | 1 | 0')
  }))
})
