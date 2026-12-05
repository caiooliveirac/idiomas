# W24 · Simulação de O mapa da feirante

Issue #228, parte r8t2 da #168. O validador aprovou A0 e B1 com **257 estados-base cada**. As quatro rotas, executadas nas duas faixas, chegaram ao final em Freiburg com o mapa montado. Duas ausências na banca ou a remoção forçada do fragmento oeste deixaram os ensaios sem continuação. Uma quest escrita para o teste confirmou que o validador detecta um softlock alcançável mesmo quando outra rota termina.

O motor foi executado de `a0f5e6caf860a6dc9cfc14f1d8c3943f0bb2226e`, a revisão de `origin/main` disponível durante o ensaio. A branch da issue parte de `mission/168`, que ainda não contém `src/lib/rpg/`. O script extrai a revisão para um diretório temporário e importa os módulos dali. A casa é Freiburg (`de-altstadt`) e o destino é Saint-Claire (`fr-saint-claire`). Os critérios e as mudanças M-xx vêm da r8t1. [Contratos do núcleo](contratos-nucleo-rpg.md) · [Saída bruta da simulação](../../evidencias/issue-228/validacao.json)

## Validação e comparação A0 × B1

```json
{
  "A0": { "ok": true, "erros": [], "estados": 257 },
  "B1": { "ok": true, "erros": [], "estados": 257 }
}
```

A comparação profunda removeu somente `desafio.alvo` das duas definições. Os demais campos ficaram idênticos, incluindo **9 nós**, **30 passagens**, requisitos, pistas, custos, recompensas, checkpoints, regiões e finais. Há **21 alvos** diferentes. As falas, opções e glosas de cada faixa vêm de `pilotLines.ts`. [QuestDef A0](fixtures/piloto-mapa/quest-a0.json) · [QuestDef B1](fixtures/piloto-mapa/quest-b1.json)

`estados` conta a busca a partir do inventário vazio no cenário-base. Nessa busca há transições de restauração e abandono. A busca de falhas reavalia os estados-base não finais com cada NPC ausente isoladamente ou com a perda de uma unidade de um item desprotegido. O relatório agrega os erros dessas buscas à saída, e a contagem continua sendo a da base. A escolha de variante, os níveis de ajuda efetivamente usados e o histórico pedagógico ficam fora da chave da busca.

## Percursos completos

Cada linha foi executada em A0 e B1. O inventário final inclui sempre `notiz-fr: 1` e `karte-breisgau: 1`. As três peças foram consumidas em `montar`. Os saldos abaixo são os do conteúdo executado. As contagens mostram **independente / assistida** em cada língua. Cada fixture registra os IDs na ordem aplicada, o inventário com seus recibos e cada evidência com o alvo da faixa.

| Sul / oeste | Passagens por faixa | Euro / morangos no fim | `de` | `fr` | Fixture |
|---|---:|---:|---:|---:|---|
| Troca / troca | 9 | 0 / 0 | 1 / 1 | 1 / 1 | [Troca](fixtures/piloto-mapa/percurso-troca.json) |
| Compra / Théo | 9 | 2 / 2 | 2 / 1 | 1 / 1 | [Compra](fixtures/piloto-mapa/percurso-compra.json) |
| Favor / receita | 9 | 0 / 2 | 1 / 1 | 2 / 1 | [Favor](fixtures/piloto-mapa/percurso-favor.json) |
| Aviso e caixa / Théo | 9 | 0 / 2 | 1 / 1 | 1 / 1 | [Descoberta](fixtures/piloto-mapa/percurso-descoberta.json) |

`bilhete` rende evidência `fr:ler` ainda em Freiburg. `bilhete-ajuda` revela o endereço e conclui a passagem com evidência nula. `fundkiste` e `troca-ouest` também avançam sem evidência. As classificações são as de `Run.evidencias` produzidas por `step`. O script seleciona passagens diretamente, sem medir acerto, fala produzida, retenção ou emissão ao W01.

## Matriz de falhas

**Provado pelo núcleo** vale para a condição que `validate` explora. **Contornável, mas o núcleo não verifica** indica um caminho executado, com a lacuna indicada na mesma linha. **Não modelado** indica uma falha fora dos cenários de `validate`, para a qual o ensaio não demonstrou a recuperação esperada. Nos JSON, `resultadoEsperado` descreve o critério de aceitação, inclusive quando a implementação ainda fica aquém dele.

| Falha | Resultado observado | Veredito | Mudança |
|---|---|---|---|
| NPC ausente, um por vez | A busca aprovou as ausências individuais. Um percurso também terminou com feirante, antiquário e padeira ausentes, usando vizinho, caixa e Théo. | provado pelo núcleo | — |
| NPC ausente, duas bancas juntas | `Ctx.ausentes` aceita a combinação e as quatro opções em `markt` ficaram bloqueadas. Restaurar e abandonar deixaram o jogador em `markt`. A busca exercita uma ausência por vez. [NPC ausente](fixtures/piloto-mapa/falha-npc-ausente.json) | não modelado | M-09, M-12 |
| Item perdido, uma unidade desprotegida | Perder o último morango na padaria bloqueou `troca-ouest`. A receita assistida entregou o fragmento e a montagem terminou. O validador explora perdas unitárias. | provado pelo núcleo | — |
| Item perdido, fragmento protegido removido à força | Venda e descarte foram recusados. Com a remoção injetada por `applyOp` de tipo `usar`, a volta funcionou e a montagem falhou. Recomeçar e repetir a obtenção conservou o recibo e a peça continuou ausente. [Item perdido](fixtures/piloto-mapa/falha-item-perdido.json) | não modelado | M-02, M-06, M-12 |
| Saldo | Zerar os 8 euros do salário bloqueou a compra sem débito nem entrega. O favor permitiu concluir com saldo zero. A busca parte de bolsa vazia e só injeta perdas unitárias nos estados já explorados. [Saldo](fixtures/piloto-mapa/falha-saldo.json) | contornável, mas o núcleo não verifica | M-02, M-12 |
| Desconexão | Com o armazenamento local simulado, a perda da gravação da quest deixou o débito salvo; repetir a compra avançou sem novo débito e emitiu evidência. Com a gravação do inventário rejeitada, a quest avançou sem a peça sul e a montagem falhou. O motor não representa os cortes entre gravações ou o W01. [Desconexão](fixtures/piloto-mapa/falha-desconexao.json) | não modelado | M-06, M-11, M-12 |
| Resposta inesperada | Enviar o distrator textual como ID foi recusado por ação indisponível. Enviar o ID `ouvir-pedido` sem uma resposta avançou e gerou evidência independente. O feedback do distrator existe no conteúdo. [Resposta inesperada](fixtures/piloto-mapa/falha-resposta-inesperada.json) | não modelado | M-05, M-07, M-08, M-12 |
| Dificuldade linguística, inclusive A0 absoluto | Sem perfil ou histórico, `levelFor` escolheu A0. Perfis mistos resolveram a faixa da fala por língua, inclusive francês A0 com alemão B1 e francês C1 limitado à variante B1. As três execuções guiadas montaram o mapa. No perfil misto, o alvo de `Evidence` acompanha a definição escolhida pelo alemão, mesmo quando a fala francesa usa outra faixa. [Dificuldade linguística](fixtures/piloto-mapa/falha-dificuldade-linguistica.json) | contornável, mas o núcleo não verifica | M-05, M-07, M-08, M-12 |
| Viagem sem volta | `padaria-sair → voltar-cedo` levou a Freiburg a saldo zero e sem a peça oeste, com a padeira ausente. Uma quest de teste sem volta declarada passou porque abandonar recolocou a partida em casa. A disponibilidade do portal não é entrada do motor. [Viagem sem volta](fixtures/piloto-mapa/falha-viagem-sem-volta.json) | contornável, mas o núcleo não verifica | M-06, M-09, M-11, M-12 |
| Restart | A recarga local preservou estado na padaria e no fim. Restaurar levou à praça francesa; abandonar voltou para `markt` com bolsa e fatos, sem passagem de retorno. Os dois comandos preservaram o final concluído. A busca não recarrega o save nem troca a versão da definição. [Restart](fixtures/piloto-mapa/falha-restart.json) | contornável, mas o núcleo não verifica | M-04, M-06, M-11, M-12 |
| Duplicação e idempotência | O replay após recarga manteve 8 euros e acrescentou uma evidência. `applyOp` aceitou um pedido divergente como repetido. A versão 2 pagou novamente o trabalho, chegando a 16 euros. Repetir `montar` preservou a bolsa. O teto do validador cobre as chaves declaradas na versão em uso. [Duplicação e idempotência](fixtures/piloto-mapa/falha-duplicacao-idempotencia.json) | contornável, mas o núcleo não verifica | M-02, M-03, M-04, M-08, M-11, M-12 |
| Fallback offline e texto | O roteiro A0 com falas e glosas locais completou a montagem a saldo zero, com `fetch` bloqueado e zero chamadas registradas. As passagens assistidas de escuta ainda produziram modalidade `ouvir`; o motor não recebe a modalidade usada no fallback. [Fallback offline e texto](fixtures/piloto-mapa/falha-fallback-offline-texto.json) | contornável, mas o núcleo não verifica | M-07, M-08, M-09, M-12 |

As ausências foram passadas em `Ctx.ausentes`. Na Aventura da revisão citada, as chamadas de `options` e `step` omitem esse contexto. O ensaio de desconexão injetou falha de gravação por documento, chamou os adaptadores reais e drenou a fila de escrita para obter recargas reproduzíveis. Voz, IA, navegação 3D, duas abas, persistência no host, W01 e playtest ficaram fora da execução.

## Contraexemplos

A `QuestDef` escrita à mão tem uma saída válida, `pegar-peca → entregar`. Na outra saída, `gastar-peca` consome o item protegido e grava um checkpoint cujo requisito é a própria peça. Restaurar fica no checkpoint. Abandonar volta ao início com o recibo de `pegar-peca`; repetir a obtenção avança sem repor a peça. O validador explorou a definição e devolveu `ok: false`, `estados: 7` e o erro abaixo. [Definição e traços do softlock](fixtures/piloto-mapa/contraexemplo-softlock.json)

```text
softlock: sem caminho até o final a partir de preso, inicio, escolha
```

A outra definição escrita à mão tem uma visita à França sem aresta de volta. Em `fora`, só há a opção `aguardar`. O validador devolveu `{ "ok": true, "erros": [], "estados": 3 }` porque `abandonar` recoloca a partida no nó inicial, que tem uma saída para o final em casa. [Definição e traço da viagem](fixtures/piloto-mapa/falha-viagem-sem-volta.json)

## Verificação da entrega

O script abaixo foi executado fora do checkout. Os 18 JSON regenerados e a saída do validador coincidiram byte a byte com a entrega. A conferência também confirmou os 20 links locais e os dez tipos de falha.

`VITEST_MAX_WORKERS=1 npm run check` reproduziu o timeout dos 600 ditados em japonês em `src/lib/events.test.ts`. O Vitest marcou 5.088 ms para o teste, que tem o limite padrão de 5 s. Com `--testTimeout=30000`, os ditados passaram e dois testes com limite próprio de 30 s falharam por timeout. O lote de 1.200 eventos levou 30.774 ms e o teste dos 25 léxicos levou 31.023 ms.

A verificação completa passou com um worker, limite geral de 30 s e até duas retentativas restritas a erros de timeout. Os parâmetros valeram apenas para a execução local.

```sh
VITEST_MAX_WORKERS=1 npm run check -- --testTimeout=30000 \
  --retry.count=2 --retry.condition='Test timed out in' && npm run build
```

O TypeScript e o lint passaram. O Vitest registrou `78 passed (78)` arquivos e `971 passed | 3 skipped (974)` testes em 194,18 s. O Vite concluiu em 11,74 s e o build local gerou `dist/artifact.html` com 7615 KB.

## Reprodução

Da raiz do checkout com a revisão Git indicada, Python 3 e Node 24.23.0, execute o bloco abaixo. Ele extrai o script deste documento, gera os JSON sob `REPO_OUTPUT` (a raiz do checkout por padrão) e imprime a medição.

```bash
python3 - <<'PY'
from os import environ
from pathlib import Path
from subprocess import check_output, run
from tempfile import TemporaryDirectory

ref = 'a0f5e6caf860a6dc9cfc14f1d8c3943f0bb2226e'
doc = Path('docs/specs/W24/simulacao-cadeia-piloto.md').read_text(encoding='utf-8')
script = doc.split('\n```typescript\n', 1)[1].split('\n```', 1)[0]
with TemporaryDirectory(prefix='idiomas-228-') as temp:
    arquivo = check_output(['git', 'archive', ref, 'src/lib/rpg', 'src/lib/store.ts', 'package.json'])
    run(['tar', '-x', '-C', temp], input=arquivo, check=True)
    arquivo_script = Path(temp, 'simular.mts')
    arquivo_script.write_text(script + '\n', encoding='utf-8')
    env = dict(environ, BASE_RPG=ref, REPO_OUTPUT=environ.get('REPO_OUTPUT', str(Path.cwd())))
    run(['node', str(arquivo_script)], check=True, env=env)
PY
```

```typescript
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { dirname, resolve } from 'node:path'
import type { Inventory, Op } from './src/lib/rpg/items.ts'
import type { Ctx, QuestDef, Run } from './src/lib/rpg/quest.ts'

registerHooks({
  resolve(id, ctx, next) {
    if (id.startsWith('./') || id.startsWith('../')) {
      const ts = new URL(id + '.ts', ctx.parentURL)
      if (existsSync(ts)) return next(ts.href, ctx)
    }
    return next(id, ctx)
  },
})

let chamadasFetch = 0
globalThis.fetch = async () => {
  chamadasFetch++
  throw new Error('rede indisponível no ensaio')
}

const { applyOp, count, emptyInventory } = await import('./src/lib/rpg/items.ts')
const { montar, progress } = await import('./src/lib/rpg/collections.ts')
const { pilotQuest, PILOT_CATALOG: cat, MAP_COLLECTION } = await import('./src/lib/rpg/pilot.ts')
const { start, step, options, nodeOf, ajuda, restaurar, abandonar } = await import('./src/lib/rpg/quest.ts')
const { levelFor, levelForCefr, lineFor, shuffled } = await import('./src/lib/rpg/pilotLines.ts')
const { INV_PATH, questPath, loadAdventure, saveAdventure } = await import('./src/lib/rpg/save.ts')
const { flushDelayed, idle } = await import('./src/lib/store.ts')
const { validate } = await import('./src/lib/rpg/validate.ts')

const raiz = process.env.REPO_OUTPUT
const revisao = process.env.BASE_RPG
assert(raiz && revisao)
function json(caminho: string, valor: unknown) {
  const destino = resolve(raiz!, caminho)
  mkdirSync(dirname(destino), { recursive: true })
  writeFileSync(destino, JSON.stringify(valor, null, 2) + '\n')
}
const pasta = 'docs/specs/W24/fixtures/piloto-mapa'
const fixture = (nome: string, valor: unknown) => json(pasta + '/' + nome + '.json', valor)
const defs = { A0: pilotQuest('A0'), B1: pilotQuest('B1') }
const a0 = defs.A0
const b1 = defs.B1

type Estado = { run: Run; inv: Inventory }
const novo = (def: QuestDef): Estado => ({ run: start(def), inv: emptyInventory() })
const estadoEm = (def: QuestDef, estado: Estado) => ({
  regiao: nodeOf(def, estado.run.no).regiao, run: estado.run, inv: estado.inv,
})
function evidencias({ run }: Estado) {
  const contar = (lingua: string, tipo: string) =>
    run.evidencias.filter(e => e.lingua === lingua && e.tipo === tipo).length
  return {
    de: { independente: contar('de', 'independente'), assistida: contar('de', 'assistida') },
    fr: { independente: contar('fr', 'independente'), assistida: contar('fr', 'assistida') },
  }
}

class Ensaio {
  readonly estadoInicial: Estado
  readonly passagensAplicadas: string[] = []
  readonly acoes: object[] = []
  readonly def: QuestDef
  readonly contexto: Ctx
  estado: Estado

  constructor(def: QuestDef, estado = novo(def), contexto: Ctx = {}) {
    this.def = def
    this.contexto = contexto
    this.estadoInicial = this.estado = estado
  }

  passo(id: string, sucesso = true) {
    const { run, inv } = this.estado
    const r = step(this.def, cat, run, inv, id, this.contexto)
    assert.equal(r.ok, sucesso, id + (r.ok ? '' : ': ' + r.motivo))
    if (r.ok) {
      this.passagensAplicadas.push(id)
      this.acoes.push({ passagem: id, ok: true, no: r.run.no, evidencia: r.evidencia })
    } else {
      assert.equal(r.run, run)
      assert.equal(r.inv, inv)
      this.acoes.push({ passagem: id, ok: false, no: r.run.no, motivo: r.motivo })
    }
    this.estado = { run: r.run, inv: r.inv }
    return r
  }

  seguir(...ids: string[]) {
    for (const id of ids) this.passo(id)
    return this.estado
  }

  operar(op: Op, sucesso = true) {
    const r = applyOp(this.estado.inv, op, cat)
    assert.equal(r.ok, sucesso)
    this.estado = { run: this.estado.run, inv: r.inv }
    this.acoes.push({ operacao: op, resultado: r })
    return r
  }

  reiniciar(comando: 'restaurar' | 'abandonar') {
    const { run, inv } = this.estado
    const proximo = comando === 'restaurar' ? restaurar(run) : abandonar(this.def, run)
    this.estado = { run: proximo, inv }
    this.acoes.push({ comando, de: run.no, para: proximo.no })
  }

  opcoes() {
    return options(this.def, this.estado.run, this.estado.inv, this.contexto)
      .map(({ edge, bloqueio }) => ({ id: edge.id, bloqueio }))
  }

  concluiu() {
    assert(this.estado.run.terminada)
    assert.equal(nodeOf(this.def, this.estado.run.no).regiao, this.def.casa)
    assert.equal(count(this.estado.inv, MAP_COLLECTION.produto), 1)
  }

  resultado(esperado: string, detalhes: object = {}) {
    return {
      contexto: this.contexto, estadoInicial: estadoEm(this.def, this.estadoInicial),
      passagensAplicadas: this.passagensAplicadas, acoes: this.acoes,
      resultadoObtido: {
        estadoFinal: estadoEm(this.def, this.estado),
        evidenciasPorLingua: evidencias(this.estado), ...detalhes,
      },
      resultadoEsperado: esperado,
    }
  }
}

const relatorios = { A0: validate(a0, cat), B1: validate(b1, cat) }
assert(relatorios.A0.ok && relatorios.B1.ok)
assert.deepEqual(relatorios.A0, relatorios.B1)

function semAlvo(def: QuestDef) {
  const copia = structuredClone(def)
  for (const no of copia.nos) for (const e of no.saidas)
    if (e.desafio) delete e.desafio.alvo
  return copia
}
assert.deepEqual(semAlvo(a0), semAlvo(b1))
const alvosDiferentes = a0.nos.flatMap((no, i) => no.saidas
  .filter((e, j) => e.desafio?.alvo !== b1.nos[i].saidas[j].desafio?.alvo)
  .map(e => e.id))
assert(alvosDiferentes.length > 0)
fixture('quest-a0', a0)
fixture('quest-b1', b1)

const ida = ['bilhete', 'viajar-fr']
const fim = ['volta', 'montar']
const oestePeloTheo = [...ida, 'theo-ajuda', ...fim]
const viaFavor = ['ouvir-pedido', 'ir-antiquario', 'favor-sued']
const rotas = [
  { id: 'troca', ids: ['ouvir-pedido', 'ir-antiquario', 'troca-sued-ajuda', ...ida,
    'laurent-ajuda', 'troca-ouest', ...fim], euro: 0, morangos: 0 },
  { id: 'compra', ids: ['ouvir-pedido-ajuda', 'banca', 'ir-antiquario', 'compra-sued',
    ...oestePeloTheo], euro: 2, morangos: 2 },
  { id: 'favor', ids: ['ouvir-pedido-ajuda', 'ir-antiquario', 'favor-sued', ...ida,
    'laurent', 'receita-ajuda', ...fim], euro: 0, morangos: 2 },
  { id: 'descoberta', ids: ['vizinho', 'ir-antiquario', 'aviso-ajuda', 'fundkiste',
    ...oestePeloTheo], euro: 0, morangos: 2 },
]
const resumoRotas = []
for (const { id, ids, euro, morangos } of rotas) {
  const percursos = []
  for (const [faixa, def] of Object.entries(defs)) {
    const t = new Ensaio(def)
    t.seguir(...ids)
    t.concluiu()
    assert.equal(count(t.estado.inv, 'euro'), euro)
    assert.equal(count(t.estado.inv, 'erdbeeren'), morangos)
    const colecao = progress(t.estado.inv, MAP_COLLECTION)
    assert(colecao.completa)
    assert(MAP_COLLECTION.pecas.every(p => count(t.estado.inv, p.item) === 0))
    const contagens = evidencias(t.estado)
    assert(Object.values(contagens).every(c => c.independente > 0 && c.assistida > 0))
    percursos.push({ faixa, passagensAplicadas: t.passagensAplicadas,
      estadoFinal: estadoEm(def, t.estado), colecao, evidenciasPorLingua: contagens })
    resumoRotas.push({ rota: id, faixa, passagens: t.passagensAplicadas.length,
      inventarioFinal: t.estado.inv.items, evidenciasPorLingua: contagens })
  }
  assert.deepEqual(percursos[0].estadoFinal.inv, percursos[1].estadoFinal.inv)
  assert.deepEqual(percursos[0].evidenciasPorLingua, percursos[1].evidenciasPorLingua)
  fixture('percurso-' + id, { percursos })
}

const ausentes = ['frau-yilmaz', 'herr-brandt', 'mme-laurent']
const substitutos = new Ensaio(b1, novo(b1), { ausentes })
substitutos.passo('ouvir-pedido', false)
substitutos.seguir(...rotas[3].ids.slice(0, 2))
substitutos.passo('favor-sued', false)
substitutos.seguir(...rotas[3].ids.slice(2, 6))
substitutos.passo('laurent', false)
substitutos.seguir(...rotas[3].ids.slice(6))
substitutos.concluiu()
const semBancas = new Ensaio(b1, novo(b1), { ausentes: ['frau-yilmaz', 'herr-meier'] })
const opcoesSemBancas = semBancas.opcoes()
assert(opcoesSemBancas.every(o => o.bloqueio))
for (const o of opcoesSemBancas) semBancas.passo(o.id, false)
semBancas.reiniciar('restaurar')
semBancas.reiniciar('abandonar')
fixture('falha-npc-ausente', { casos: [
  substitutos.resultado('Substitutos na feira e na França, aviso no antiquário e montagem em casa.'),
  semBancas.resultado('Passagem de contingência com as duas bancas indisponíveis.',
    { opcoes: opcoesSemBancas, bloqueadoEnquantoAmbosAusentes: semBancas.opcoes().every(o => o.bloqueio) }),
] })

const naPadaria = new Ensaio(b1).seguir('ouvir-pedido', 'ir-antiquario', 'troca-sued', ...ida, 'laurent')
const semMorango = new Ensaio(b1, naPadaria)
semMorango.operar({ id: 'ensaio:perder-morango', kind: 'descartar', remove: { erdbeeren: 1 } })
semMorango.passo('troca-ouest', false)
semMorango.seguir('receita-ajuda', ...fim)
semMorango.concluiu()
const naFrancaComPeca = new Ensaio(b1).seguir(...viaFavor, ...ida, 'theo')
const semPeca = new Ensaio(b1, naFrancaComPeca)
for (const kind of ['descartar', 'vender'] as const)
  semPeca.operar({ id: 'ensaio:' + kind, kind, remove: { 'carte-ouest': 1 } }, false)
semPeca.operar({ id: 'ensaio:perda-forcada', kind: 'usar', remove: { 'carte-ouest': 1 } })
semPeca.passo('volta')
semPeca.passo('montar', false)
semPeca.reiniciar('abandonar')
semPeca.seguir(...viaFavor, ...ida, 'theo', 'volta')
semPeca.passo('montar', false)
assert.equal(count(semPeca.estado.inv, 'carte-ouest'), 0)
fixture('falha-item-perdido', { casos: [
  semMorango.resultado('A troca falha, a receita rende a peça e a coleção é montada.'),
  semPeca.resultado('Proteger da perda voluntária e, se a peça faltar com recibo, repor uma vez ou dar resolução equivalente.'),
] })

const comSalario = new Ensaio(b1).seguir('ouvir-pedido', 'banca', 'ir-antiquario')
const saldo = new Ensaio(b1, comSalario)
saldo.operar({ id: 'ensaio:zerar-saldo', kind: 'usar',
  remove: { euro: count(comSalario.inv, 'euro') } })
const opcoesSemSaldo = saldo.opcoes()
assert.equal(opcoesSemSaldo.find(o => o.id === 'compra-sued')?.bloqueio, 'falta euro')
saldo.passo('compra-sued', false)
saldo.seguir('favor-sued-ajuda', ...oestePeloTheo)
saldo.concluiu()
assert.equal(count(saldo.estado.inv, 'euro'), 0)
fixture('falha-saldo', saldo.resultado('Compra recusada sem efeitos. Favor, ida e volta continuam a saldo zero.',
  { opcoesSemSaldo }))

const docs = new Map<string, string>()
let falhaNaChave: string | undefined
let escritas: { chave: string; gravada: boolean }[] = []
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: (chave: string) => docs.get(chave) ?? null,
  setItem(chave: string, valor: string) {
    const gravada = chave !== falhaNaChave
    escritas.push({ chave, gravada })
    if (!gravada) throw new Error('falha de persistência injetada')
    docs.set(chave, valor)
  },
} })
async function gravar(def: QuestDef, estado: Estado, falha?: string) {
  falhaNaChave = falha && 'id:local/' + falha
  escritas = []
  saveAdventure(def, estado.inv, estado.run)
  flushDelayed()
  await idle()
  return escritas
}
async function recarregar(def: QuestDef): Promise<Estado> {
  const { inv, run } = await loadAdventure(def)
  return { inv, run }
}

const compra = new Ensaio(b1, comSalario)
compra.passo('compra-sued')
const cortes = []
for (const [corte, falha] of Object.entries({
  antesDaGravacao: null, depoisDoDebito: questPath(b1.id),
  falhaNoInventario: INV_PATH, depoisDasDuasGravacoes: undefined,
})) {
  await gravar(b1, comSalario)
  const tentativasDeGravacao = falha === null ? [] : await gravar(b1, compra.estado, falha)
  const recarga = new Ensaio(b1, await recarregar(b1))
  const podeRepetir = corte === 'antesDaGravacao' || corte === 'depoisDoDebito'
  recarga.passo('compra-sued', podeRepetir)
  assert.equal(count(recarga.estado.inv, 'euro'), corte === 'falhaNoInventario' ? 8 : 2)
  assert.equal(count(recarga.estado.inv, 'karte-sued'), corte === 'falhaNoInventario' ? 0 : 1)
  if (corte === 'falhaNoInventario') {
    recarga.seguir(...oestePeloTheo.slice(0, -1))
    recarga.passo('montar', false)
  }
  cortes.push({ corte, tentativasDeGravacao, ...recarga.resultado(
    'Recarregar o par anterior ou o passo inteiro da compra. Reenvio com o mesmo comando devolve recibo, sem novo débito nem nova evidência.',
  ) })
}
fixture('falha-desconexao', { injecao: 'localStorage em memória, com saveAdventure e loadAdventure reais',
  compra: compra.resultado('Compra isolada debita 6 euros e entrega uma peça sul.'), cortes })

const resposta = new Ensaio(a0)
const pergunta = lineFor('ouvir-pedido')!.nivel.A0
const indiceErrado = shuffled('ouvir-pedido', pergunta.opcoes.length).find(i => i !== pergunta.certa)!
resposta.passo(pergunta.opcoes[indiceErrado], false)
const semAvaliacao = resposta.passo('ouvir-pedido')
assert(semAvaliacao.ok && semAvaliacao.evidencia?.tipo === 'independente')
fixture('falha-resposta-inesperada', resposta.resultado(
  'Explicar o erro, preservar o estado, permitir retry e só confirmar após avaliação aceita ou solução guiada.',
  { entrada: pergunta.opcoes[indiceErrado], feedbackDisponivelNoConteudo: pergunta.porque[indiceErrado] },
))

function falas(ids: string[], perfil: { de?: string; fr?: string }) {
  return ids.flatMap(id => {
    const linha = lineFor(id)
    if (!linha) return []
    const faixa = levelFor(linha, perfil[linha.lingua], new Map())
    return [{ passagem: id, lingua: linha.lingua, faixa, texto: linha.nivel[faixa].fala,
      glosa: linha.nivel[faixa].glosa }]
  })
}
const guiada = ['ouvir-pedido-ajuda', 'ir-antiquario', 'aviso-ajuda', 'fundkiste',
  'bilhete-ajuda', 'viajar-fr', 'theo-ajuda', ...fim]
const porPerfil = []
for (const perfil of [{ de: null, fr: null }, { de: 'B1', fr: null }, { de: null, fr: 'C1' }]) {
  const def = defs[levelForCefr(perfil.de ?? undefined)]
  const t = new Ensaio(def)
  for (let nivel = 1; nivel <= 5; nivel++) {
    const h = ajuda(def, t.estado.run)
    assert.equal(h.nivel, nivel)
    t.estado = { run: h.run, inv: t.estado.inv }
    t.acoes.push({ comando: 'ajuda', nivel: h.nivel, texto: h.texto })
  }
  t.seguir('ouvir-pedido', ...guiada.slice(1))
  t.concluiu()
  assert(t.estado.run.evidencias.every(e => e.tipo === 'assistida'))
  assert(!t.estado.run.evidencias.some(e => e.edge === 'bilhete-ajuda'))
  const exibidas = falas(t.passagensAplicadas, { de: perfil.de ?? undefined, fr: perfil.fr ?? undefined })
  assert(exibidas.every(f => f.faixa === (perfil[f.lingua] === null ? 'A0' : 'B1')))
  porPerfil.push({ perfil, definicao: levelForCefr(perfil.de ?? undefined),
    ...t.resultado('Acesso ao mesmo mapa por apoio local e seleção de variante por língua.', { falas: exibidas }) })
}
fixture('falha-dificuldade-linguistica', { casos: porPerfil })

const retorno = new Ensaio(b1, naPadaria, { ausentes: ['mme-laurent'] })
retorno.passo('troca-ouest', false)
assert.equal(count(retorno.estado.inv, 'carte-ouest'), 0)
assert.equal(count(retorno.estado.inv, 'euro'), 0)
retorno.seguir('padaria-sair', 'voltar-cedo')
const voltaSemPeca = estadoEm(b1, retorno.estado)
assert.equal(voltaSemPeca.regiao, b1.casa)
retorno.seguir('viajar-fr', 'theo-ajuda', ...fim)
retorno.concluiu()
const pistas: [string, string, string, string, string] = ['Objetivo', 'Lugar', 'Pista', 'Glosa', 'Ação']
const semVolta: QuestDef = {
  id: 'ensaio-sem-volta', version: 1, titulo: 'Visita sem passagem de volta',
  casa: b1.casa, inicio: 'inicio', fins: ['fim'],
  nos: [
    { id: 'inicio', regiao: b1.casa, lugar: 'Estação', objetivo: 'Escolher', ajuda: pistas, saidas: [
      { id: 'visitar', acao: 'viajar', texto: 'Visitar', para: 'fora',
        viagem: { de: b1.casa, para: 'fr-saint-claire' } },
      { id: 'encerrar', acao: 'anotar', texto: 'Encerrar em casa', para: 'fim' },
    ] },
    { id: 'fora', regiao: 'fr-saint-claire', lugar: 'Praça', objetivo: 'Voltar', ajuda: pistas,
      checkpoint: true, saidas: [{ id: 'aguardar', acao: 'examinar', texto: 'Esperar', para: 'fora' }] },
    { id: 'fim', regiao: b1.casa, lugar: 'Estação', objetivo: 'Encerrado', saidas: [] },
  ],
}
const aprovacaoSemVolta = validate(semVolta, cat)
assert(aprovacaoSemVolta.ok)
const viagemRuim = new Ensaio(semVolta)
viagemRuim.seguir('visitar', 'aguardar')
viagemRuim.reiniciar('restaurar')
assert.equal(viagemRuim.estado.run.no, 'fora')
viagemRuim.reiniciar('abandonar')
viagemRuim.seguir('encerrar')
assert(viagemRuim.estado.run.terminada)
fixture('falha-viagem-sem-volta', {
  piloto: retorno.resultado('Volta declarada sem euro, NPC, idioma ou peça oeste.', { voltaSemPeca }),
  contraexemploDeViagem: { definicao: semVolta, validate: aprovacaoSemVolta,
    ...viagemRuim.resultado('Reprovar destino sem aresta física de retorno, mesmo que abandono alcance um final.') },
})

const restart = new Ensaio(b1, naPadaria)
await gravar(b1, restart.estado)
assert.deepEqual(await recarregar(b1), restart.estado)
restart.reiniciar('restaurar')
assert.equal(restart.estado.run.no, 'fr-praca')
restart.reiniciar('abandonar')
const aposAbandono = estadoEm(b1, restart.estado)
assert.equal(aposAbandono.run.no, 'markt')
assert.deepEqual(aposAbandono.inv, naPadaria.inv)
assert.deepEqual(aposAbandono.run.flags, naPadaria.run.flags)
restart.seguir(...viaFavor, ...oestePeloTheo)
restart.concluiu()
await gravar(b1, restart.estado)
assert.deepEqual(await recarregar(b1), restart.estado)
const finalSalvo = restart.estado
restart.reiniciar('restaurar')
restart.reiniciar('abandonar')
assert.deepEqual(restart.estado, finalSalvo)
fixture('falha-restart', restart.resultado(
  'Recarga conserva nó, bolsa e recibos. Restart usa ponto seguro e retorno declarado, preservando progresso concluído.',
  { recargasIguaisAoSave: ['fr-padaria', 'fim'], aposAbandono },
))

const trabalho = new Ensaio(b1).seguir('ouvir-pedido', 'banca')
await gravar(b1, trabalho)
const replay = new Ensaio(b1, await recarregar(b1))
replay.passo('banca-ajuda')
assert.deepEqual(replay.estado.inv, trabalho.inv)
assert.equal(replay.estado.run.evidencias.length, trabalho.run.evidencias.length + 1)
const idTrabalho = trabalho.inv.ops.find(id => id.endsWith(':trabalho-banca'))!
const conflito = replay.operar({ id: idTrabalho, kind: 'obter', add: { euro: 1 } })
assert(conflito.ok && conflito.repetida)
const v2 = { ...b1, version: b1.version + 1 }
const novaVersao = new Ensaio(v2, await recarregar(v2))
novaVersao.seguir('ouvir-pedido', 'banca')
assert.equal(count(novaVersao.estado.inv, 'euro'), 16)
const montarDeNovo = montar(finalSalvo.inv, MAP_COLLECTION, cat)
assert(montarDeNovo.ok && montarDeNovo.repetida)
assert.deepEqual(montarDeNovo.inv, finalSalvo.inv)
fixture('falha-duplicacao-idempotencia', { casos: [
  replay.resultado('Replay preserva o saldo e a mesma evidência. Outro conteúdo com ID ocupado é recusado.'),
  novaVersao.resultado('Objetivo econômico quitado conserva o recibo e o saldo com a versão nova.'),
  { estadoInicial: estadoEm(b1, finalSalvo), passagensAplicadas: [],
    operacao: 'montar', resultadoObtido: montarDeNovo, resultadoEsperado: 'Mesma coleção, sem novo consumo ou produto.' },
] })

const texto = new Ensaio(a0)
const textosLocais = falas(guiada, {})
const antesDoTexto = chamadasFetch
texto.seguir(...guiada)
texto.concluiu()
assert.equal(count(texto.estado.inv, 'euro'), 0)
assert.equal(chamadasFetch, antesDoTexto)
fixture('falha-fallback-offline-texto', texto.resultado(
  'Apoio local fecha a missão mesmo sem voz, IA ou saldo. Texto no lugar de escuta deve produzir leitura assistida quando avaliado.',
  { modoDoEnsaio: 'texto em Node, sem interface', textosLocais, chamadasFetch: chamadasFetch - antesDoTexto },
))

const armadilha: QuestDef = {
  id: 'ensaio-softlock', version: 1, titulo: 'A peça gasta antes da entrega',
  casa: b1.casa, inicio: 'inicio', fins: ['fim'],
  nos: [
    { id: 'inicio', regiao: b1.casa, lugar: 'Feira', objetivo: 'Pegar a peça', ajuda: pistas, saidas: [
      { id: 'pegar-peca', acao: 'pegar', texto: 'Pegar', para: 'escolha', dar: { 'karte-nord': 1 } },
    ] },
    { id: 'escolha', regiao: b1.casa, lugar: 'Feira', objetivo: 'Entregar ou usar', ajuda: pistas, saidas: [
      { id: 'entregar', acao: 'entregar', texto: 'Entregar', para: 'fim', requer: { 'karte-nord': 1 } },
      { id: 'gastar-peca', acao: 'entregar', texto: 'Usar a peça', para: 'preso', tomar: { 'karte-nord': 1 } },
    ] },
    { id: 'preso', regiao: b1.casa, lugar: 'Feira', objetivo: 'Tentar sair',
      ajuda: pistas, checkpoint: true, saidas: [
        { id: 'sair', acao: 'examinar', texto: 'Sair com a peça', para: 'escolha', requer: { 'karte-nord': 1 } },
      ] },
    { id: 'fim', regiao: b1.casa, lugar: 'Feira', objetivo: 'Concluído', saidas: [] },
  ],
}
const rejeicao = validate(armadilha, cat)
assert(!rejeicao.ok && rejeicao.estados > 0 && rejeicao.erros.some(e => e.startsWith('softlock:')))
const caminhoValido = new Ensaio(armadilha)
caminhoValido.seguir('pegar-peca', 'entregar')
assert(caminhoValido.estado.run.terminada)
const caminhoPreso = new Ensaio(armadilha)
caminhoPreso.seguir('pegar-peca', 'gastar-peca')
caminhoPreso.passo('sair', false)
caminhoPreso.reiniciar('restaurar')
caminhoPreso.reiniciar('abandonar')
caminhoPreso.passo('pegar-peca')
caminhoPreso.passo('entregar', false)
fixture('contraexemplo-softlock', { definicao: armadilha, validate: rejeicao,
  caminhoValido: caminhoValido.resultado('Entregar com a peça termina.'),
  caminhoPreso: caminhoPreso.resultado('O validador deve reprovar o estado sem saída após gastar a peça.') })

const medicao = {
  revisao, node: process.version, validate: relatorios,
  comparacao: { nos: a0.nos.length, passagens: a0.nos.flatMap(n => n.saidas).length,
    iguaisSemAlvo: true, alvosDiferentes },
  percursos: resumoRotas, contraexemplos: { softlock: rejeicao, viagemSemVolta: aprovacaoSemVolta },
}
json('docs/evidencias/issue-228/validacao.json', medicao)
console.log(JSON.stringify(medicao, null, 2))
```
