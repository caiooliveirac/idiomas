---
name: criar-historia
description: Cria ou altera uma história/quest do RPG do idiomas como DADO (JSON "historia/1" em src/data/rpg/historias/), com falas A0/B1, ajuda em 5 níveis, rotas alternativas e validação anti-softlock. Use para "criar quest", "nova missão", "nova história", "mudar uma fala", "acrescentar uma rota".
---

# Criar uma história em dado

O jogo lê `src/data/rpg/historias/<pack>.json` sozinho (registro em `src/lib/rpg/conteudo/registro.ts`). Não edite `stories.ts` nem crie `.ts` de pacote. Contrato: `src/lib/rpg/conteudo/formato.ts`. Modelo pronto: `src/data/rpg/historias/padaria.json`.

## Passos

1. **Antes de escrever** (2 min): `grep -rn '"nome"' src/lib/rpg/packs src/data/rpg | grep -i <nome>` e o mesmo em `src/lib/world/worlds.ts` para reaproveitar morador existente pelo id (elenco único). Escolha 1–2 unidades por fala em `src/lib/rpg/curriculum.ts` (`unitById`); unidade nova só no fim da lista.
2. **Copie o esqueleto** da padaria: `pack` = nome do arquivo, ids novos com prefixo do pacote (`pad-…`), `notas` separando fato real (com fonte) de ficção.
3. **Grafo**: cada nó não final tem `ajuda` com 5 textos (lembrar objetivo → pessoa/lugar → pista → glosa → solução guiada). Cada objetivo tem 2+ rotas; nenhuma rota única pode exigir skill, evento, companheiro, dinheiro ou NPC presente. Use `"feito": "<flag>"` para ação que revela fato e não repete, e `"op"` igual em rotas que pagam a mesma recompensa.
4. **Desafio** → `"desafio": {"modalidade", "alvo"}` + `"comAjuda": "<texto da versão assistida>"` + uma entrada em `falas` com o mesmo `id`, níveis A0 e B1. Regras de fala: `docs/rpg-arquiteto-falas.md` (distratores plausíveis, um porquê por opção citando a palavra, i+1).
5. **Memória e fatos**: `lembra: {npc, fato}` na passagem + a fala em `memoria[npc][fato]`; toda flag que bloqueia algo ganha frase em `fatos`.
6. **Valide**: `npm run conteudo` (forma + anti-softlock + elenco + currículo + ida e volta + áudio pago intacto + chunk da unidade na fala). Falas: skill escrever-falas. Erro vem em português com o caminho; corrija o JSON e repita. Depois `npx vitest run src/lib/rpg/stories.test.ts`.
7. **Áudio**: o mp3 da ElevenLabs é achado pelo texto exato da fala. Mudar o texto de uma fala que já tem mp3 descarta esse áudio: só mude com motivo e registre no PR. Nunca gere áudio novo pago sem pedido.
8. **PR** em branch, com o critério de pronto ("npm run conteudo verde, N rotas, M falas"). Amostra antes de escalar: uma história nova por vez até o sim do Caio no PR.
