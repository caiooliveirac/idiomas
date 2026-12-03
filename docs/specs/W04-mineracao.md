# W04 · Mineração 2.0 em mídia real

Estado: **fatia 1 implementada** (seletor, pré-ensino, frase rica, clipe de áudio, EPUB). Branch `claude/project-thread-xtw76w`.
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

**Não entra**
- OCR de jogos e captura de tela (GameSentenceMiner): fora do Artifact (D-01). Registrado em FINDINGS.
- Formatos de treino do card (W05) e agendamento (W02).
- Captura de quadro do vídeo para o card (asbplayer faz): ver Pendências.
- Corte por VAD (GameSentenceMiner usa Silero/FireRed): exige modelo ONNX no bundle; a folga fixa (−0,15 s/+0,5 s) basta para legendas com tempo.

## Dados e caminhos (sempre `l-<lang>/…`)

| Caminho | Conteúdo |
|---|---|
| `l-<lang>/cards/<id>` | card FSRS com `ctx?: MineCtx` (ver `src/lib/mining/types.ts`) |
| `l-<lang>/clips/<clipId>` | `{ data: dataURL Opus, mime, bytes, t }`, até 180 KB (≈ 15 s a 24 kbps ocupa ~45 KB) |
| `l-<lang>/meta/studio` | sessão com `topic`, `url`, `lic`, `rate` (avaliações), `pre` (pré-ensino visto) |
| `l-<lang>` (perfil) | `mineCap` |

## Contratos

- `selectSentences(d, sents, lang, { cap, minedToday, mined, errs, ratings, allowTwo }) → Candidate[]` com `i, s, targets, target, learning, len, score, diff, why`.
- `preteach(d, sents, lang, { max=10, min=5, target=.98, ratings }) → { words: {k,w,n,first,v}[], total, covNow, covAfter }`.
- `buildCtx(cues, i, base) → MineCtx` sem campos `undefined`; `around`, `ctxLine`, `clipWindow`.
- `recordClip(url, a, b) → Blob|null`; `saveClip(code, id, blob)`, `playClip(code, id)`, `dropClip`.
- `parseEpub(buf) → { title, author?, chapters: { title, paras[] }[] }`; erros `not_zip`, `bad_zip`, `drm`, `no_opf`.
- Combinação com W02: `ctx` é opcional e ignorado pelo agendador; nada muda em `schedule()`.

## Plano de testes

- `src/lib/mining/select.test.ts`: ordem i+1 > i+2, valor por repetição/frequência/tema/erro, uma frase por alvo, limite diário, `mined`, `skip`, nomes próprios, ja (sem espaços) e ar (RTL); `preteach` (alvo, max, palavra única frequente, ja); `context` (raio de tempo, ctx sem undefined, janela do clipe).
- `src/lib/mining/epub.test.ts`: ZIP montado no teste com entradas guardadas e deflate; spine, `linear=no`, capa pulada, href com espaço, rubi removido, entidades, DRM recusado, ofuscação de fonte aceita; `clipMime`.
- Navegador (Playwright sobre `vite preview`, modo local sem `db`): sessões de, ja e ar com legenda .srt; mineração com um WAV local gera card com `ctx` e clipe de ~10 KB; verso do card mostra contexto e "Áudio original".

## Critérios de aceitação

- [x] Uma sessão real do Estúdio produz cards com contexto e fonte (Playwright: `ctx` com prev/next, a/b, src, url, topic, why, clip).
- [x] Pré-ensino visível antes do play (painel "Antes de dar play" acima do player; some ao tocar "Pronto, dar play").
- [x] Testes do seletor (23 testes do W04 no `npm run check`).
- [x] Funciona com legenda ja e de (e ar): capturas em de/ja/ar com candidatos e pré-ensino.
- [x] Recorte de áudio com mídia local, sem FFmpeg.
- [x] EPUB importado sem dependência nova.
- [ ] PDF de texto: avaliar peso do pdf.js no HTML único (fatia 2).
- [x] Limite diário e motivo da escolha visíveis.

## Checklist

- [x] Spec criada e `docs/program-state.json` atualizado
- [x] Bases obrigatórias estudadas no código (asbplayer, GameSentenceMiner, topic sentence-mining, topic immersion-learning, doc do PR #10) e extras (AnkiMorphs, mpvacious, anki_miner, surasura, vocabsieve) registradas em FINDINGS.md
- [x] Fatia 1: seletor, pré-ensino, ctx, clipe, EPUB, integração no Estúdio e no verso do card
- [x] Ciclo 1 de crítica e refino (abaixo)
- [ ] PR da fatia 1 mergeado e Artifact publicado
- [ ] Ciclo 2 de crítica e refino
- [ ] Fatia 2: PDF (ou rejeição com motivo em DECISIONS), evento `mine` quando o `events.ts` do W01 existir
- [ ] Teste em uso real com o Caio (podcast de IA em alemão)

## Ciclos de crítica

**Ciclo 1 (contra AnkiMorphs e asbplayer).**
1. Frases com 2 palavras novas marcavam as duas como "vistas" e só mineravam a primeira, sumindo com a segunda da fila. O `card_score` do AnkiMorphs trata cada morfema desconhecido como alvo próprio. Refino: `Candidate.target` (a de maior valor) vira o card e só ela entra na deduplicação; a outra continua elegível em outra frase. Teste "frase com 2 novas…".
2. Nomes próprios (Maria, Rafael) contavam como palavra nova e geravam i+1 falsos. O AnkiMorphs ignora nomes pelo POS do spaCy; sem spaCy (D-01), heurística: maiúscula fora do início da frase em línguas que não capitalizam substantivos; o alemão fica de fora. O Claude pode marcar `skip`. Teste "nomes próprios…".
3. O botão "Minerar frase" (escolha manual) não levava motivo. Refino: herda o motivo do seletor ou "escolhida por você".

## Limites conhecidos

- Árabe: clíticos (لِلطبيب = para o médico) contam como palavra nova mesmo com الطبيب conhecido. A lematização é do W03.
- O clipe precisa tocar o trecho em tempo real (como no asbplayer); com 15 frases mineradas de uma vez, a fila leva ~1 min em segundo plano. Safari sem `MediaRecorder` Opus: o card fica sem clipe.
- O clipe ocupa espaço no `db` do Artifact (~3 KB/s). Se o banco encher, `put` já avisa "Banco cheio".

## Pendências

- Fatia 2: PDF de texto; evento `mine` no log do W01; captura de quadro do vídeo (canvas) como imagem opcional do card (precisa da capacidade `assets`, decisão a registrar).

## Próxima ação

Abrir o PR da fatia 1, mergear, publicar o Artifact com db, user, sample, tts, dictation e mcp host:claude_browser; depois fazer o ciclo 2 e a fatia 2.
