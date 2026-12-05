# #371 · Inventário verificável do programa (M1 / #366, t4)

Data: 05/12/2026. Base de leitura: `e6aecee` (#362; refs locais `origin/main`, `mission/366` e HEAD no arranque). Não houve consulta a GitHub/servidor/Artifact, publicação, merge ou deploy. A revisão #137 tem fotografia em `716f397`; o histórico local já inclui #126 (`1d839e4`, #164), #122 (`9b6b6ef`, #237), RPG/Freiburg e #362.

## Entrega

- [Inventário gerado](../issue-366/inventario.md), [script](../../../scripts/programa/inventario.mjs), [anotações versionadas](../../../scripts/programa/inventario-notas.json) e [teste do portão](../../../src/lib/programState.test.ts).
- A contagem percorre os Markdown de `docs/specs/` recursivamente e a primeira coluna das tabelas de `docs/INSIGHTS-CHECKLIST.md`. Ignora referências textuais a sintaxe, comentários HTML, blocos delimitados com crase/til e código indentado. Arquivos de fonte, fixtures JSON e imagens de subpastas não são checklists.
- O registro de workstreams precisa de IDs únicos, specs que sejam arquivos existentes e dependências que apontem para IDs existentes. O nome histórico de W24 tem prioridade sobre o prefixo do arquivo. Entradas de prova usam caminhos locais existentes ou links para commits/PRs (estas provas foram consultadas pelo git local, sem resolver URLs em rede). Datas e provas humanas são dados versionados, não inferidas de mtimes ou de um branch remoto.
- A chave da anotação é o caminho + texto exato da caixa (ou ID/nome da base nas tabelas); não é o número de linha. Caixa nova ou alterada sem anotação ganha estados “sem evidência” e bloqueio de classificação, dono e data, nunca herda o aceite da workstream inteira. O script não fecha caixa. `--check` compara bytes, é somente leitura e falha inclusive quando uma caixa aberta mudou de texto mantendo a contagem.

## Auditoria da fotografia e limite dos fechamentos

| Árvore | Specs abertas | Insights abertos |
|---|---:|---:|
| #137, `716f397` | 39 | 35 |
| Antes de #371, `e6aecee` | 51 | 36 |
| Após #371 | 48 (489 fechadas) | 34 (177 fechadas) |

Reproduzida a contagem da base histórica com o parser sobre `git ls-tree -r --name-only 716f397 docs/specs` e `git show 716f397:<arquivo>`, e a mesma operação em `e6aecee`. Na base nova, W21 acrescentou 5 caixas de peças/LOD/gerador/roupas e máscara/modelo, W23 4 de HUD/C0, W24 3 de revisão t7; surgiu I-187. W22 e W25 não têm caixas abertas, mas há conferências em prosa. W26 provisoriamente usa a seção M1 e tem 5 critérios, contabilizados à parte. Não são 48 bugs.

- W14 não existe historicamente (diagnóstico e debate #137): linha explícita não aplicável, não ID inventado.
- W19 restaurado; as dependências W20/W22 já apontavam para ele. Não alterar essas relações. A evidência do ping histórico pelo conector (#92 / `1e8953b`) **não** confirma chamada dentro do Artifact real: mantida a caixa e anotada a distinção. D-97 rege convergência/restore.
- W09: cota de novos ligada em W15 (#70 / `58ec3ba`, `queue.test.ts`), corrigidos também os próximos passos W02/W05/W09. W18: caixa da onda rejeitada com motivo de rede já expresso no #81 / `93269eb`; I-21 continua aberto pelo registro Kaikki.
- W20: #95 / `d09f1ca` regerou ko/th/vi e matriz. I-126 encerrado quanto à segmentação/regeração; caixa composta W20 permanece aberta pela publicação. Relatório `docs/data/corpus.md` não está na árvore: o gerador não é a prova da corrida operacional.
- W21 de/es (#116 / `f59a2b6`) e beta de/fr (W24), W22 #164, W23 HUD #149, #286 e #335; índice atualizado. I-187 reconciliado na spec e no checklist (atalho resolve para `/#jogar`, #286 / `d8a08b8`, teste puro e roteiro B); aparelho instalado continua pendente.
- W24 permanece `docs/specs/W22-mundo-conectado.md` (D-94) e t7 aberta: #237 integra t4–t6, mas Chromium/SwiftShader e HTML offline não equivalem à revisão independente, Android físico ou Artifact real. W25 #362 integrado e M1 iniciado; G1–G5 não aferidos.
- Conferências físicas específicas de #126 e #122 na seção 5 do inventário: operador até 09/01/2027, Caio até 23/01/2027, final até 27/02/2027, sem prometer disponibilidade atual. RPG-01…31, decisões históricas e `LEGACY` intactos.

## Crítica e refino desta fatia

### Ciclo 1 — Contagem e reprodutibilidade

Implementar: parser compartilhado pelo inventário e Vitest, contagem de listas Markdown e tabelas, notas por caixa. Criticar contra os formatos de W01–W25, o cálculo da #137 e fixtures com sublista, 4 crases, til, código indentado e tabela. O primeiro teste confundia 2 espaços além do conteúdo da sublista (tarefa aninhada válida) com código indentado. Refinar: distinguir indentação relativa à lista, escrever fixture com 4 espaços além do conteúdo e separar os formatos; recontagem 39/35 e 51/36 confirmada. A planilha resultante usa ordenação estável, sem depender de hora ou git na geração. Teste inclui subpastas W24 fictícias e duas specs W22 com mapeamento explícito.

### Ciclo 2 — Prova de estado e do gate

Implementar: notas de evidência por estágio e confronto das caixas com os hashes. Criticar: a matriz do corpus citada inicialmente não existe no git; a sonda W19 no conector não prova Artifact real; W20 regenerado não está necessariamente publicado. Refinar: validar caminhos das referências locais, citar gerador/laudo com limite em vez de relatório ausente, manter caixa W19 e caixa composta W20; rejeição explícita W18 mantém I-21 aberto. A prova de falha real com W99 e caixa temporária derruba o gate e é restaurada. Sem D-70 afrouxado nem ciclos retroativos inventados.

Repos extras: tarefa documental e parser das convenções Markdown existentes, sem biblioteca ou feature de produto; o trabalho reaproveita os testes D-70/Vitest e diversas specs reais do próprio repositório.

## Comandos e esperado × observado

| Comando / ensaio | Esperado | Observado |
|---|---|---|
| `node scripts/programa/inventario.mjs` duas vezes e `sha256sum docs/evidencias/issue-366/inventario.md` | saída 0, bytes idênticos | confirmado |
| `node scripts/programa/inventario.mjs --check` | 0, não altera o arquivo | confirmado |
| `npx vitest run src/lib/programState.test.ts` | 7 testes verdes | 7/7 |
| `npx vitest run src/lib/specs.test.ts` (executado junto do teste acima na iteração) | regra D-70 verde | 25/25; `LEGACY` intacta |
| `node scripts/programa/inventario.mjs --check` com W20.depends contendo W99 | exit ≠ 0, diagnóstico W20/W99 | [exit 1](falha-cli-W99.txt) |
| `NO_COLOR=1 npx vitest run src/lib/programState.test.ts -t 'valida a árvore real'` com W99 | teste real vermelho | [1 falha, exit 1](falha-W99.txt) |
| `node scripts/programa/inventario.mjs --check` com caixa temporária acrescentada à spec W04 | exit ≠ 0, relatório desatualizado, sem sobrescrever | [exit 1](falha-contagem.txt) |
| Restaurar bytes originais em `finally`; `git diff --exit-code -- docs/program-state.json docs/specs/W04-mineracao.md` e `--check` | mutações desfeitas, teste restaurado | confirmado (antes de alteração legítima posterior de registros W21/W19) |

O teste roda com o Vitest padrão, sem tocar `package.json`, runner de navegador ou servidor. A regra D-70 continua a mesma. Os cenários do portão E2E e orçamento de bytes são responsabilidade das outras partes; nenhum teste de navegador novo foi rodado por #371.

## Como manter / handoff de integração

1. Atualize a spec/insight e `program-state.json` apenas com prova ou rejeição motivada. Se necessário, anote em `inventario-notas.json` dono, data ISO, ação, categoria, link (PR, laudo ou arquivo rastreado) e os quatro estados que a prova realmente sustenta. Falta de prova deve permanecer aberta.
2. Rode `node scripts/programa/inventario.mjs` e versione a saída em `docs/evidencias/issue-366/inventario.md`. `node scripts/programa/inventario.mjs --check` ou `npm run check` não repara divergência automaticamente.
3. **Integração t5 de #366:** nesta árvore a spec `docs/specs/W26-portao-qualidade.md` ainda não existe e é propriedade da parte paralela. Para não apontar a um arquivo ausente nem escrever o arquivo alheio, W26 referencia a especificação M1 efetivamente existente (`docs/missoes-propostas.md`, `specSection`). Ao integrar a spec canônica: trocar `W26.spec` para `docs/specs/W26-portao-qualidade.md`, retirar `specSection`, atualizar `next` e as notas W26 pelas evidências das demais partes, conferir novas caixas e **regerar** antes do check. O portão deve flagrar a mudança de contagens; não desabilitar nem mudar o teste para passar.
4. Quando subpastas de #168 chegarem à árvore, o script as contará sem renumerar RPG. Revisar notas/atribuição de escopo e preservar os requisitos no backlog e mapa de execução.

### Ajuste do harness após typecheck

O primeiro `npm run check && npm run build` saiu 1 no typecheck: o projeto utiliza os tipos mínimos de Node de `src/node-test.d.ts`, que não expõem criação/remoção de diretórios e os módulos path/os/url ([saída inicial](check-inicial-typecheck.txt)). Sem editar as declarações existentes nem acrescentar dependência, movi a preparação/limpeza das fixtures para [inventario-fixture.mjs](../../../scripts/programa/inventario-fixture.mjs), importado somente pelo novo teste. O teste principal e as asserções continuam iguais; 7/7 passaram e a prova W99 foi repetida (saída 1), restaurada e incorporada no inventário.

### Achado do check completo (fora desta fatia)

Com Node v24.23.0 e runner padrão, `npm run check && npm run build` em `9902361` chegou ao Vitest (TypeScript/lint OK), porém saiu 1; **2 arquivos falharam, 130 passaram, 1523 testes passaram, 3 foram pulados pela suíte**. O build não foi iniciado pelo encadeamento `&&`. [Saída completa](check-timeouts-rpg.txt).

| Achado | Esperado × observado | Dono e data |
|---|---|---|
| `src/lib/rpg/relogio.test.ts:25`, teste do validador de caminhos | teste termina em ≤5 s; 5281 ms (timeout), reteste isolado passou | frente RPG / M6, verificar com M1 t5 antes do gate inicial 12/12/2026 |
| `src/lib/rpg/stories.test.ts:19`, validação de todos os StoryPacks A0/B1 | teste termina em ≤5 s; 10614 ms (timeout); reteste isolado 9397 ms, tentativa diagnóstica com GC Node (sem mudar timeout) 9198 ms, ambos vermelhos | frente RPG / M6, verificar com M1 t5 até 12/12/2026; nova conferência no gate final 19/12 |

Reprodução sem alterar o app:
```sh
git diff --exit-code e6aecee HEAD -- src/lib/rpg
NO_COLOR=1 npx vitest run src/lib/rpg/relogio.test.ts src/lib/rpg/stories.test.ts
NODE_OPTIONS=--max-semi-space-size=128 NO_COLOR=1 npx vitest run src/lib/rpg/stories.test.ts
```
O diff da área RPG é vazio. Logs: [reteste isolado](reteste-rpg.txt), [diagnóstico GC](reteste-rpg-gc.txt). Timeout não é prova de softlock nem de ausência dele. Os testes/asserções da suíte não foram desabilitados, modificados ou afrouxados; nenhum arquivo de produto foi editado. Falta a correção ou prova de desempenho no runner autorizado pelos donos da frente; **o aceite comum de check inteiro verde permanece bloqueado** nesta máquina. O build é verificado independentemente para registrar D-86, sem declarar o comando conjunto verde.

### Build local e D-86

Executado isoladamente `npm run build` em `b48b1ca` (árvore rastreada limpa): **exit 0**. [Saída integral e leitura do meta](build.txt).

- Site: `<meta name="idiomas-build" content="b48b1ca-c00b6fc0bf">`; `dist/index.html` 3.575.563 bytes.
- `dist/artifact.html` 9.142.689 bytes, hash curto D-86 `b48b1ca` embutido no bundle. A ausência do meta de SW no HTML do Artifact é esperada: `scripts/artifact.mjs:7` o remove deliberadamente. Não há teste do runtime real nesta fatia. Os bytes são identificação deste build, não baseline de desempenho de M1 t3.
- Reexecutados os testes próprios e D-70 juntos: **32/32** (7 novos + 25 existentes), [log](testes-inventario.txt). Inventário `--check` voltou a exit 0 após cada sabotagem e depois do build. O registro posterior de evidências é documental; versão de build acima corresponde ao commit efetivamente compilado.
- Implementado: script, notas, correções e teste. Validado no fluxo local do portão: geração idêntica e detecção negativa. Integrado: commits na branch desta parte, não mergeados. Disponível/publicado e uso real: **sem evidência**. Check inteiro vermelho pelo achado RPG acima, não declarado aceito.

SHA-256 final, duas gerações idênticas: `87504180b633ce8cc49799483c994afd99c63db47dd74029639ea5ff13702db5`. Após registrar a versão D-86, o teste direcionado e D-70 continuaram verdes ([saída final](testes-finais.txt)).
