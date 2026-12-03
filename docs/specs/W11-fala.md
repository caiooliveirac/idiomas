# W11 · Fala, pronúncia e escuta ativa

Estado: **entregue** no PR #19 (mergeado em e275563) e publicado no Artifact (versão 13). Branch `claude/project-thread-qj9l77`.
Dono: `src/views/Train.tsx`, `src/lib/speech/*`. Aditivo: `src/views/Produce.tsx` (modo voz na conversa com papel, até o W06 migrar a conversa para o motor de cenários).

## Problema

O shadowing do Treinar dava uma porcentagem do tipo "o reconhecedor entendeu X %" calculada por LCS (sem substituições), com rótulo que sugeria nota de pronúncia, comparava palavras em japonês e chinês (o segmentador do reconhecedor e o do alvo divergem) e não normalizava árabe (harakat, formas de alef). Não havia alternância Ouvir/Digitar/Falar do mesmo item, nem gravação para se ouvir, nem modo de conversa por voz.

## Escopo

**Entra**
- [INSPIRADO EM: jiwer, https://github.com/jitsi/jiwer, Apache-2.0; Whisper BasicTextNormalizer, https://github.com/openai/whisper, MIT] Comparação honesta (`src/lib/speech/compare.ts`): normalização por idioma, alinhamento de Levenshtein com substituição graduada (ok, quase, troca, omissão, inserção), WER/CER, cobertura do alvo, palavras fora de ordem, ritmo (unidades/min e razão de duração aluno/modelo), alvos alternativos (ex.: leitura em kana). Unidade por caractere para ja, zh e th.
- Relatório (`Report.tsx`) sem a palavra "pronúncia" na nota, com aviso explícito, botões ▶ para ouvir só a palavra que faltou e autoavaliação de ritmo/entonação separada da medida do reconhecedor.
- [MELHORIA] (evidência: antes o mesmo item nunca era treinado nas três modalidades; agora `cycle.test.ts` prova a progressão) Ciclo Ouvir → Digitar → Falar do mesmo item (`cycle.ts`, aba "Ouvir, digitar, falar"): só avança quando a modalidade passa (≥ 0,9 numa das 3 últimas tentativas); prefere terminar itens começados; troca de frase entre modalidades quando a anterior não passou (espaçamento).
- [INSPIRADO EM: Hamada 2018, RELC, https://journals.sagepub.com/doi/10.1177/0033688218771380, artigo acadêmico; Kadota 2019] Shadowing em etapas (Kadota; Hamada): murmurar, leitura paralela, shadowing, repetir e medir. Só a etapa 4 entra no histórico (as outras são aquecimento).
- Gravação local (`recorder.ts`, MediaRecorder) para se ouvir; detectada em execução e explicada quando a moldura bloqueia o microfone. Áudio não sai da página.
- [IDEIA ORIGINAL] (trade-off: um toque por turno, imposto pelo ditado, em troca de nunca abrir o microfone sem gesto) Modo conversa por voz (`VoiceTurn.tsx`, `useListen.ts`): um botão grande, um toque fala, outro envia; a resposta sai em voz. Ligado na conversa com papel e pronto para as missões do W06.
- [MELHORIA] (evidência: o LCS antigo contava troca como omissão + inserção; teste "separa omissão, inserção, quase e troca") Ditado passa a usar a mesma comparação e grava a modalidade "digitar" no histórico do ciclo.

**Não entra**
- Modelo acústico próprio, nota de pronúncia por fonema, GOP (sem rede nem CPU no Artifact, D-01; e o reconhecedor da plataforma não entrega áudio nem confiança).
- Shadowing simultâneo medido: o `tts` rejeita `busy` enquanto o ditado escuta (contrato `tts.d.ts`/`dictation.d.ts`), e o microfone captaria o próprio áudio. D-12.
- Gravação direta no log do W01: `events.ts` ainda não está no main; os eventos ficam prontos e em fila (ver Adendo do Meta).

## Adendo do Meta (PR #23, D-30 a D-36)

- [x] Emitir `encounter` em ditado e shadowing (I-88). `src/lib/speech/events.ts`: por tentativa, 1 evento da atividade (`dictation` | `shadowing` | `listen`, no formato `EventInput` do W01) + 1 `encounter` por palavra distinta da frase, com `result` ok/fail conforme a palavra apareceu na transcrição (`done` quando só há autoavaliação). Emitido no Ditado, no Shadowing (etapa 4 ao receber a transcrição; etapas 1–3 e sem ditado, na autoavaliação) e no Ciclo. Testado em de, ar e ja (`events.test.ts`, 6 testes).
- [ ] Ligar no log do W01: assim que `src/lib/events.ts` estiver no main, uma linha em `main.tsx` ou `state.tsx`: `setSpeechSink((e, lang) => logEvent(e, lang))`. Até lá os eventos ficam numa fila em memória (até 200). Depende do W01 aceitar o kind `encounter` (adendo dele).
- [x] D-32: não toca o ReviewLog nem cria contrato novo; `SpeechEvent` é subconjunto estrutural de `EventInput`.
- [x] D-35: nada de pontos, vidas ou XP; a resposta (texto da frase) só aparece depois da tentativa; nenhuma mensagem punitiva.

## Dados e caminhos

| Caminho | Conteúdo |
|---|---|
| `l-<lang>/meta/speech` | `{ v: 1, items: { <keyOf(frase)>: { t, src, h: [{ m: 'ouvir'|'digitar'|'falar', s: 0–1, d: 'yyyy-mm-dd', self?: 0–2, asr?: bool }] } } }`. Até 300 itens (descarta os de tentativa mais antiga) e 12 tentativas por item |
| `l-<lang>/days/<dia>.drills` | contador existente, incrementado por tentativa |

Nada de áudio no banco. Nenhuma mistura entre idiomas: o cache e o caminho são por código.

## Contratos

- `compare(target | target[], heard, code, { durMs?, modelMs?, unit? }) → Report` com `ops[]` (`ok|near|sub|miss|extra`, `ref`, `hyp`, `show`), `n`, contagens, `errorRate` (S+D+I+½near)/N, `coverage` (ok+½near)/N, `moved[]`, `missing[]`, `pace?`.
- `normalizeFor(text, code)`: NFKC; remove `[anotações]`; algarismos arábicos-índicos → ASCII; ar: sem harakat/tatweel, أإآٱ→ا, ى→ي, ة→ه, ؤ→و, ئ→ي; he: sem niqqud; ja: katakana→hiragana; de: ß→ss; tr: ı→i; minúsculas; pontuação/símbolos → espaço.
- `cycle`: `record`, `proven`, `nextMod`, `pick`, `summary`, `prune`, `keyOf`.
- `useListen(code, onDone)`: `start()` deve ser chamado direto do clique (exigência do ditado); entrega `{ text, ms }` uma vez quando o ditado volta a `idle`.

## Plano de testes

- `compare.test.ts` (21 testes): normalização de, ar, ja; unidades por caractere (ja, th com marcas combinantes); alinhamento com quase/omissão/inserção; números; ordem trocada; fala vazia; ritmo; kana × katakana; alvo alternativo; árabe com e sem harakat e inserção; forma original para exibir.
- `cycle.test.ts` (7 testes): progressão, janela das 3 últimas, prioridade de itens começados, revisão do mais antigo, pool vazio, limites, chave estável.
- E2E manual com Playwright (viewport 380 px, capacidades simuladas): ciclo e shadowing em de, ja e ar; conversa por voz em de. Sem rolagem horizontal (scrollWidth 380).

## Critérios de aceitação

- [x] Comparação de transcrição testada em de, ja e ar (`npm run check`: 54 testes no total, 28 do W11).
- [x] A UI não chama a medida de "pronúncia" e diz o que ela é (I-33, D-10).
- [x] Palavras perdidas, trocadas, a mais, ordem e velocidade aparecem separadas.
- [x] Autoavaliação separada da medida do reconhecedor, gravada em `self`.
- [x] Alternância Ouvir/Digitar/Falar do mesmo item, com histórico por idioma.
- [x] Gravação local com detecção e mensagem quando bloqueada.
- [x] Modo conversa por voz na conversa com papel; componente reutilizável para o W06.
- [x] Fluxo cabe no celular (380 px sem rolagem horizontal) e degrada sem ditado (app do Claude no celular, Safari, Firefox): autoavaliação e digitação continuam.
- [x] Build e check passam; PR mergeado; Artifact publicado (ver Evidência).

## Ciclos de crítica

**Ciclo 1 (contra jiwer e o normalizador do Whisper).** A primeira versão (herdada) usava LCS: uma troca virava omissão + inserção e inflava o erro; o jiwer usa Levenshtein com S/D/I. Troquei para Levenshtein com custo de substituição graduado pela semelhança de grafia (assim "Haus"/"Hause" alinham como "quase"). Do Whisper `BasicTextNormalizer` vieram: remover `[...]`, NFKC, pontuação vira espaço; não removemos diacríticos em geral (em de, fr, vi eles distinguem palavras), só os que a escrita trata como opcionais (harakat, niqqud). Para ja/zh/th, segui o jiwer: CER em vez de WER, porque o segmentador do reconhecedor e o do texto divergem.

**Ciclo 2 (contra o fluxo real e a literatura de shadowing).** No teste em navegador o árabe aparecia sem harakat e o alemão em minúsculas: o alinhamento agora mostra a forma original quando as contagens batem (`show`). O texto-alvo saía duplicado no shadowing: removido. Hamada (2016, 2018) e Kadota (2019) tratam shadowing como sequência de etapas e separam shadowing de repetição atrasada; o contrato do `tts` impede medir durante o áudio. Resultado: etapas 1–3 são aquecimento sem nota, e só "repetir e medir" grava no histórico. O botão de gravação, que sumia sem explicação quando o microfone era negado, agora explica. A parcial do ditado ficava na tela depois de enviada no modo voz: só aparece enquanto escuta. O speechocean762 confirmou a decisão de não dar nota de pronúncia: avaliação de pronúncia é treinada com notas humanas de especialistas por fonema, palavra e frase (precisão, fluência, completude, prosódia), coisa que um reconhecedor genérico não entrega. Da mesma base veio a separação que o relatório adota: completude (o que faltou) e fluência (ritmo) são medidas; precisão e prosódia ficam na autoavaliação e na gravação.

## Evidência

- `npm run check`: 4 arquivos, 54 testes passando (inclui os do W01 e W12).
- `npm run build`: `dist/artifact.html` 637 KB.
- PR https://github.com/caiooliveirac/idiomas/pull/19 mergeado; Artifact https://claude.ai/artifact/2hz6NSeRahsasC4CzMDDsz versão 13, capacidades mantidas (db, user, sample, tts, dictation, mcp do navegador do app desktop).
- `check` após o rebase sobre W01, W06 e W12: 91 testes passando.
- Capturas E2E (Playwright, 380 px) em de, ja e ar: ciclo (ouvir → digitar), shadowing etapa 4 com relatório; conversa por voz em de com dois turnos.

## Pendências

- Gravar eventos do W01 (`listen`, `dictation`, `shadowing` com modalidade e resultado) quando `events.ts` chegar ao main. Ponto de ligação único: `record()` em `Train.tsx` (Cycle, Dictation, Shadowing).
- Leitura em kana do alvo japonês (alvo alternativo) quando o W03/W10 tiver leituras; a função já aceita `target[]`.
- Verificar no Artifact publicado se o MediaRecorder é liberado pela moldura (a detecção cobre os dois casos).
- W06: usar `VoiceTurn` nas missões quando o motor existir (avisado).

## Handoff (D-31)

**Arquivos.** `src/lib/speech/{compare,cycle,history,recorder,useListen,events}.ts`, `Report.tsx`, `VoiceTurn.tsx`, testes `compare.test.ts`, `cycle.test.ts`, `events.test.ts`; `src/views/Train.tsx`; aditivo em `src/views/Produce.tsx` (modo voz); FINDINGS (bases do W11), DECISIONS D-12.

**Testes.** `npm run check` → `Tests 147 passed (147)` após o adendo (34 do W11). E2E Playwright a 380 px em de, ja e ar com `dictation`/`tts` simulados: ciclo, shadowing etapa 4, conversa por voz; `scrollWidth` 380.

**O que não foi feito.** Ligação com o log do W01 (fila pronta, falta uma linha). Leitura em kana como alvo alternativo. Voz nas missões (W06 avisado). Verificação real do MediaRecorder dentro da moldura do Artifact (só detectado em execução).

**O que a próxima sessão precisa saber.** O `tts` rejeita `busy` enquanto o ditado escuta e `start()` do ditado exige clique síncrono: não tente auto-ouvir depois da resposta. O alinhamento por caractere vale para ja/zh/th; o item do `encounter` continua por palavra (Segmenter).

**5 formas de falhar.**
1. O reconhecedor "corrige" a fala pelo contexto e dá 100 % a uma frase mal pronunciada (falso positivo). Mitigação: aviso fixo, autoavaliação e gravação separadas da cobertura.
2. Japonês: o ditado escreve em kanji o que o alvo tem em kana (ou o contrário) e a cobertura cai sem erro do aluno.
3. Números e abreviações ("3" × "drei", "Dr." × "Doktor") contam como troca.
4. O tempo do modelo inclui a latência do `tts`, então a razão de ritmo sai otimista para o aluno.
5. A fila em memória dos eventos se perde ao fechar a página antes de o W01 ser ligado.

**3 pontos fracos e mitigação.**
1. Sem medida de prosódia: só a razão de duração. Mitigação: gravação local e etapa de autoavaliação; rever se o runtime entregar áudio (gatilho do D-12).
2. Limiar fixo de 0,9 para provar uma modalidade, igual para todos os idiomas. Mitigação: o W13 pode testar limiares por idioma com os eventos `encounter`.
3. O histórico `meta/speech` é um documento único (até 300 itens); escrita concorrente em dois aparelhos pode perder tentativas. Mitigação: os eventos do W01 com merge por união (D-36) passam a ser a fonte de verdade.

## Próxima ação

Quando o W01 mergear `events.ts` com o kind `encounter`: ligar `setSpeechSink` (uma linha), rodar `npm run check`, publicar. Demais pendências dependem de W03/W10 e W06.
