# #232 · Verificação da biblioteca e da missão

A avaliação desta parte percorreu os dados de design. Estado do varal, estoque e acessos são resultados esperados do grafo da proposta. [Fixture com entradas e resultados](../../specs/W24/fixtures/postais-na-banca.exemplo.json)

| Checagem local | Resultado |
|---|---|
| Biblioteca | Oito fichas com pistas, forma textual offline, revisão e direitos. Quatro fichas com A1 e B1 em alemão, francês e turco e variante A0 em turco. |
| Aquisição e final | Os 13 casos do JSON chegaram ao estado esperado. Compra, troca e descoberta convergiram em `varal-pronto` com o fato `postais-a-vista`. Cada par diferiu em pelo menos dois campos entre gasto, procedência, estoque de reserva e acesso. |
| Falhas e retomada | O ensaio local encontrou saída de cada nó alcançável em 64 configurações offline, variando presença dos três NPCs, saldo, papelão e pausa. Os casos dirigidos cobriram caixa errada, sebo fechando no percurso, resultado guiado, troca combinada, reenvio de comando, recarga e recuperação do mesmo exemplar. |
| Evidência | `validateEvent` aceitou os eventos avaliados. `xpFor`, `xpLedger` e `fromEvents` produziram zero XP e domínio. O erro avaliável ficou em `meta.outcome`; a rejeição por saldo, item ou NPC ficou só no jogo. |
| Núcleo de referência | A projeção do grafo para `QuestDef` passou em `validate` de `origin/main@a0f5e6c`, com e sem itens iniciais, nas três variantes do JSON. Os efeitos e a persistência novos foram exercitados pelo modelo de teste da proposta. |

A suíte documental executada com `npx --no-install vitest run --config docs/specs/W24/fixtures/vitest.config.ts` teve 71 testes verdes durante a verificação. O ensaio da #232 usou um teste temporário para percorrer `cases`, conferir as referências e projetar eventos com as funções do app. O teste foi removido após a conferência, e os casos ficaram no JSON para a simulação da r5r5t6.

Na rodada de correção, dois testes do log de eventos excederam seus limites no check do orquestrador. A execução filtrada com um worker reproduziu a falha dos 600 ditados em japonês, que levou 6,386 s. Os dois testes agora carregam a fila de entrada em uma gravação no armazenamento falso, com os mesmos 1.200 eventos e 600 ditados. O `flush()` continua passando pela implementação real e as asserções de divisão e tamanho dos lotes foram preservadas. `npm test -- src/lib/events.test.ts --reporter=verbose` aprovou os 31 testes do arquivo. Os casos de divisão e UTF-8 levaram 187 ms e 54 ms, respectivamente.

`npm run check && npm run build` passou com a configuração padrão. TypeScript e lint passaram, e o Vitest registrou 78 arquivos aprovados, com 971 testes aprovados e 3 ignorados. O build local gerou `dist/artifact.html` com 7.798.122 bytes, abaixo do teto de 16 MB.

## Conferência de cena na integração

1. Comprar e prender a vareta. Virar um cartão, recarregar e usar a capa.
2. Trocar papelão e prender a vareta em outra instância de teste. Consultar a pasta e acrescentar a legenda.
3. Examinar a lista das caixas. Abrir a lisa, ler a reação e escolher a listrada, ou pedir a indicação. Checar o estoque da reserva e a ficha de reposição após concluir.
4. Repetir a descoberta com o relógio pausado e os três NPCs ausentes. Comparar a tentativa por leitura com a solução entregue. Ambas deixam o varal funcionando; só a tentativa gera evento avaliado.
