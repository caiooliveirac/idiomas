# Peso do Artifact · motor t4 (issue #134)

| Medição de `dist/artifact.html` | Bytes |
| --- | ---: |
| Antes · `0206d77` | 7.705.634 |
| Depois · motor e opção beta | 7.761.175 |
| Diferença | +55.541 |
| Margem até 16.000.000 | 8.238.825 |

Medição por `npm run build && wc -c dist/artifact.html` no mesmo ambiente. A grade A* é código próprio e usa o three.js existente para render. O Vite mantém a execução tardia do beta e embute seu JavaScript no HTML de arquivo único. O kit embutido pelo script do Artifact é o mesmo de W21. O ensaio offline usou 7.761.176 bytes porque o build anterior à inclusão das evidências continha um caractere a mais no identificador de versão, o marcador de alterações locais.

| Região | Bytes referenciados do kit no Leve |
| --- | ---: |
| Altstadt am Markt | 988.960 |
| Landstraße | 621.164 |

Os números por região somam os tamanhos do catálogo dos arquivos usados pela fábrica provisória, incluindo os modelos e seus clipes no mesmo GLB. As receitas procedurais já estão no JavaScript. Como o Artifact carrega o kit embutido, a travessia funciona com o acesso à rede bloqueado. [Evidências da issue #134](../issue-134/README.md)
