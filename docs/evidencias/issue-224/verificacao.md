# #224 · Verificação dos contratos de RPG-29 a RPG-31

Base da missão `7e2cbb9`. A verificação das quests usou o núcleo disponível na ref local `a0f5e6c` da `origin/main`. A alteração é documental.

## Fixtures

Um verificador local em Node 24 leu os seis arquivos `.exemplo.json` e checou `version: 1`, IDs repetidos e referências entre os arquivos. O parser de Python, com `object_pairs_hook`, também confirmou a ausência de chaves JSON duplicadas. A checagem direta de tipos reuniu as declarações novas, as declarações de origem e os exemplos em um arquivo temporário. `tsc --ignoreConfig --strict --noEmit /tmp/issue-224-types.ts` passou.

- **RPG-29.** Duas âncoras, dois residentes e uma visitante. Pontos de casa, trabalho e diário resolvem no catálogo. Cada voz resolve para um ID fixo fictício. As duas seeds conferem com o SHA-256 da tupla especificada. As referências de agenda, vínculo, memória, aposentadoria e slot novo resolvem. A alternativa da visitante parte do mesmo nó, é assistida e independe de NPC, saldo e item.
- **RPG-30.** Dois pacotes com fatos e fontes resolvíveis. Os cinco verbos apontam para arestas existentes. As sete faixas do perfil têm variante ou fallback mais simples, com léxico, glosa e respostas de limite.
- **RPG-31.** A edição civil e a janela lógica são válidas. Pontos de cenário, slots, mercadoria, quests e retrospectiva resolvem. Nas duas lembranças, exemplar, lançamento, aresta e recibo concordam sobre aquisição. A marca aparece na aquisição de época. As datas de referência e os dois fatos dos ofícios foram conferidos nas páginas da organização. [Programa oficial](https://weihnachtsmarkt.freiburg.de/en) · [Oficina de biscoitos](https://weihnachtsmarkt.freiburg.de/highlights)

## Quests no núcleo da main

O teste extraiu `items.ts`, `collections.ts`, `quest.ts` e `validate.ts` da ref acima, com `git show`, para um diretório temporário. Acrescentou a extensão `.ts` aos imports locais para rodar no Node. Chamou `validate(quest, catalog)`, depois `start` e `step` com inventário vazio e todos os NPCs no contexto `ausentes`. Repetiu o percurso pela aresta de escuta com o inventário da primeira conclusão.

| Quest | Estados no validador | Percurso com todos ausentes | Segunda conclusão |
|---|---:|---|---|
| `natal-fornada` | 6 | `ler-pedido → entregar-ficha`, leitura assistida, uma lata | Escuta independente, inventário e operação preservados |
| `natal-enfeite` | 6 | `ler-recado-encaixe → encaixar-enfeite`, leitura assistida, uma estrela | Escuta independente, inventário e operação preservados |

A checagem prova as transições do grafo e a operação de inventário no núcleo atual. A prova de direito persistente entre revisões, sync em dois aparelhos, reentrada de ocorrência e montagem/desmontagem da cena cabe à simulação de r7r7t7 e à implementação. As traduções e os dados são exemplos de contrato, com revisão de conteúdo e playtest pendentes. Vozes e props são marcadores da fixture.

## Repositório

- `git diff --check` passou. As alterações estão em `docs/`.
- Na primeira verificação local, `npm run check && npm run build` passou com 971 testes aprovados e 3 ignorados.

## Rechecagem do teste de UTF-8

Na execução seguinte do orquestrador, o teste dos 600 ditados em japonês atingiu o limite padrão de 5 s. O comando `npm test -- src/lib/events.test.ts -t '600 ditados em japonês'` reproduziu o timeout em isolamento. O Vitest mediu 5.705 ms para o caso. O armazenamento simulado copia a fila inteira ao ler e ao gravar cada evento. O diff com `7e2cbb9ecb10` está vazio para o teste, a implementação do log e a configuração da suíte. [Teste do W01](../../../src/lib/events.test.ts#L217)

Repeti o teste isolado e a verificação completa com um worker e o limite de 30 s que o teste vizinho de 1.200 eventos já declara. O parâmetro vale só para a execução local e mantém todas as asserções. O prazo padrão de 5 s ainda pode expirar sob carga.

```sh
export VITEST_MAX_WORKERS=1
npm test -- src/lib/events.test.ts -t '600 ditados em japonês' --testTimeout=30000
npm run check -- --testTimeout=30000 && npm run build
```

O teste isolado passou. TypeScript e lint passaram, e o Vitest concluiu os 78 arquivos em 189,78 s, com 971 testes aprovados e 3 ignorados. O build local passou e gerou `dist/artifact.html` com 7.615 KB. Os seis JSONs v1 foram revalidados e os nove invariantes citam RPG-29, RPG-30 ou RPG-31.
