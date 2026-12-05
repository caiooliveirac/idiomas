# #370 · Peso e tempo do build (t3 da missão #366)

Build D-86 **934eac4-938864e75b** (versão local medida; 05/12/2026). Duas execuções completas, 24 pares frio/quente e 48 visitas cada, saída 0. Sem publicação ou uso real. O laudo compartilhado do fechamento M1 contém o método, tabelas mediana/pior, comparação entre execuções, controle negativo, achados por missão e proposta de decisão D-104.

- [Laudo principal](../issue-366/medicao.md) e [JSON da execução 2](../issue-366/medicao.json).
- [Execução 1 — JSON](medicao-1.json) e [tabela](medicao-1.md), preservados antes de repetir; [log 1](execucao-1.log) e [log 2](execucao-2.log).
- [Conferência independente dos valores brutos dos dois JSONs](conferencia-medicoes.log).
- [Orçamento — build atual verde, base 6% menor vermelha, restauração verde](orcamento.log).
- [Check e build finais](check-build.log), 134 arquivos, 1534 testes verdes, 3 skips preexistentes; [check anterior, antes do refinamento da segunda visita](check-build-anterior.log).
- Ciclos reais: [resposta de erro sem loadingFinished](diagnostico-rede.log) → [par reexecutado](diagnostico-rede-refinado.log); [timeout de Network.enable na nova aba](diagnostico-cdp-nova-aba.log) → [par mesma aba](diagnostico-cdp-mesma-aba.log). Esses ensaios intermediários não integram a estatística definitiva.

O script de medição é autônomo em scripts/pwa/medir.mjs; o orçamento em scripts/pwa/orcamento.mjs e orcamento-base.json. Não houve mudança em src/, server/, package.json, portão t1 ou roteiros W22; CI só ganhou o passo de orçamento pós-build (passo estrito de 16 MB mantido). Nenhuma edição de DECISIONS.md ou das caixas W26. Próximo passo: revisão independente t5 e integração da missão, depois conferências reais com os donos M3/M5/M6.
