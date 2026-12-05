# Evidências da t4 — issue #322 (#137)

**Data:** 05/12/2026. **Escopo:** exclusivamente documental; nenhuma medição de produto ou captura nova nesta parte.

A base da tarefa é `fb14668` (`mission/137`); a main consultada por `git fetch origin main` está em `358edb1`. Sem `gh` disponível. Os PRs #164 e #237 já integram a main consultada (PWA e mundo conectado); apenas histórico e código lidos, sem alegação de publicação. O código da integração #137 é a fotografia de `716f397` com ajuste de timeout léxico herdado das partes anteriores. Não foi incorporada main nem alterada essa mudança de teste.

A leitura de [debate](../../fronteira/debate.md), [diagnóstico](../../fronteira/diagnostico.md) e [visão/metas](../../fronteira/visao-metas.md) determinou todas as missões. Evidências de produto anteriores ficam nas fontes originais, entre elas as [capturas da proposta B](../../fronteira/capturas/) e a [comparação da Plaza Mayor](../issue-115/README.md); não são medições desta parte. A referência de #122 fica em `9b6b6ef:docs/specs/W22-mundo-conectado.md`; PWA em `1d839e4:docs/reviews/2026-12-04-W22-pwa.md`. Números W25/D-95…D-102 definidos após conferir refs; a colisão W24 da #168 com o nome W24 da #122 foi registrada, não renumerada por esta missão.

## Verificação de documentação

- `npx vitest run src/lib/specs.test.ts`: exit 0; 1 arquivo, 22 testes aprovados.
- Auditoria local em Python 3 (leitura de Markdown/JSON e `git show fb14668:<arquivo>`): 7 missões com todos os 9 campos e 36 itens de aceite; I/E/R e ordem iguais à t3; cinco entregas marcadas na W25. O conteúdo antigo de DECISIONS é prefixo idêntico byte a byte; cada linha histórica do ROADMAP está intacta, salvo anotações W19/W21 que mantêm o texto anterior. 8 ADRs novas únicas com Decisão/Motivo/Gatilho para rever. JSON válido e registros anteriores idênticos, apenas `updated` e a entrada W25. Links relativos e âncoras dos arquivos novos, seção de roadmap e ADRs novos existem. Inspeção do grafo e dos marcos não encontrou dependência circular; escritores compartilhados estão serializados no quadro de propriedade.
- `git diff --check fb14668 HEAD`: sem problemas.
- `git diff --name-only fb14668 HEAD -- src server scripts public package.json package-lock.json`: vazio. O delta da t4 é de seis arquivos exclusivamente documentais. Comparar por `git diff --stat mission/137 HEAD`; não há branch local `main`. A comparação `git diff origin/main...HEAD` inclui o timeout de `src/data/lang/lex.test.ts` herdado de t1/t2. A comparação direta dos dois tips também inclui o desenvolvimento independente posterior da main. Não desfazer essas entregas nem fazer merge nesta parte.
- Segundo fetch, depois do check: `origin/main` passou a `72883b5`; continua com D-94 como maior ADR, W24 como maior W (W22-mundo-conectado no nome do arquivo). Novos PRs de profissões, coleções, lugares/portas do RPG e Nikolaus (#316, #319, #326, #329, #330, #331) não mudam o contrato da lista: M6 reaproveita o que já veio dos donos. Não rerodei testes na main; t5/integração final conferirão a base do PR.

### Verificação completa (base da t4)

Node v24.23.0 / npm 11.21.3. Uma execução integral, após o commit documental `520521a`: `npm run check && npm run build` → **exit 0**. TypeScript e oxlint sem falhas. Trecho da saída:

```text
> idiomas@1.0.0 check
> tsc -p . && npm run lint && vitest run

> idiomas@1.0.0 lint
> oxlint -c .oxlintrc.json --deny-warnings src scripts server

 RUN  v5.1.2 /work/repo

 Test Files  75 passed (75)
      Tests  949 passed | 3 skipped (952)
   Start at  01:16:04
   Duration  62.03s (tests 67%, transform 20%, import 11%, worker 2%)

> idiomas@1.0.0 build
> vite build && node scripts/artifact.mjs

vite v8.4.1 building client environment for production...
✓ 625 modules transformed.
dist/index.html  2,133.14 kB │ gzip: 649.86 kB
✓ built in 4.46s
dist/artifact.html 7525 KB
```

`wc -c dist/index.html dist/artifact.html`: 2.133.143 e 7.705.655 bytes respectivamente. Artefatos locais ignorados pelo git, não publicados. Build não é laudo de disponibilidade, FPS ou uso real. Nada de login, dados pessoais, operação no magalu, aparelho físico ou novo consumo de API nesta etapa.

**Próxima ação:** revisão t5 / integração final pelo orquestrador; em seguida disparar M1. Não executar as missões nesta parte.
