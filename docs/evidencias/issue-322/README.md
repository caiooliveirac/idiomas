# Evidências da t4 — issue #322 (#137)

**Data:** 05/12/2026. **Escopo:** exclusivamente documental; nenhuma medição de produto ou captura nova nesta parte.

A base da tarefa é `fb14668` (`mission/137`); a main consultada por `git fetch origin main` está em `358edb1`. Sem `gh` disponível. Os PRs #164 e #237 já integram a main consultada (PWA e mundo conectado); apenas histórico e código lidos, sem alegação de publicação. O código da integração #137 é a fotografia de `716f397` com ajuste de timeout léxico herdado das partes anteriores. Não foi incorporada main nem alterada essa mudança de teste.

A leitura de [debate](../../fronteira/debate.md), [diagnóstico](../../fronteira/diagnostico.md) e [visão/metas](../../fronteira/visao-metas.md) determinou todas as missões. Evidências de produto anteriores ficam nas fontes originais, entre elas as [capturas A/B](../../fronteira/capturas/) e a [comparação da Plaza Mayor](../issue-115/README.md); não são medições desta parte. A referência de #122 fica em `9b6b6ef:docs/specs/W22-mundo-conectado.md`; PWA em `1d839e4:docs/reviews/2026-12-04-W22-pwa.md`. Números W25/D-95…D-102 definidos após conferir refs; a colisão W24 da #168 com o nome W24 da #122 foi registrada, não renumerada por esta missão.

## Verificação de documentação

- `npx vitest run src/lib/specs.test.ts`: exit 0; 1 arquivo, 22 testes aprovados.
- Verificações documentais e resultado final do check/build registrados abaixo.
