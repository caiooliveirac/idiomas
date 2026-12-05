# W18 · Itens postergados do checklist (2026-12-03)

Pedido do Caio: rever `docs/INSIGHTS-CHECKLIST.md` sempre e implementar o que ficou postergado, parcial ou ausente, em ondas, atualizando o checklist a cada PR. Fora daqui: áudio do Tatoeba/Common Voice e tudo que pede rede bloqueada na nuvem (thread "Melhorar dados e nível do alemão", no MacBook). Decisões na faixa D-70+ para não colidir com threads paralelas.

## Leitura do checklist no início (main em fbce8d0)

IDs: 83 implementados, 9 rejeitados, 7 parciais, 3 processo (1 aberto). Abertos: I-21, I-28, I-61, I-62, I-75, I-88, I-108, I-117. Bases abertas: 7 de 49 (EdNet, CardOverflow, OPUS, Leipzig, Common Voice, FLEURS, OMW/CEFR-J/KELLY).

| Item | Onde fica | Motivo |
|---|---|---|
| I-28 PDF | onda 1, nuvem | variante compatível com a D-17: leitor próprio, sem pdf.js |
| I-75 ciclos | onda 1, nuvem | a regra vira teste no `npm run check` |
| CardOverflow | onda 1, nuvem | o repositório real é `dharmaturtle/CardOverflow` (o link antigo pedia login porque não existe) |
| I-21 sentido, registro, colocação | onda 2, nuvem + Mac | OMW (sentidos com glosa PT) e UD (colocações) abrem na nuvem; registro vem das tags do Kaikki, no Mac |
| OMW, CEFR-J | onda 2, nuvem | raw.githubusercontent abre na nuvem |
| I-61, I-62, I-117, OPUS, Leipzig, FLEURS, Common Voice, EdNet | Mac | rede bloqueada ou áudio (fora deste pedido) |
| I-88, I-108 | uso real | só se provam com a semana de uso do Caio |

## Checklist

- [x] Onda 1 · I-28: PDF de texto no Estúdio sem dependência (`src/lib/mining/pdf.ts`, ~11 KB no bundle), mesmo fluxo do EPUB; escaneado, cifrado e fonte sem ToUnicode recusados com mensagem (D-71)
- [x] Onda 1 · I-75: regra de 2 ciclos e 3 repositórios verificada em `src/lib/specs.test.ts`, com lista congelada que só encolhe (D-70)
- [x] Onda 1 · CardOverflow estudado no código (README, `CardOverflow.Pure/Example.fs`, `Stack.fs`, `Projection.fs`)
- [x] Onda 1 mergeada (PR #80)
- [x] Onda 2 · I-21: sentidos com glosa PT (OMW) e colocações (UD) para os 25 idiomas em `lang/<c>.lex.json`, na ficha da palavra (D-72); cobertura em `docs/data/lex.md`
- [x] Onda 2 · I-21, registro: código pronto (`lexlib.kaikki_register`, testado), mas o kaikki.org é bloqueado na nuvem e na VM do Mac; sai quando `python3 scripts/data/build_lex.py all` rodar no Mac com rede (thread de dados). **Rejeitado aqui, com motivo: rede.** #371: marca reconcilia a rejeição já registrada no [#81 / 93269eb](https://github.com/caiooliveirac/idiomas/commit/93269eb), não a entrega do registro; I-21 continua aberto no [checklist de insights](../INSIGHTS-CHECKLIST.md), postergado por D-102.
- [x] Onda 2 · OMW e CEFR-J em uso (CEFR-J: 5.058 lemas do inglês)
- [x] Checklist atualizado a cada onda

## Ciclos de crítica

**Ciclo 1 (PDF, contra pdftotext, pdf.js e PDFs reais).** Primeira versão lia só Flate. Rodada em três produtores: Chrome (fontes CID com ToUnicode, object streams: ok), LibreOffice (ok) e ReportLab, que falhou com "sem texto" porque usa a cadeia `[/ASCII85Decode /FlateDecode]`; entrou a cadeia de filtros com ASCII85 e ASCIIHex. Comparado ao `pdftotext`, o texto das páginas saía com o cabeçalho e o rodapé corridos misturados às frases (título do livro, "Seite 12"), o que viraria card lixo: entrou `dropRunning`, que tira linhas das bordas repetidas (números trocados por #) em metade ou mais das páginas. Streams com bytes depois do fim do zlib (comuns em PDFs reais) faziam o `DecompressionStream` lançar erro e perder a página inteira; o leitor agora fica com o que saiu antes do erro. O pdf.js continua rejeitado pelo peso (D-17): o leitor próprio custa 11 KB.

**Ciclo 2 (regra de ciclos, contra as 16 specs).** A primeira regex só via `**Ciclo N`; metade das specs usa `### Ciclo N`, e a contagem dava falso negativo. A lista congelada nasceu com 8 specs; o próprio teste mostrou que W02 já cumpria a regra de repositórios, W06 a de ciclos e W12 a de repositórios, e eles saíram dela. A lista só pode encolher: se uma spec antiga passa a cumprir a regra, o teste falha até o nome sair.

**Ciclo 3 (sentidos, contra amostras de de e es).** Amostra de 30 lemas da primeira geração: glosas repetidas por maiúscula e plural ("Hospital, hospital, Hospitais"), definições no lugar de glosa ("Cabeça e pescoço"), nomes próprios com sentido inventado (Johannes → "john", London → "londrina"), sentido inglês redundante ao lado do português ("Punkt": ponto · point) e a mesma glosa em três sentidos ("interpretação"). Correções: `tidy` (minúsculas, sem plural de outra glosa, sem expressões de 3+ palavras), nome próprio com maiúscula fica fora, sentido só em inglês entra apenas se não há PT ou se é o dominante (fair → "just"), e cada glosa aparece uma vez. O inglês ganhou "bank" de volta: o pacote o marca como nome próprio (EWT) e o filtro de classe o descartava.

**Ciclo 4 (colocações, contra os 25 treebanks).** O árabe saiu com 2 colocações: o UD (PADT) traz lemas vocalizados e o pacote não; o encontro passou a ser pela forma normalizada (`norm_form`), mantendo a grafia vocalizada na exibição (ajuda a ler). O tailandês saiu com 0: o TUD não tem lema (usa-se a forma) e o pacote não tem classe (vale qualquer lema). O coreano mostrava "길 알리+어+주+어": o lema do UD é o eojeol segmentado, e agora fica só o primeiro morfema, como no pacote. O sintagma preposicional saía partido ("auf sitzen Bank"); agora fica junto ("sitzen auf Bank").

## Marcas

- [INSPIRADO EM: pdf.js, https://github.com/mozilla/pdf.js, Apache-2.0, rejeitado pelo peso (D-17); serve de régua do que um leitor completo cobre e este não (Type3, `/Differences`, ordem por posição)]
- [INSPIRADO EM: Poppler pdftotext, https://poppler.freedesktop.org/, GPL, usado só como referência de saída nos testes manuais]
- [INSPIRADO EM: CardOverflow, https://github.com/dharmaturtle/CardOverflow, sem licença declarada, só leitura (I-123)]
- [INSPIRADO EM: Open Multilingual Wordnet, https://github.com/omwn/omw-data, licenças abertas por wordnet, reuso dos dados]
- [INSPIRADO EM: Sketch Engine / logDice (Rychlý 2008), método publicado, para ordenar colocações]
- [IDEIA ORIGINAL: PDF em blocos de ~1.500 palavras como "capítulos", com a cobertura de cada bloco antes de abrir; trade-off: o corte não respeita capítulos reais, mas o PDF não os marca de forma confiável]

## Handoff

- **Onda 2:** `scripts/data/lexlib.py`, `scripts/data/build_lex.py`, `scripts/data/test_lexlib.py`, `src/data/lang/lex.ts`, `src/data/lang/lex.test.ts`, `src/data/lang/lex/*.json`, `docs/data/lex.md`, `src/views/WordSheet.tsx`. Publicar com `files: {"lang/<c>.lex.json": "src/data/lang/lex/<c>.json"}` para os 25.
- **Arquivos (onda 1):** `src/lib/mining/pdf.ts`, `src/lib/mining/pdf.test.ts`, `src/lib/mining/fixtures/arztbesuch.pdf` (gerado pelo Chrome), `src/views/Studio.tsx`, `src/lib/specs.test.ts`, `src/node-test.d.ts`.
- **Testes:** `npm run check`.
- **Não feito:** OCR de PDF escaneado (fora do Artifact, D-01); fontes Type1 com `/Differences` sem ToUnicode saem só pelo WinAnsi.
- **5 formas de falhar:** (1) PDF de duas colunas sai na ordem do content stream, que pode intercalar colunas; (2) fonte Type3 ou com codificação própria sem ToUnicode cai no aviso de "codificação" mesmo quando parte do texto seria legível; (3) PDF muito grande (> 50 MB) em celular pode estourar memória na conversão para string; (4) hifenização de palavras com maiúscula no meio (substantivos alemães quebrados antes da maiúscula) não é desfeita; (5) cabeçalho que muda a cada página (nome do capítulo corrente) só sai se repetir em metade das páginas.
- **3 pontos fracos e mitigação:** (a) ordem de leitura → ordenar os blocos por posição (Tm/Td) se o Caio usar PDFs de artigo em colunas; (b) `/Differences` → mapear os nomes de glifo mais comuns (Adobe Glyph List curta) se aparecer PDF assim; (c) sem teste ao vivo → abrir um PDF real no app publicado e registrar aqui.
