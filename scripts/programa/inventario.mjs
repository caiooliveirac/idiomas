// M1 / #371 — inventário local, sem relógio, git, rede ou dependências externas.
// node scripts/programa/inventario.mjs [--check]
// O JSON é a anotação humana; as caixas, IDs, relações e contagens vêm dos arquivos.
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join, resolve, isAbsolute, posix } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const OUTPUT = 'docs/evidencias/issue-366/inventario.md'
const INSIGHTS = 'docs/INSIGHTS-CHECKLIST.md'
const NOTES = 'scripts/programa/inventario-notas.json'
const STATE = 'docs/program-state.json'
const EMPTY = 'sem evidência'
const readJson = (root, file) => JSON.parse(readFileSync(join(root, file), 'utf8'))

// Os formatos usados nas specs são listas Markdown (inclusive aninhadas) e, no checklist
// de insights, tabelas cujo primeiro campo é a caixa. Menções de sintaxe no meio do
// texto, comentários HTML e código (fences ou indentado) não são tarefas.
export function scanCheckboxes(md) {
  const boxes = []
  const parents = []
  let fence = null
  let comment = false
  for (const [i, raw] of md.split(/\r?\n/).entries()) {
    let line = raw.replace(/^\t+/, tabs => ' '.repeat(tabs.length * 4))
    // Dentro de uma fence, comentários são código e não alteram o estado do parser.
    if (fence) {
      const close = line.match(/^\s*(`{3,}|~{3,})\s*$/)
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null
      continue
    }
    let visible = ''
    while (line) {
      const marker = comment ? '-->' : '<!--'
      const at = line.indexOf(marker)
      if (at < 0) {
        if (!comment) visible += line
        break
      }
      if (!comment) visible += line.slice(0, at)
      line = line.slice(at + marker.length)
      comment = !comment
    }
    if (!visible.trim()) continue
    const indent = visible.match(/^ */)[0].length
    while (parents.length && indent < parents.at(-1)) parents.pop()
    if (indent - (parents.at(-1) ?? 0) >= 4) continue // bloco indentado, não sublista
    line = visible.trimStart()
    const list = line.match(/^(?:[-*+]|\d+[.)]) +/)
    if (list) {
      parents.push(indent + list[0].length)
      line = line.slice(list[0].length)
    }
    const open = line.match(/^(`{3,}|~{3,})/)
    if (open) {
      fence = open[1]
      continue
    }
    const task = list && line.match(/^\[([ xX])\](?:\s+(.*)|$)/)
    const row = !list && line.match(/^\|\s*\[([ xX])\]\s*\|\s*(.*)$/)
    if (task) {
      const text = (task[2] ?? '').trim()
      boxes.push({ line: i + 1, closed: task[1] !== ' ', key: text, text })
    } else if (row) {
      const cells = row[2].split(/(?<!\\)\|/).map(s => s.trim())
      const key = cells[0]
      // Somente a primeira célula é identificador (I-nnn ou nome da base).
      boxes.push({ line: i + 1, closed: row[1] !== ' ', key, text: cells[1] ? `${key} — ${cells[1]}` : key })
    }
  }
  return boxes
}

export function validateProgram(program, root = ROOT) {
  if (!Array.isArray(program.workstreams)) throw new Error(`${STATE}: workstreams deve ser uma lista`)
  const ids = new Set()
  for (const w of program.workstreams) {
    if (typeof w.id !== 'string' || !w.id.trim()) throw new Error(`${STATE}: id ausente`)
    if (ids.has(w.id)) throw new Error(`${STATE}: id repetido: ${w.id}`)
    ids.add(w.id)
    if (typeof w.spec !== 'string' || !w.spec || isAbsolute(w.spec) || posix.normalize(w.spec) !== w.spec || w.spec.startsWith('../')) {
      throw new Error(`${STATE}: ${w.id}: spec inválida: ${w.spec}`)
    }
    if (!statSync(join(root, w.spec), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`${STATE}: ${w.id}: spec inexistente: ${w.spec}`)
    }
    if (!Array.isArray(w.depends)) throw new Error(`${STATE}: ${w.id}: depends deve ser uma lista`)
  }
  for (const w of program.workstreams) {
    for (const id of w.depends) {
      if (!ids.has(id)) throw new Error(`${STATE}: ${w.id}: dependência inexistente: ${id}`)
    }
  }
}

// Percorre Markdown recursivamente (inclusive futuras specs W24/ etc.); fontes
// .py/.ts/.json e imagens nas subpastas são código/fixtures, não checklists.
function markdownFiles(root, dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const path = posix.join(dir, entry.name)
    if (entry.isDirectory()) return markdownFiles(root, path)
    return entry.isFile() && /\.md$/i.test(entry.name) ? [path] : []
  }).sort()
}

function scanFile(root, file, section) {
  let md = readFileSync(join(root, file), 'utf8')
  // Se uma spec temporária for uma seção de um documento de várias missões, conta
  // só a seção registrada, não M2–M7. Mantém os números de linha para as provas.
  if (section) {
    const lines = md.split(/\r?\n/)
    const start = lines.indexOf('## ' + section)
    if (start === -1) throw new Error(`${file}: seção inexistente: ${section}`)
    const end = lines.findIndex((line, i) => i > start && /^#{1,2} /.test(line))
    md = '\n'.repeat(start) + lines.slice(start, end === -1 ? undefined : end).join('\n')
  }
  const boxes = scanCheckboxes(md)
  const open = boxes.filter(box => !box.closed)
  return { file, section, boxes, open, closed: boxes.length - open.length }
}

function link(path, label) {
  if (/^https:\/\//.test(path)) return `[${label}](${path})`
  const dest = posix.relative(posix.dirname(OUTPUT), path)
  return `[${label}](${dest})`
}
// Links de dentro da tarefa eram relativos à spec original, não ao inventário.
function rebaseLinks(text, source) {
  return text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (whole, label, target) => {
    if (/^[a-z]+:|^\//i.test(target)) return whole
    return link(target.startsWith('#') ? source + target : posix.join(posix.dirname(source), target), label)
  })
}
const cell = v => String(v ?? '').replaceAll('|', '\\|').replace(/\r?\n/g, ' ')
const table = (headers, rows) => [
  '| ' + headers.join(' | ') + ' |',
  '| ' + headers.map(() => '---').join(' | ') + ' |',
  ...rows.map(row => '| ' + row.map(cell).join(' | ') + ' |'),
  '',
].join('\n')
const delta = (n, before) => n > before ? '+' + (n - before) : String(n - before)

function proof(note, root) {
  return (note.proof ?? []).map(([label, path]) => {
    if (!/^https:\/\//.test(path) && !existsSync(join(root, path.split('#')[0]))) {
      throw new Error(`${NOTES}: referência de evidência inexistente: ${path}`)
    }
    return link(path, label)
  }).join(' · ') || EMPTY
}
function states(note) {
  return ['codigo', 'integrado', 'disponivel', 'uso'].map(k => note[k] || EMPTY)
}
function next(note) {
  if (!note.owner || !note.action || !/^\d{4}-\d{2}-\d{2}$/.test(note.date ?? '')) {
    throw new Error(`${NOTES}: anotação sem dono, ação ou data ISO: ${JSON.stringify(note)}`)
  }
  if (states(note).some(s => s !== EMPTY) && !note.proof?.length) {
    throw new Error(`${NOTES}: estado afirmado sem prova: ${note.action}`)
  }
  return [note.owner, `${note.date} — ${note.action}`]
}
function fallback(owner, date) {
  return { kind: 'a classificar', owner, date, action: 'bloqueado: nova pendência sem anotação; conferir escopo, evidência e encaminhamento' }
}
function noteFor(file, key, notes, owner, date) {
  // Chave = texto exato da tarefa (ou ID/nome da base na tabela), nunca número
  // de linha; inserir outra tarefa acima não desloca a prova de uma caixa.
  return notes.items[file]?.[key] ?? fallback(owner, date)
}
function wsFor(file, program) {
  // D-94: W24 usa um arquivo cujo prefixo histórico é W22. O registro explícito
  // vence o prefixo; subpastas novas Wnn/ pertencem ao Wnn, sem renumerar RPG.
  return program.workstreams.find(w => w.spec === file)?.id ??
    file.match(/^docs\/specs\/(W\d+)(?:[-/])/i)?.[1]
}
const byId = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0

export function generateInventory(root = ROOT) {
  const program = readJson(root, STATE)
  validateProgram(program, root)
  const notes = readJson(root, NOTES)
  const specs = markdownFiles(root, 'docs/specs').map(file => scanFile(root, file))
  const insights = scanFile(root, INSIGHTS)
  const extra = program.workstreams
    .filter(w => !specs.some(s => s.file === w.spec))
    .map(w => scanFile(root, w.spec, w.specSection))
  const files = [...specs, ...extra, insights]
  const all = files.flatMap(f => f.open.map(box => ({ ...box, file: f.file, ws: wsFor(f.file, program) })))
  const expected = new Set([...Object.keys(notes.workstreams), ...program.workstreams.map(w => w.id)])
  // W14 é lacuna explicitamente documentada, não um workstream fantasma
  // que serviria para satisfazer dependências. Se for atribuído no futuro,
  // a entrada verdadeira toma naturalmente o lugar da linha não aplicável.
  const streams = [...program.workstreams]
  for (const [id, note] of Object.entries(notes.gaps)) {
    if (!expected.has(id)) streams.push({ id, gap: note })
  }
  for (const id of Object.keys(notes.workstreams)) {
    if (!program.workstreams.some(w => w.id === id)) throw new Error(`${NOTES}: anotação de workstream sem registro: ${id}`)
  }
  const rows = streams.sort(byId).map(w => {
    if (w.gap) return [w.id, w.gap.title, '—', '—', '—', ...Array(4).fill('não se aplica'), proof(w.gap, root), ...next(w.gap)]
    const n = notes.workstreams[w.id] ?? fallback(notes.maintenance.owner, notes.maintenance.date)
    const own = files.filter(f => wsFor(f.file, program) === w.id)
    const counts = own.reduce((a, f) => a + f.open.length, 0)
    return [
      w.id, link(w.spec, w.title) + (w.specSection ? ' · ' + w.specSection : ''), w.depends.join(', ') || '—', counts, w.state + ' · next: ' + w.next,
      ...states(n), proof(n, root), ...next(n),
    ]
  })
  const classified = all.map(box => {
    const ws = notes.workstreams[box.ws] ?? notes.maintenance
    const n = noteFor(box.file, box.key, notes, ws.owner, ws.date)
    return { ...box, n }
  })
  const specOpen = specs.reduce((n, s) => n + s.open.length, 0)
  const specClosed = specs.reduce((n, s) => n + s.closed, 0)
  const countRows = [
    ...specs.map(s => [link(s.file, s.file), wsFor(s.file, program) || '—', s.open.length, s.closed,
      notes.baseline.specs[s.file] ?? 0, delta(s.open.length, notes.baseline.specs[s.file] ?? 0)]),
    ['**Specs (total)**', '', specOpen, specClosed, notes.baseline.specOpen, delta(specOpen, notes.baseline.specOpen)],
    [link(INSIGHTS, INSIGHTS), 'insights', insights.open.length, insights.closed, notes.baseline.insightOpen, delta(insights.open.length, notes.baseline.insightOpen)],
    ...extra.map(s => [link(s.file, s.file) + ' · ' + (s.section ?? 'arquivo inteiro') + ' (fora do total de specs)', wsFor(s.file, program), s.open.length, s.closed, '—', '—']),
  ]
  const countsByKind = {}
  for (const box of classified) {
    const k = box.n.kind
    if (!k) throw new Error(`${NOTES}: categoria ausente: ${box.file}: ${box.key}`)
    const tally = countsByKind[k] ??= [0, 0, 0]
    tally[box.file === INSIGHTS ? 1 : specs.some(s => s.file === box.file) ? 0 : 2]++
  }
  const itemHeaders = ['Origem / pendência', 'Tipo', 'Código', 'Integrado / fluxo', 'Disponível', 'Uso', 'Prova / referência', 'Dono', 'Próxima ação / data']
  const itemRows = entries => entries.map(b => [
    link(b.file + '#L' + b.line, (b.ws ?? 'insight') + ':' + b.line) + ' — ' + rebaseLinks(b.text, b.file),
    b.n.kind, ...states(b.n), proof(b.n, root), ...next(b.n),
  ])
  const physical = notes.physical.map(n => [n.title, ...states(n), proof(n, root), ...next(n), n.final])
  const changes = notes.corrections.map(n => [n.title, n.result, proof(n, root)])
  return [
    '# Inventário do programa · M1 / #366 · #371',
    '',
    '<!-- Gerado por scripts/programa/inventario.mjs; não editar. -->',
    '',
    `Base das anotações: ${notes.base}. Fonte: ${link(STATE, STATE)}, ${link(NOTES, NOTES)}, ${link('ROADMAP.md', 'ROADMAP')}, ${link('DECISIONS.md', 'D-07/D-100')}, ${link('FINDINGS.md', 'FINDINGS')} e evidências versionadas.`,
    '',
    'Regerar com `node scripts/programa/inventario.mjs`; conferir com `node scripts/programa/inventario.mjs --check` ou `npm run check`. Sem rede. Contagens são de caixas reais, não de bugs nem de progresso do aluno. Integração no git não prova fluxo; a coluna integrado explicita o alcance do teste, quando há. Disponível/uso só com prova específica (versões históricas são indicadas, nunca presumidas atuais). Caixa fechada pode ser rejeição D-07.',
    '',
    '## 1. Workstreams (D-100)',
    '',
    ...notes.context.map(s => '- ' + s),
    '',
    table(['WS', 'Spec / escopo', 'Depende de', 'Abertas na spec', 'Registro / next', 'Código', 'Integrado / fluxo', 'Disponível', 'Uso', 'Prova / referência', 'Dono', 'Próxima ação / data'], rows),
    '## 2. Contagem e diferença da fotografia #137',
    '',
    `Na fotografia ${notes.baseline.commit}: **${notes.baseline.specOpen}/${notes.baseline.insightOpen}** abertas (specs/insights). Na árvore atual: **${specOpen}/${insights.open.length}** (${delta(specOpen, notes.baseline.specOpen)}/${delta(insights.open.length, notes.baseline.insightOpen)}). Specs: ${specs.length} Markdown; ${specClosed} fechadas. Insights: ${insights.closed} fechadas. A seção provisória M1, se referenciada, é contabilizada à parte. As tabelas de insights incluem ideias e bases; o mesmo requisito pode aparecer em ambos os lugares, não somar como bugs.`,
    '',
    ...notes.baseline.explanation.map(s => '- ' + s),
    '',
    table(['Arquivo', 'WS', 'Abertas', 'Fechadas', 'Abertas na #137', 'Diferença'], countRows),
    '### Natureza das caixas ainda abertas',
    '',
    table(['Tipo', 'Specs', 'Insights', 'Spec provisória'], Object.entries(countsByKind).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([kind, ns]) => [kind, ...ns])),
    '### Reconciliação desta rodada (não são novos aceites de produto)',
    '',
    table(['Registro', 'Resultado / limite da prova', 'Evidência'], changes),
    '## 3. Cada caixa aberta das specs (e da referência provisória M1)',
    '',
    table(itemHeaders, itemRows(classified.filter(b => b.file !== INSIGHTS))),
    '## 4. Cada linha aberta do INSIGHTS-CHECKLIST',
    '',
    table(itemHeaders, itemRows(classified.filter(b => b.file === INSIGHTS))),
    '## 5. Conferências de última milha de #126 e #122 (além das caixas)',
    '',
    'Janelas do ROADMAP e M1–M6: operador/publicador até **09/01/2027**, primeiro teste do Caio até **23/01/2027**, verificação final até **27/02/2027**. Versão D-86, configuração e aparelho devem constar do laudo de cada execução. Chromium com emulação de viewport ou SwiftShader não é Android/iPhone físico; HTML offline ou capacidades simuladas do Artifact não são teste do Artifact real. Nenhuma publicação ou prova real foi feita por #371.',
    '',
    table(['Conferência', 'Código', 'Integrado / fluxo', 'Disponível', 'Uso', 'Prova existente (limite)', 'Dono', 'Próxima ação / data', 'Verificação final'], physical),
    '## 6. Prova negativa do portão',
    '',
    notes.failure.description,
    '',
    '```text',
    notes.failure.output,
    '```',
    '',
    notes.failure.restoration,
    '',
  ].join('\n')
}

export function checkInventory(root = ROOT) {
  const inventory = generateInventory(root)
  const path = join(root, OUTPUT)
  if (!statSync(path, { throwIfNoEntry: false })?.isFile() || !readFileSync(path).equals(Buffer.from(inventory))) {
    throw new Error(`${OUTPUT}: desatualizado; rode node scripts/programa/inventario.mjs e versione o resultado`)
  }
}

function main() {
  const args = process.argv.slice(2)
  if (args.length && (args.length !== 1 || args[0] !== '--check')) throw new Error('Uso: node scripts/programa/inventario.mjs [--check]')
  const path = join(ROOT, OUTPUT)
  if (args[0] === '--check') {
    checkInventory()
    console.log(`OK: ${OUTPUT} confere com as specs e o registro`)
  } else {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, generateInventory())
    console.log(`Gerado: ${OUTPUT}`)
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    main()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
