# Ponte LanguageTool: primeira execução com servidor real (I-116, P3)

Data: 2026-12-03. Onde: Mac do Caio (a nuvem não alcança o servidor). Servidor: `docker run -d --rm -p 8010:8010 erikvl87/languagetool`
(LanguageTool 6.8, build 2026-11-25), local, sem mandar texto para fora. Ponte: `node scripts/lt/check.ts de amostra.txt` (Node 26).

## Amostra

Cinco produções curtas escritas para o teste (não são do Caio), com 12 erros típicos de B1 plantados:

```text
Gestern ich bin in die Stadt gegangen und habe ein neues Buch gekauft. Ich habe ein Fehler gemacht, weil das Buch war zu teuer.

Ich habe mit meine Freund über die Arbeit gesprochen. Er sagt dass er eine neue Stelle suchen will, weil sein Chef ist nicht nett.

Wenn ich mehr Zeit hätte, würde ich jeden Tag Deutsch lernen. Leider muss ich viel arbeiten und habe keine Zeit für den Kurs und für die Hausaufgabe.

Die Kinder spielt im Garten und der Hund laufen hinter dem Ball. Meine Mutter hat gesagt das wir um sechs Uhr essen. Ich freue mich auf das Wochenende, weil wir fahren in die Berge.

Ich interessiere mich für die Geschichte von Deutschland. Ich habe viele Bücher über das Thema gelest und ich denke das es sehr wichtig ist.
```

## Resultado

`5 produções, 4 erros aproveitáveis`. Pedido `cards.add` gerado com 4 cards (status `pending`, para a caixa de entrada):

| Erro plantado | Achou? | Card |
|---|---|---|
| ein Fehler (acusativo) | sim | Ich habe **einen Fehler** gemacht… (Concordância) |
| mit meine Freund (dativo) | sim | Ich habe mit **meinem** Freund… (Caso/Declinação) |
| sagt dass (vírgula) | sim | Er **sagt, dass**… (categoria saiu como "Ordem das palavras": rótulo errado, ver abaixo) |
| gelest | sim | …über das Thema **gelesen**… (Ortografia) |
| Gestern ich bin (V2) | não | |
| weil das Buch war / weil sein Chef ist / weil wir fahren (verbo no fim) | não (vírgula antes de *weil* já existia) | |
| Die Kinder spielt / der Hund laufen | não na frase longa; numa frase curta ("Die Kinder spielt.") o LT marca `SUBJECT_VERB_AGREEMENT`, mas sem sugestão, e a ponte descarta erro sem correção | |
| gesagt das wir (*dass*) | não | |
| die Hausaufgabe (singular) | não (é estilo, aceitável) | |

## Leitura

- O LanguageTool local funciona e a ponte produz o pedido certo. Pega bem caso, artigo, regência de preposição,
  vírgula de subordinada e ortografia; não pega ordem de palavras (V2, verbo no fim), o erro mais típico de B1–B2.
- Logo, ele complementa o recast do Claude (W06), não substitui: o recast continua sendo a fonte para ordem de palavras.
- Ajuste pequeno pendente: a vírgula antes de *dass* veio como "Ordem das palavras" no texto longo (o id da regra casou com `NEBENSATZ` em `RULE_HINTS`); na frase isolada o LT usa `SUBJUNKTION_KOMMA`/PUNCTUATION, que a ponte descarta. Vale decidir se vírgula de subordinada vira card (para B1 ela marca a oração subordinada).
- Uso real: o Caio cola as produções dele num arquivo, roda a ponte no Mac e grava o JSON com `ArtifactData set` em
  `data/users/me/l-de/inbox` (docs/agent-api.md). Nada foi gravado no `db` nesta execução.
