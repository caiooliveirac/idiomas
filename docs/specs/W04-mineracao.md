# W04 · Mineração 2.0 em mídia real

Estado: **concluído** (fatia 1 mergeada no PR #25 e publicada no Artifact v15; fatia 2 decidiu o PDF em D-17). Branch `claude/project-thread-xtw76w`.
Dono: `src/views/Studio.tsx`, `src/lib/subs.ts`, `src/lib/mining/*`, `src/views/MinedCtx.tsx` (novo, verso do card minerado).
Aditivo em compartilhados: `fsrs.ts` (campo opcional `Card.ctx`), `state.tsx` (`addCards` copia `ctx`; `delCard` apaga o clipe; `StudioSess` ganha `topic/url/lic/rate/pre`; `LangProfile.mineCap`), `prompts.ts` (`rateWordsPrompt`, `minePrompt`), `Cards.tsx` (uma linha: `<MinedCtx>` no verso).

## Problema

O Estúdio (PR #10) minerava só "frase + palavra" sem contexto, sem fonte, sem tradução da frase e sem áudio; as frases i+1 eram listadas na ordem do texto, sem critério de valor, sem limite diário e sem pré-ensino. O ROADMAP pede a frase minerada rica do asbplayer, pré-ensino antes do consumo e regras de seleção (FINDINGS I-23, I-26, I-27, I-28).

## Escopo

**Entra**
- Frase minerada rica (`Card.ctx: MineCtx`): texto (front), tradução da frase (`tr`), lema/glosa/PT da palavra, frase anterior e seguinte (raio 1 fala/10 s, regra do `surroundingSubtitles` do asbplayer), início e fim em segundos, fonte (título), link https, licença, tema, dificuldade estimada 1–5, motivos da escolha em português, id do clipe.
- Pré-ensino antes do play: painel "Antes de dar play" com as 5–10 palavras novas que mais sobem a cobertura desta mídia (seleção gulosa até 98%, como o modo COVERAGE_PCT do anki_miner), cobertura atual → depois, "Aprender" (vira card com a frase) ou "Já sei" (entra no mapa), significados pelo Claude sob demanda.
- Seletor (`selectSentences`): número de palavras novas domina (i+1 antes de i+2; 3+ sai), valor da palavra-alvo = repetição na mídia (narrow input) + frequência geral e relevância de tema (avaliação do Claude) + ligação com erros do recast; comprimento alvo 5–14 palavras; reforço de 1–2 palavras em aprendizado (AnkiMorphs); uma frase por palavra-alvo; limite diário (`prof.mineCap`, padrão 15); nomes próprios prováveis fora (exceto em alemão).
- Avaliação de palavras pelo Claude (`rateWordsPrompt`): f 1–5, rel 0–2, skip, lema, glosa, PT. Só interpreta; o código decide (D-02). Cache na sessão (`s.rate`).
- Recorte de áudio da mídia local (Web Audio + MediaRecorder Opus 24 kbps, como asbplayer/mpvacious), em fila e em silêncio, guardado em `l-<lang>/clips/<id>`; "▶ Áudio original" no verso do card.
- Importar EPUB sem dependência (ZIP lido à mão + `DecompressionStream('deflate-raw')`), capítulo a capítulo com cobertura por capítulo; DRM recusado com mensagem.
- Tema da mídia (Tecnologia e IA, Medicina, Outro), link e licença no início da sessão; prioridade de conteúdo do Caio entra na relevância.
- Adendo do Meta (PR #23): 1 card = 1 palavra nova (o card é da `target` de maior valor; frases com 3+ novas nunca entram); frase real antes de inventada (toda frase do Estúdio é de mídia real; o gerador de cards do Claude fica no W05/W02); critério "2000 palavras → 20 frases i+1, 0 com 3+" testado; áudio por frase (clipe original com mídia local, senão a voz do app no ▶ Ouvir); bases extras subs2srs, LingQ, HSK Nest. Clipes identificados por SHA-256 (D-36).

**Não entra**
- OCR de jogos e captura de tela (GameSentenceMiner): fora do Artifact (D-01). Registrado em FINDINGS.
- Formatos de treino do card (W05) e agendamento (W02).
- Captura de quadro do vídeo para o card (asbplayer faz): ver Pendências.
- Corte por VAD (GameSentenceMiner usa Silero/FireRed): exige modelo ONNX no bundle; a folga fixa (−0,15 s/+0,5 s) basta para legendas com tempo.

## Dados e caminhos (sempre `l-<lang>/…`)

| Caminho | Conteúdo |
|---|---|
| `l-<lang>/cards/<id>` | card FSRS com `ctx?: MineCtx` (ver `src/lib/mining/types.ts`) |
| `l-<lang>/clips/<clipId>` (`h` + 24 hex do SHA-256 do áudio) | `{ data: dataURL Opus, mime, bytes, t }`, até 180 KB (≈ 15 s a 24 kbps ocupa ~45 KB) |
| `l-<lang>/meta/studio` | sessão com `topic`, `url`, `lic`, `rate` (avaliações), `pre` (pré-ensino visto) |
| `l-<lang>` (perfil) | `mineCap` |

## Contratos

- `selectSentences(d, sents, lang, { cap, minedToday, mined, errs, ratings, allowTwo }) → Candidate[]` com `i, s, targets, target, learning, len, score, diff, why`.
- `preteach(d, sents, lang, { max=10, min=5, target=.98, ratings }) → { words: {k,w,n,first,v}[], total, covNow, covAfter }`.
- `buildCtx(cues, i, base) → MineCtx` sem campos `undefined`; `around`, `ctxLine`, `clipWindow`.
- `recordClip(url, a, b) → Blob|null`; `saveClip(code, blob) → id|null` (id = `clipId(blob)`, SHA-256), `playClip(code, id)`, `dropClip`.
- `selectSentences` também recebe `times` (pula fala < 0,6 s ou > 15 s) e ignora linhas repetidas.
- ReviewLog intocado (D-32): `ctx` mora no card, não no log.
- `parseEpub(buf) → { title, author?, chapters: { title, paras[] }[] }`; erros `not_zip`, `bad_zip`, `drm`, `no_opf`.
- Combinação com W02: `ctx` é opcional e ignorado pelo agendador; nada muda em `schedule()`.

## Plano de testes

- `src/lib/mining/select.test.ts`: ordem i+1 > i+2, valor por repetição/frequência/tema/erro, uma frase por alvo, limite diário, `mined`, `skip`, nomes próprios, ja (sem espaços) e ar (RTL); `preteach` (alvo, max, palavra única frequente, ja); `context` (raio de tempo, ctx sem undefined, janela do clipe).
- `src/lib/mining/epub.test.ts`: ZIP montado no teste com entradas guardadas e deflate; spine, `linear=no`, capa pulada, href com espaço, rubi removido, entidades, DRM recusado, ofuscação de fonte aceita; `clipMime`.
- Navegador (Playwright sobre `vite preview`, modo local sem `db`): sessões de, ja e ar com legenda .srt; mineração com um WAV local gera card com `ctx` e clipe de ~10 KB; verso do card mostra contexto e "Áudio original".

## Critérios de aceitação

- [x] Uma sessão real do Estúdio produz cards com contexto e fonte (Playwright: `ctx` com prev/next, a/b, src, url, topic, why, clip).
- [x] Pré-ensino visível antes do play (painel "Antes de dar play" acima do player; some ao tocar "Pronto, dar play").
- [x] Testes do seletor (28 testes do W04 no `npm run check`, 194 no total).
- [x] Adendo do Meta: texto de 2000 palavras → 20 frases i+1 com 1 palavra nova cada e 0 com 3+ (teste "adendo do Meta").
- [x] Funciona com legenda ja e de (e ar): capturas em de/ja/ar com candidatos e pré-ensino.
- [x] Recorte de áudio com mídia local, sem FFmpeg.
- [x] EPUB importado sem dependência nova.
- [x] PDF de texto: avaliado e rejeitado no bundle com motivo (D-17: pdf.js ~1,75 MB); alternativa colar o texto, com dica na tela.
- [x] Limite diário e motivo da escolha visíveis.

## Checklist

- [x] Spec criada e `docs/program-state.json` atualizado
- [x] Bases obrigatórias estudadas no código (asbplayer, GameSentenceMiner, topic sentence-mining, topic immersion-learning, doc do PR #10) e extras (AnkiMorphs, mpvacious, anki_miner, surasura, vocabsieve) registradas em FINDINGS.md
- [x] Fatia 1: seletor, pré-ensino, ctx, clipe, EPUB, integração no Estúdio e no verso do card
- [x] Ciclo 1 de crítica e refino (abaixo)
- [x] PR da fatia 1 mergeado (#25) e Artifact publicado (versão 15, capacidades guardadas db, user, sample, tts, dictation)
- [x] Ciclo 2 de crítica e refino (abaixo)
- [x] Adendo do Meta aplicado (regra 1 card = 1 nova, critério de 2000 palavras, SHA-256 dos clipes, seção Handoff)
- [x] Evento `mine` no log do W01 (com `diff` e `topic`)
- [x] Fatia 2: PDF rejeitado com motivo (D-17) e dica de colar o texto

## Ciclos de crítica

**Ciclo 1 (contra AnkiMorphs e asbplayer).**
1. Frases com 2 palavras novas marcavam as duas como "vistas" e só mineravam a primeira, sumindo com a segunda da fila. O `card_score` do AnkiMorphs trata cada morfema desconhecido como alvo próprio. Refino: `Candidate.target` (a de maior valor) vira o card e só ela entra na deduplicação; a outra continua elegível em outra frase. Teste "frase com 2 novas…".
2. Nomes próprios (Maria, Rafael) contavam como palavra nova e geravam i+1 falsos. O AnkiMorphs ignora nomes pelo POS do spaCy; sem spaCy (D-01), heurística: maiúscula fora do início da frase em línguas que não capitalizam substantivos; o alemão fica de fora. O Claude pode marcar `skip`. Teste "nomes próprios…".
3. O botão "Minerar frase" (escolha manual) não levava motivo. Refino: herda o motivo do seletor ou "escolhida por você".

**Revisão do Codex no #25 (PR #33).** 1) Duas palavras novas muito repetidas venciam o bônus fixo do i+1; agora a ordenação compara primeiro o número de novas (teste "revisão do Codex"). 2) O limite diário só valia para a lista automática; agora vale em `mine()`, para todas as entradas, com aviso de quantas ficaram de fora.

**Ciclo 2 (contra subs2srs, adendo do Meta e D-36).**
1. O subs2srs (`WorkerSubs.cs`) descarta linhas duplicadas (`ExcludeDuplicateLinesEnabled`) e falas mais curtas ou mais longas que um limite (`ExcludeShorterThanTime`/`ExcludeLongerThanTime`). Aqui, refrões de música e legendas duplicadas viravam candidatos repetidos, e falas de 30 s geravam clipes cortados no teto de 15 s. Refino: `selectSentences` ignora repetidas e recebe `times`. Testes "refino do ciclo 2".
2. O id do clipe era aleatório; D-36 pede mídia por hash. Refino: `clipId()` = SHA-256 do áudio; o mesmo trecho minerado duas vezes ocupa um documento só. Teste `clipId`.
3. Verificado o critério do Meta com corpus sintético de 2000+ palavras (20 i+1, 20 com 2 novas, 20 com 3 novas): com limite 20 saem as 20 i+1; nenhuma com 3+ aparece em nenhuma configuração.

## Limites conhecidos

- Árabe: clíticos (لِلطبيب = para o médico) contam como palavra nova mesmo com الطبيب conhecido. A lematização é do W03.
- O clipe precisa tocar o trecho em tempo real (como no asbplayer); com 15 frases mineradas de uma vez, a fila leva ~1 min em segundo plano. Safari sem `MediaRecorder` Opus: o card fica sem clipe.
- O clipe ocupa espaço no `db` do Artifact (~3 KB/s). Se o banco encher, `put` já avisa "Banco cheio".

## Pendências (ideias fora do escopo do ROADMAP, não bloqueiam o fechamento)

- Teste em uso real: um podcast de IA em alemão com legenda e áudio local; observar se o pré-ensino e o limite de 15 ajudam.

- Captura de quadro do vídeo (canvas) como imagem opcional do card: precisa da capacidade `assets` e do critério de imagem não decorativa (D-35, W07).
- Clipes no `assets` em vez do `db` se o banco apertar.

## Próxima ação

Nenhuma obrigatória: todos os itens do W04 estão feitos ou rejeitados com motivo. Se o Caio pedir, começar pela captura de quadro (com `assets`) ou pelo teste em uso real.

## Handoff (D-31)

**Arquivos.** Novos: `src/lib/mining/{types,select,preteach,context,clip,epub}.ts`, `select.test.ts`, `epub.test.ts`, `src/views/MinedCtx.tsx`, esta spec. Alterados: `src/views/Studio.tsx`; aditivo em `fsrs.ts`, `state.tsx`, `prompts.ts`, `Cards.tsx`, `FINDINGS.md`, `docs/program-state.json`.

**Testes.** `npm run check` → `Test Files 12 passed`, `Tests 194 passed` (28 do W04). `npm run build` → `dist/artifact.html 657 KB`. Playwright (`vite preview`, modo local): de/ja/ar com candidatos e pré-ensino; card minerado com `ctx` completo e clipe `l-de/clips/h77e68f…` (~10 KB por 3 s).

**Marcas.**
- [INSPIRADO EM: asbplayer, https://github.com/asbplayer/asbplayer, MIT] contexto por raio e gravação silenciosa do clipe.
- [INSPIRADO EM: AnkiMorphs, https://github.com/mortii/anki-morphs, MPL-2.0] pontuação com desconhecidas dominando, alvo de comprimento e reforço.
- [INSPIRADO EM: anki_miner, https://github.com/0xzerolight/anki_miner, licença no repositório] seleção gulosa por cobertura e fluxo do EPUB.
- [INSPIRADO EM: mpvacious, https://github.com/Ajatt-Tools/mpvacious, GPL-3.0] Opus 24 kbps e linha "Título · tempo" (só a ideia, nenhum código copiado).
- [INSPIRADO EM: subs2srs (Ajatt-Tools), https://github.com/Ajatt-Tools/subs2srs, GPL-3.0] filtros de duplicata e duração (só a ideia).
- [IDEIA ORIGINAL] motivo da escolha visível no candidato e no verso do card; trade-off: mais texto na tela, mas o Caio entende por que aquela frase e pode discordar.
- [IDEIA ORIGINAL] pré-ensino com "Aprender / Já sei" que alimenta o mapa antes do play; trade-off: um passo a mais antes de assistir (some com "Pronto, dar play").
- [MELHORIA] i+1 do PR #10 listava frases na ordem do texto; agora a ordem tem critério e limite (evidência: testes de ordenação e de limite).

**O que não foi feito.** PDF no bundle (D-17); nada (o W01 já emite `mine` e `encounter` no Estúdio; o W04 acrescentou `diff` e `topic` ao `meta` do `mine`); captura de quadro do vídeo; corte por VAD; edição da frase antes de minerar (juntar com a vizinha).

**5 formas de falhar.**
1. Navegador sem `MediaRecorder` Opus ou sem `createMediaElementSource` (Safari antigo): o card fica sem clipe, em silêncio. Mitigação: `canClip()` e remoção do id quando falha.
2. O banco do Artifact enche com clipes: `put` avisa "Banco cheio"; mitigação futura é migrar o clipe para a capacidade `assets`.
3. Legenda automática sem pontuação junta frases longas demais e o seletor as pune por comprimento, deixando poucas candidatas. Mitigação: `mergeSentences` corta em 220 caracteres e 1,6 s de pausa; o Claude pode reavaliar.
4. Mapa de palavras pequeno (< 300) faz quase tudo parecer novo: poucas i+1 e pré-ensino com palavras triviais. Mitigação: "Já sei" no pré-ensino e o aviso "Seu mapa ainda é pequeno".
5. Avaliação do Claude errada (frequência ou skip): só muda a ordem, nunca cria card sozinha (D-02); o Caio vê o motivo.

**3 pontos fracos e mitigação.**
1. Sem lematização, flexões contam como palavras diferentes (ar com clíticos, de com declinação). Mitigação: W03 entrega o léxico por lema; `statusOf` é o único ponto a trocar.
2. Gravar clipe exige tocar o trecho em tempo real. Mitigação: fila em segundo plano; no futuro, decodificar só o trecho com `decodeAudioData` em arquivos MP3.
3. Frequência geral vem do Claude, não de lista medida. Mitigação: W10 fornece listas de frequência e `wordValue` aceita trocar a fonte.

**Próximo passo exato.** Workstream fechado. Quem retomar: ler Pendências; o ponto de troca para lematização é `statusOf` em `words.ts` (W03) e para frequência medida é `wordValue` em `mining/select.ts` (W10).

## Pós-fechamento: histograma de frases (VocabSieve)

- [x] `tBands` em `words.ts` conta frases com 0, 1, 2 ou 3+ palavras novas distintas (aprendendo não entra; frase com menos de 3 palavras fica de fora). O Estúdio e o Ler mostram a contagem e uma frase do que fazer. [INSPIRADO EM: VocabSieve, https://github.com/FreeLanguageTools/vocabsieve, GPL-3.0, só a ideia do histograma 0T/1T/2T/≥3T]

### Ciclos de crítica
1. Contra o `BookAnalyzer` do VocabSieve: lá a janela é de 80 frases e "T" é palavra-alvo desconhecida. Aqui o texto inteiro entra de uma vez (uma sessão do Estúdio já é curta) e "nova" é o estado 0 do léxico, o mesmo critério do seletor. Contar ocorrências em vez de tipos faria "Fieber … Fieber" virar 2T; o teste prende a contagem por forma normalizada.
2. Com o mapa abaixo de 300 formas, quase tudo cai em ≥3T e a frase pareceria "difícil demais". A linha avisa que o mapa ainda é pequeno, no mesmo espírito do `verdict`.

## Pós-fechamento: frequência do W10 na escolha do alvo

- [x] `selectSentences` aceita `band` (faixa do lema em milhares, via `bandOf` do pacote `lang/<código>.json` do W10). Sem nota de frequência do LLM, o top 1.000 ganha +2,4 no valor, até 3 mil +1,2, e acima de 10 mil −1,2. A nota do LLM continua mandando quando existe (D-02: o código decide com dados, o LLM só complementa).
- [x] Porquê "top 1.000 do idioma" no chip da frase.
- [x] Studio carrega o pacote por idioma; sem pacote, o comportamento anterior fica igual.
- [x] Testes: bandBonus, alvo do top 1.000 primeiro, nota do LLM prevalece.
