---
name: criar-reencontro
description: Amplia a revisão espaçada dentro do enredo do RPG do idiomas (reencontros com NPCs que pedem o termo vencido) editando src/data/rpg/revisao/<lingua>.json: pistas de sentido, quem pede, quando e onde. Use para "revisão espaçada no jogo", "reencontro", "NPC que revisa palavra", "levar a revisão para outro idioma".
---

# Reencontros de revisão em dado

Como funciona: `src/lib/rpg/revisao/README.md` (a fila é a do FSRS, a nota sai por `rateCard`; nunca crie card nem mexa em `fsrs.ts`/`schedule/**`). Dados: `src/data/rpg/revisao/<lingua>.json` (formato em `src/lib/rpg/revisao/dados.ts`).

1. **Pista de sentido (dica)** para um lema que aparece nas histórias: chave = lema normalizado (minúsculas, sem artigo, ä→ae, ö→oe, ü→ue, ß→ss), com `A0`, `B1` (na língua-alvo, descrevendo sem dizer a palavra nem flexão ou composto dela), `pt` e `contexto` (pt, a cena). Um aprendiz A0 precisa entender a A0.
2. **Quem pede**: o lema precisa casar com as `raizes` de um perfil (pedaço da palavra em minúsculas, com acento). Prefira o NPC da história onde o termo nasceu (ex.: termos da padaria → frau-hug).
3. **NPC novo no reencontro**: perfil com `npc` do elenco (mesma língua do arquivo), `trabalho` = id do lugar da rotina, modalidades do vocabulário, `motivo/sucesso/reparo` sem citar possíveis alvos. Sem rotina em `routines.ts`? Acrescente `agendas[npc]` (dias 0–6, horário, lugar).
4. **Outro idioma** (ex.: fr para Saint-Claire): crie `<lingua>.json` com os 6 modelos, `evocacao`, dicas, grupos, perfis. Sem arquivo o idioma fica só na revisão direta, por desenho. Amostra antes de escalar: 1 perfil + poucas dicas, sim do Caio, depois o resto.
5. **Valide**: `npx vitest run src/lib/rpg/revisao` (forma, dica que entrega a resposta, NPC fora do elenco, perfil que nunca estaria disponível). Para termo novo, acrescente um caso no teste "vira reencontro" de `dados.test.ts`.
