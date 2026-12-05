# #214 · Validação dos contratos de Freiburg

Auditoria em 04/12/2026, no checkout da #214 baseado em `fb17337`, com consulta local a `b471adf` para o núcleo RPG e o save mais recentes. [Proposta e fixtures](../../specs/W24/contratos.md)

## Exemplos do documento

- Extraí os seis blocos JSON do Markdown, parseando com Python 3 e rejeitando chaves repetidas. Compilei os blocos TypeScript com os JSON em expressões `satisfies` e o `tsconfig.json` do repositório. O comando `node_modules/.bin/tsc -p <config-temporária>` passou.
- Rodei cinco casos com Vitest em diretório temporário. Resolvi referências de pacote, localização, NPC, falas, regras e quest. Percorri as duas rotas de recuperação indicadas e o trajeto registrado. Recalculei os três lançamentos com as referências do catálogo e a conta fechou em 2 euros, 1 porção de morangos e 1 miniatura.
- Validei o evento de aprendizagem com `validateEvent` e reproduzi a união por ID do W01 e do W19. Receber duas cópias manteve um evento. `xpFor` e `xpLedger` deram zero. `fromEvents` não retornou observação de domínio para esse evento. `sheet()` devolveu a mesma ficha com e sem a evidência da praça. O evento legado permaneceu junto do novo na leitura mesclada.
- O ensaio usou os consumidores atuais e um percurso dos dados de exemplo. Migração efetiva de save, rejeição de compras concorrentes, leitura de CEFR no app e publicação da fila de recibos são casos de C1 para os futuros adaptadores. A regra de CEFR nesta proposta é de fronteira de escrita. [C1 e dependências](../../specs/W24/contratos.md#7-c1-e-dependências-entre-frentes)

## Tamanho dos dados de exemplo

Medição com `Buffer.byteLength(JSON.stringify(objeto), 'utf8')`, conferida contra `jsonBytes` do W01. JSON compacto, sem mídia, cabeçalhos de lote nem índices.

| Dado | Bytes |
|---|---:|
| Catálogo e manifesto | 5.176 |
| Candidato a quest e variantes | 5.692 |
| Projeção do save | 3.657 |
| Evidência, evento W01 e recibo | 4.025 |
| Recibo de conclusão, isolado | 2.907 |
| Evento W01, isolado | 537 |
| Recorte legado | 792 |
| Casos de recuperação | 1.604 |

Custo, latência e FPS permanecem **a medir** pelos protocolos das pesquisas #169/#170 e pelo C3. A auditoria mede apenas os bytes da fixture.

## Repositório

- `VITEST_MAX_WORKERS=1 npx vitest run src/lib/specs.test.ts` passou com 22 testes.
- `export VITEST_MAX_WORKERS=1 && npm run check && npm run build` passou. TypeScript e lint concluídos, 78 arquivos de teste verdes, 971 testes aprovados e 3 ignorados. O build local gerou `dist/artifact.html`.
- `git diff --check mission/168...HEAD` passou. Os arquivos da entrega estão em `docs/`.

## Rechecagem do teste de UTF-8

Na rodada seguinte do orquestrador, o caso dos 600 ditados em japonês em `src/lib/events.test.ts:217` excedeu o limite padrão de 5 s. Repeti o caso isolado em 04/12/2026 com `VITEST_MAX_WORKERS=1 npx vitest run src/lib/events.test.ts --testNamePattern='600 ditados em japonês'`. O Vitest registrou 5.257 ms e a mesma falha de tempo, sem falha de asserção. O teste usa um armazenamento que serializa e desserializa a fila inteira a cada inserção. O diff com `fb1733766559` confirma que o teste, o log de eventos e a configuração de verificação eram idênticos aos da base.

A verificação completa passou com um worker e limite de 30 s por teste configurado pela linha de comando. Esse é o limite que o caso vizinho de 1.200 eventos já declara no próprio teste. Os contratos e as fixtures desta entrega continuam em Markdown, e a configuração padrão do Vitest continua com o limite de 5 s para o caso dos 600 ditados.

```sh
export VITEST_MAX_WORKERS=1
npm run check -- --testTimeout=30000 && npm run build
```

```text
Test Files  78 passed (78)
     Tests  971 passed | 3 skipped (974)
  Duration  120.82s (tests 77%, import 13%, transform 8%, worker 2%)

✓ built in 11.01s
dist/artifact.html 7615 KB
```

O build gerou o HTML apenas localmente. O prazo padrão ainda pode falhar sob carga no servidor compartilhado.
