# #154 · Proteções do gerador local de NPCs

A rota Tripo e o gasto desta rodada estão no [registro da missão](../../missoes/issue-141/t2.md). O controle Meshy foi aplicado ao gerador do W21 que estava em `origin/main` na versão da #152. A base `mission/141` ainda não continha o gerador, o catálogo nem a mesclagem de clipes. O catálogo foi trazido sem edição. A #156 consome `hd/.tmp/meshy/baker/merged.glb` antes da compactação. O gerador continua produzindo esse arquivo, e a máscara local segue na #156.

## Simulação e operações

Em um uso futuro autorizado, a pasta passada ao comando deve ser durável, compartilhada entre todos os executores e apontar para o cache existente. O primeiro exemplo apenas lê o estado local. `--dry` também força a simulação com qualquer operação.

```sh
node scripts/world/meshy_npc.mjs /caminho/compartilhado/world baker
```

Para uma operação paga, informe uma pasta, um ID do catálogo, `--operation model|rig|animations` e `--max-credits N`. A tabela existente prevê 30 créditos para modelo PBR, 5 para rig e 3 por ação nova. O teto vale para a operação da invocação e é aplicado à previsão local antes de qualquer POST. Confirme a tarifa vigente do canal ao autorizar um teto. Com cache integral, a execução pode reaproveitar o ID já registrado com teto zero.

`recover` consulta os IDs conhecidos e só baixa GLBs ausentes. `export` monta os GLBs recuperados localmente com Blender, aplica a resolução de saída e grava o pacote e o manifesto. O fluxo de geração e exportação depende das ferramentas Blender e `npx` que o pipeline original já usa.

## Estado legado e envio incerto

- O arquivo de estado continua em `hd/.tmp/meshy/<id>.json`. A migração inclui a cópia integral do estado anterior e reaproveita seus IDs e GLBs. O formato antigo guardava apenas o hash do catálogo inteiro, por isso a migração associa os IDs ao primeiro catálogo efetivo que vê. Migre com a receita remota que originou o cache se for alterar prompt, geometria ou altura. Na falta de um ID diante de evidência de cache correspondente, a operação paga para para conferir a origem.
- A identidade do modelo vem da requisição remota. A do rig inclui o modelo e a altura. Os clipes são reaproveitados por ação da biblioteca no rig correspondente. Mudar título, máscara ou resolução de saída só afeta trabalho local, e acrescentar um clipe mantém os lotes anteriores.
- Há uma trava por NPC na mesma pasta, compartilhada pelos executores. O gerador grava `pending` com operação, parâmetros, horário, valor previsto e teto antes do POST. Após receber o ID, grava o registro completo e remove `pending` numa substituição atômica. Um ID conhecido, inclusive de tarefa falha, permanece registrado para consulta.
- Se o POST receber uma recusa documentada (HTTP 400, 401, 402, 403, 404, 422 ou 429), o gerador remove `pending` pela mesma escrita atômica antes de informar a recusa. Uma nova tentativa exige outra invocação explícita com teto de crédito. [Erros da API v2](https://docs.meshy.ai/en/api/v2/errors)
- Se a resposta for inconclusiva, a reserva permanece pendente. Consulte o histórico do canal usando operação, parâmetros e horário registrados. Após confirmar a correspondência, `--operation reconcile --task-id ID_CONFIRMADO` registra o ID sem submeter. Se a execução foi interrompida abruptamente, confirme que nenhum executor ainda usa a reserva antes de remover o diretório vazio `<id>.json.lock`. O `pending` no JSON continua protegendo a retomada. Enquanto o resultado do envio estiver incerto, mantenha a reserva.

## Evidência com mocks sem rede

Execute `npm exec -- vitest run scripts/world/meshy_npc.test.mjs`. Os testes usam diretório temporário e substituem `fetch`, inclusive nos processos que concorrem entre si.

| Cenário | Resultado observado |
| --- | --- |
| Simulação padrão, `--dry`, ID ausente, teto ausente, inválido, abaixo do preço ou zero | Zero requisições e nenhum estado de submissão gravado |
| Dois processos com o mesmo NPC e pasta | Uma reserva já em disco ao iniciar o POST, um POST no total e um ID persistido |
| Recusas HTTP 400, 401, 402, 403, 404, 422 e 429 | Reserva removida e status informado. O segundo POST só ocorre após nova invocação com teto explícito |
| HTTP 408 ou 502, resposta de sucesso sem ID ou JSON incompleto | Reserva mantida em disco. A retomada bloqueia um segundo POST |
| Processo morto após iniciar o envio ou resposta perdida | Retomada bloqueada até reconciliação. Recuperação pelo ID confirmado |
| Mudança de título, máscara e resolução local | IDs de modelo, rig e clipes anteriores reutilizados, sem chamadas |
| Adição de `Roll` ao rig legado | Um POST de 3 créditos **simulados**, só para a ação nova. IDs e bytes antigos mantidos. A recuperação seguinte usa o cache |
| Modelo no manifesto legado ou GLB órfão | O ID do manifesto é reaproveitado. Se só restarem os bytes, o gerador preserva o cache e bloqueia o POST |

Também executei `meshy_merge.py` no Blender 4.0.2 com um esqueleto sintético, uma malha de um triângulo e dois lotes de animações. O lote antigo continha `ZuluIdle` e `AlphaWave`, nessa ordem no GLB, para exercitar a diferença em relação à ordem alfabética do Blender. O lote novo acrescentou `Roll`. O GLB exportado teve 7.060 bytes. A leitura dos canais de translação manteve a identidade de todas as ações, com valores finais de X `Idle=1`, `Wave=2`, `Walk=3`, `Run=4` e `Roll=5`.
