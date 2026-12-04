# #202 · Ensaios do núcleo na main

Execução local com Node v24.23.0. Os cinco módulos puros (`items.ts`, `collections.ts`, `quest.ts`, `validate.ts` e `pilot.ts`) foram extraídos com `git show b471adf:src/lib/rpg/<arquivo>` para uma pasta temporária. Um hook local de resolução acrescentou `.ts` aos imports relativos. Os ensaios usaram os exports abaixo e `PILOT_CATALOG`, sem persistência, interface ou rede.

| Ensaio | Entrada | Saída observada |
|---|---|---|
| Pilotos | `validate(pilotQuest(level), PILOT_CATALOG)`, com A0 e B1 | Para cada faixa, `{ ok: true, erros: [], estados: 257 }`. |
| Final isolado | Em B1, copiar o nó final como `final-isolado`, incluir esse ID em `fins` e manter as arestas originais | `validate` devolveu `{ ok: true, erros: [], estados: 257 }`. O final novo não tem aresta de entrada. |
| Ausência simultânea | No início, usar `Ctx.ausentes = ['frau-yilmaz', 'herr-meier']` e tentar `ouvir-pedido`. | `step` devolveu `ok: false` e `frau-yilmaz não está aqui agora`. As quatro saídas do nó dependem de um dos dois NPCs. Restaurar e abandonar retornam ao mesmo nó. |
| Débito e recompensa já quitada | Executar `ouvir-pedido → banca → ir-antiquario → compra-sued`. Abandonar e repetir `ouvir-pedido → ir-antiquario → troca-sued` | Após compra, saldo 2 e uma peça sul. Após troca, saldo 2, dois morangos e evidência `independente`, mesmo com a troca sem novo consumo. |
| Compra sem débito declarado | `applyOp(emptyInventory(), { id: 'sem-debito', kind: 'comprar', add: { 'karte-sued': 1 } }, PILOT_CATALOG)` | `ok: true`. |
| Recompensa após revisão | Usar o inventário pós-compra (saldo 2), aumentar só `QuestDef.version` de 1 para 2, iniciar uma nova partida e seguir `ouvir-pedido → banca` | A chave passa de `quest:piloto-mapa@1:trabalho-banca` para `quest:piloto-mapa@2:trabalho-banca`. O saldo chega a 10. |
| Abandono fora da região de origem | Seguir `ouvir-pedido → ir-antiquario → favor-sued → bilhete → viajar-fr`. Chamar `abandonar(def, run)`. | O nó muda de `fr-praca` para `markt`, sem executar uma aresta de viagem. |

As 257 entradas são estados da exploração-base de cada faixa. Os ensaios exercitam as regras do núcleo usado como referência da especificação. Falhas entre gravações, transição física e comportamento em aparelhos ficam na matriz de verificação proposta. [Contratos, §3](../../specs/W24/contratos-nucleo-rpg.md#3-validador-e-matriz-para-a-simulação)
