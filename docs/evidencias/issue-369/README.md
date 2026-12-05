# Evidências da parte t1 (#369) — 05/12/2026

O [laudo principal da missão #366](../issue-366/README.md) contém o comando reproduzível, esperado × observado, matriz e capturas oficiais. Build aferido: `e5401f7-96b33e298a` (D-86, commit de implementação `e5401f7`).

## Logs brutos

- [Ciclo 1 (01–03)](ciclo-1.log) e [Ciclos 2/3 (03–06)](ciclo-2.log): primeiras iterações vermelhas, mudanças explicadas na [spec W26](../../specs/W26-portao-qualidade.md).
- [Rodada 1](runner-1.log), [JSON 1](resultado-1.json), [erros 1](erros-1.log).
- [Rodada 2](runner-2.log), [JSON 2](resultado-2.json), [erros 2](erros-2.log).
- [Rodada 3](runner-3.log), [JSON 3](../issue-366/resultado.json), [erros 3](../issue-366/erros.log), [matriz 3](../issue-366/matriz.md).
- [Tempos e códigos de saída](rodadas.status): três rodadas seguidas, 7 casos / 10 execuções verdes em cada, zero exceções de página e zero erros inesperados. O runner filho sabotado do caso 07 reprova intencionalmente; sua saída está dentro dos logs das três rodadas.
- [Check padrão inicial](check-padrao.log): timeout sob carga em teste RPG preexistente. [Diagnóstico com timeout explícito + build](check-timeout-30s-build.log): verde. [Check e build padrão finais](check-padrao-repetido.log): saída 0, sem mudança de timeout ou fonte.
- [Revisão W22 intocada](revisao-e2e.log): blocos 1–8 verdes; bloco 9 vermelho por duas consultas 503 ao corpus ao abrir o jogo no Artifact local. [Diagnóstico das URLs](diagnostico-artifact.log). Não há `OK:` final; encaminhamento M6/M5/M3 no laudo, sem mascarar a regressão.

## Capturas

As imagens estão no diretório de evidência da missão, sem duplicar binários.

![Primeira tarefa, desktop 1280×900](../issue-366/01-importar-alvo-card--de--desktop--site-sem-ia--primeira-tarefa.jpg)

![Primeira tarefa, celular 390×844](../issue-366/01-importar-alvo-card--de--celular--site-sem-ia--primeira-tarefa.jpg)

![Card árabe RTL, celular 390×844](../issue-366/03-troca-idioma-sem-vazamento--de--celular--site-sem-ia--rtl.jpg)

Não houve publicação, teste do Artifact real ou uso de perfil de aluno.

## Rodada de correção — integração de t1 com t4

O CI verificou a combinação de #369 com #375, não a base isolada `e6aecee` do primeiro ensaio. Atualização **somente de leitura** das referências: `origin/main` continuou em `e6aecee`, `origin/mission/366` passou a `15b643f6c809aa4e29d950ea9579ae6694d2cce9`. Os dois commits t1 foram reaplicados sobre essa base (rebase local, sem merge ou publicação).

- **Antes:** a nova W26 era contabilizada recursivamente pelo gerador, além dos cinco critérios provisórios da seção M1 ainda referenciada, e o inventário versionado não refletia essa árvore. Reproduzido `inventario.md: desatualizado` na CLI (exit 1) e na mesma asserção `programState.test.ts:23` (1 falha, 32 aprovados); [log vermelho](inventario-antes.log).
- **Correção:** W26 aponta para `docs/specs/W26-portao-qualidade.md`, sem `specSection`. Migradas as cinco anotações exatas, preservadas as pendências, os donos e as provas anteriores e acrescentadas as provas parciais t1. Regerado com o script existente; 53 caixas abertas nas specs (489 fechadas), 34 nos insights (177 fechadas), sem duplicar a seção provisória M1. Eram 48/34 mais cinco provisórias em #371. Nenhuma caixa foi fechada para satisfazer o check.
- **Depois:** duas gerações iguais byte a byte, SHA-256 `373da21a7c4f858db92e082c8d499d134c21f1aefa68e7a5960fccf2fb554f18`, `--check` exit 0, Vitest focal 33/33. [Log da recuperação](inventario-depois.log); [inventário gerado](../issue-366/inventario.md).
- **Verificação comum:** em `eed03d2`, Node v24.23.0 / npm 11.21.3, `NO_COLOR=1 npm run check && npm run build` (sem flag de timeout, export de NO_COLOR para ambos) exit 0. Typecheck/lint verdes, 132/132 arquivos, 1.526 testes aprovados, 3 skips preexistentes, 81,73 s no Vitest. Site D-86 `eed03d2-1c09cd3c0c`, 3.575.563 bytes; Artifact local 9.142.689 bytes. [Log completo](check-build-integracao.log).

A correção é documental/de integração: não altera produto, servidor, gerador/testes do inventário, configuração herdada de t4, scripts PWA ou CI. As três execuções Chromium e o achado W22 continuam sendo do build histórico `e5401f7-96b33e298a`, não do novo hash de build; não foi repetido o navegador nesta rodada. t2–t5: regerar o inventário e versioná-lo junto de alterações a specs/notas/registro antes do check; manter W26 em andamento até os aceites reais.
