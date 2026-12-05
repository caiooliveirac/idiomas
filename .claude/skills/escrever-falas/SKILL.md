---
name: escrever-falas
description: Escreve ou revisa falas de NPC do RPG do idiomas (A0 e B1, opções, porquês, unidades do currículo) sem quebrar áudio já pago. Use para "escrever falas", "melhorar diálogo", "revisar fala", "conferir áudio das falas".
---

# Escrever falas sem perder áudio

Regras de conteúdo: `docs/rpg-arquiteto-falas.md` (leia as 10 regras; não repita aqui). Formato: `falas` em `src/data/rpg/historias/<pack>.json` (skill criar-historia).

1. **Veja o estado**: `npm run conteudo:relatorio` regrava `docs/conteudo/falas-e-audio.md` (por pacote: com mp3, texto mudou, sem mp3; e falas sem chunk da unidade).
2. **Fala com mp3 = texto congelado.** O mp3 é achado pela chave `<pack>/<fala>/<faixa>` e pelo texto exato. Num pacote em dado, mudar esse texto reprova o portão. Melhorar a fala então é trocar `pergunta`, `opcoes`, `porque` ou `glosa`, nunca `fala`. Só mude `fala` se o Caio pedir e aceitar perder o áudio.
3. **Cada unidade em `ensina` precisa de um chunk dela na fala ou nas opções** (regra 2). Se faltar: (a) tire a unidade que a fala não ensina de verdade (1 unidade basta); (b) acrescente no fim dos `chunks` da unidade em `src/lib/rpg/curriculum.ts` uma expressão que de fato pertence a ela e aparece na fala (ex.: "Nur mit" em placas, "um halb" em quando); (c) só em fala sem mp3, reescreva a fala.
4. **Distratores**: erro que um aprendiz cometeria (número parecido, registro errado, inversão, palavra parecida, resposta de outra situação). O porquê da errada aponta a palavra que desmente.
5. **Valide**: `npm run conteudo` e, se mexeu no currículo, `npx vitest run src/lib/rpg`. Regrave o relatório e comite junto.
6. **Áudio novo** custa crédito da ElevenLabs: não gere sem pedido do Caio. Quando houver, a thread de voz dirige pelo campo `cena`.
