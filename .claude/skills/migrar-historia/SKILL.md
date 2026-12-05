---
name: migrar-historia
description: Migra um pacote de história escrito em TypeScript (src/lib/rpg/packs/*.ts) para o formato de dados "historia/1" sem mudar uma fala, com prova de ida e volta. Use para "migrar pack para JSON", "tirar conteúdo do código".
---

# Migrar um pacote TS para JSON

Exemplos feitos: `packs/padaria.ts` (história de Diário) e `packs/misterio-pao.ts` (arco em 3 capítulos, falas repartidas por capítulo) → `src/data/rpg/historias/`.

1. **Elegível?** O exportador (`src/lib/rpg/conteudo/exportar.ts`) cobre pacote com histórias de Diário cujo `QuestDef` não depende do nível e sem `sceneFor`, `visita`, `bonds`, `saudacoes`, `visitantes` ou `colecoes` (`arcos` já entra: capítulo sem `diario`, falas de cada capítulo na sua história). Se tiver, pare: esse campo precisa entrar no formato antes (fatia própria, decisão em docs/conteudo/DECISOES.md).
2. **Congele a versão antiga**: teste temporário que grava `{items, npcs, diario, fatos, memoria, quest, falas, fim}` do pacote em `src/lib/rpg/conteudo/fixtures/<pack>-ts.json` (ver o da padaria). Esse arquivo fica no repo como prova.
3. **Exporte**: teste temporário chamando `exportarPacote({...})` e gravando `src/data/rpg/historias/<pack>.json`; passe o comentário de cabeçalho do .ts para `notas` (fatos reais × ficção). Apague os testes temporários.
4. **Troque o .ts** por reexportação via `pacoteJson('<pack>')`, mantendo os nomes exportados que outros módulos importam (`grep -rn "packs/<pack>'" src`). A posição em `PACKS` (stories.ts) não muda.
5. **Prove**: acrescente em `conteudo.test.ts` o teste "idêntica à versão em código" para o pacote; rode `npm run conteudo`, o teste do pacote e `stories.test.ts`. Tudo verde = nenhuma fala, passo ou item mudou (o áudio continua batendo).
