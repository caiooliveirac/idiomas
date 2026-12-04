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
