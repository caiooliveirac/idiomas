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
