# W03 · Léxico com estados e Sentence Explosion

Estado: **fatias 1 e 2 entregues.** Fatia 1 (PR #28, Artifact versão 19): léxico com estados, cores no Ler e no Estúdio, estado da palavra no painel, Sentence Explosion com cache, `encounter` com lemas. Fatia 2: lista do léxico inteiro (busca, filtro, lote) e limpeza do cache de explosões. Branch `claude/project-thread-zlnfwh`.
Dono: `src/lib/words.ts`, `src/lib/lexicon/*`, `src/views/WordSheet.tsx`, `src/views/XRay.tsx`. Aditivo: `Read.tsx` (cores, modo "Toque explode", legenda), `Studio.tsx` (cores, 3 linhas), `prompts.ts` (`explodePrompt`), `state.tsx` (carregar/salvar `lexstate`), `index.css` (classes `.lxon .lx.sN`).

## Problema

O app guardava o léxico como `lex: Set<string>` de formas "lidas sem marcar". Não havia estado intermediário, ignoradas, ligação forma → lema, nem glosa por forma. Consequências: "ging" contava como nova mesmo com "gehen" conhecido (cobertura i+1 subestimada), nomes próprios contavam como desconhecidos, o artigo de um card ("die" em "die Atemnot") virava "aprendendo", e o Raio-X analisava a frase em partes sem uma visão única e reaproveitável.

## Escopo

**Entra**
- Léxico por forma com estados 0 nova, 1–3 aprendendo, 4 conhecida, 5 ignorada (`src/lib/lexicon/index.ts`). [INSPIRADO EM: LUTE v3, https://github.com/LuteOrg/lute-v3, MIT — `Status` 0/1–5/98/99 e `wordparents`; LWT (HugoFara), https://github.com/HugoFara/lwt, Unlicense — `TermStatus` 1–5/98/99 e cores; LinguaCafe, https://github.com/simjanos-dev/LinguaCafe, GPL-3.0 — `stage` e `base_word`]
- Ordem de decisão do estado: manual > card FSRS > conhecida (Set antigo) > estado do lema > 0. Herdar do lema quando a forma não tem estado próprio = "sync_status" do LUTE com um pai.
- Card → estado pela estabilidade: < 2 d → 1, < 7 d → 2, < 21 d → 3, ≥ 21 d em revisão → 4. [INSPIRADO EM: Migaku, "Known" com intervalo ≥ 21 dias]
- Ligação forma → lema vinda do glossário da leitura, da explicação rápida, do Raio-X da palavra e da explosão de frase. [MELHORIA] cobertura reconhece flexões de lemas já conhecidos (teste `lema conhecido aumenta a cobertura`).
- Ignorada (5) conta como compreendida e sai das frases 1T (nomes próprios, siglas).
- Ao concluir leitura, só formas em estado 0 e não marcadas viram conhecidas. [INSPIRADO EM: LUTE `set_unknowns_to_known`]
- Cores por estado no Ler e no Estúdio, liga/desliga por navegador; legenda com distribuição no texto e no idioma. [INSPIRADO EM: LingQ (azul = nova, amarelo = aprendendo)] Âmbar no lugar de amarelo porque o amarelo já é "marcada nesta leitura".
- Estado da palavra no painel inferior (Nova, 1, 2, 3, Conhecida, Ignorar, Automático), com "Forma de <lema>" e registro.
- Sentence Explosion (`explode.ts`, `cache.ts`, `SentExplosion` em `XRay.tsx`): tradução no contexto, ao pé da letra, romanização, blocos com função (cores do Raio-X), palavra por palavra com lema e estado, nuance de nativo, colocações (+ card), gancho mnemônico, card da frase inteira. Modo "Toque explode" no Ler e botão em todo painel de palavra (Ler, Ouvir, Estúdio, Falar). [INSPIRADO EM: LingKuma "words boom", https://github.com/lingkuma/LingKuma, MIT — consultar todas as palavras novas da frase de uma vez, tradução da frase em cache]
- Cache por frase e idioma em `l-<lang>/xs/<chave>` + memória; cache também alimenta o léxico. [INSPIRADO EM: Orbit, https://github.com/andymatuschak/orbit, Apache-2.0 — ID determinístico derivado do conteúdo]

**Não entra**
- Termos multipalavra com detecção no texto (LUTE `MultiwordTermIndexer`): colocações viram cards a partir da explosão; detecção automática fica para depois do pacote de lemas do W10 (custo de indexar por idioma sem espaços).
- Datasets externos (W10 fornece o pacote de lemas/flexões; contrato abaixo).
- Mineração de mídia (W04).
- Perguntas de revisão dentro do texto (Orbit/Quantum Country): exige revisar cards fora da aba Cards (dono W02/W05). Proposta registrada em Pendências.

## Dados e caminhos

| Caminho | Conteúdo |
|---|---|
| `l-<lang>/meta/lexicon` | `{ known: string[] }` — formato antigo, intocado (outras views continuam lendo `d.lex`) |
| `l-<lang>/meta/lexstate` | `{ v: 2, e: { <forma normalizada>: "s|lema|glosa|registro" } }` (string compacta, `|` final omitido). Ordem de inserção = ordem de uso (LRU) |
| `l-<lang>/xs/<sentKey>` | `{ s: frase (≤500), x: Explosion, t }` |

Orçamento: cada documento ≤ 230 KiB (o `db` recusa > 256 KiB, `db.d.ts`). `toDocs` corta do início (o mais antigo) até caber; teto de itens 15 000 formas conhecidas e 20 000 entradas. Nada mistura idiomas: todo caminho tem `l-<lang>`.

## Contratos

- `wordStatus(d, w) → 0..5`; `setStatus(d, w, s)`; `clearStatus(d, w)`; `link(d, forma, lema, {g, r})`; `markRestKnown(d, palavras, marcadas)`; `counts(d)`; `fromDocs(known, state)`; `toDocs(d)`; `cardStatus(card)`; `lemmaKey(lema)`.
- `words.ts` mantém a API antiga: `statusOf → 'known'|'learning'|'new'`, `profile` (ganha `by: Record<St, number>`), `oneT`, `verdict`, `learningSet`; novo `wordClass(d, w)`.
- `explodePrompt(lang, level, frase, contexto)`; `normalizeExplosion(json) → Explosion | null`; `applyToLexicon(d, x, frase)`; `sentKey(frase)`.
- **Contrato para o W10**: o pacote de lemas por idioma pode preencher `lx[forma].l` (= `form_of[0].word` / `forms[].form` do Wiktextract) sem mexer em `s`; `link` já não sobrescreve estado manual.

## Plano de testes

`src/lib/lexicon/lexicon.test.ts` e `explode.test.ts` (vitest, `npm run check`):
- cobertura idêntica à implementação anterior em de, ja e ar sem dados novos (cópia da função antiga no teste);
- documento antigo sem `lexstate` não perde forma; lixo no documento é ignorado;
- ordem de precedência; estado do card por estabilidade; lema sem artigo; lema conhecido aumenta cobertura; ignorada sai de 1T; concluir leitura; contagem;
- codificação de entrada com `|`; ida e volta em de/ja/ar; teto de bytes e corte do mais antigo; LRU;
- chave de frase; validação da resposta; explosão liga lema em de, ja (sem espaços) e ar (artigo colado); não sobrescreve manual.
- Manual (Playwright no `dist/index.html` em modo local): Ler em de, ja, ar com léxico semeado, classes por palavra conferidas, painel com estado, explosão do cache em 1200 px e 390 px.

## Critérios de aceitação (ROADMAP W03)

- [x] Migração sem perda testada (`documento antigo sem lexstate…`, `ida e volta preserva estados…`).
- [x] Cores funcionam em de, ja (sem espaços) e ar (RTL) — Playwright: classes `lx s0…s5` conferidas nas três; capturas em 1200 e 390 px.
- [x] Explosão em cache por frase (`l-<lang>/xs/<sentKey>`, cache abriu sem Claude no teste de tela).
- [x] Cobertura recalculada bate com a antiga em textos de teste (3 idiomas), com uma diferença intencional documentada (artigo de card).
- [x] Emitir `encounter` ao ler e tocar palavras (adendo do Meta): o W01 já emite ao concluir leitura/Estúdio; o W03 acrescenta o lema de cada forma aos `items` (`encounterItems`), emite um `encounter` por explosão de frase vista (src `explosao`) e um `mark_word` com `{st, from}` a cada mudança manual de estado (src `lexico`). Verificado no localStorage após o flush: `items` de ja trouxe 行き e 行く.
- [x] Estudar Orbit/Quantum Country e HSK Nest; Lexidesk e Ordkort como prospecção (FINDINGS).

## Checklist

- [x] Spec criada; program-state atualizado
- [x] Bases obrigatórias estudadas no código (LUTE v3, LWT, LinguaCafe, LingKuma, Wiktextract) + extras (Orbit, Migaku, LingQ) em FINDINGS
- [x] Núcleo puro do léxico + testes
- [x] Persistência em dois docs com orçamento de bytes
- [x] Cores no Ler e no Estúdio + legenda
- [x] Estado no painel da palavra
- [x] Sentence Explosion + cache + alimenta léxico
- [x] Ciclo 1 de crítica e refino
- [x] Ciclo 2 de crítica e refino
- [x] PR mergeado e Artifact publicado (fatia 1: PR #28, versão 19)
- [x] Fatia 2: lista do léxico (`listRows`, `originOf`, `LexBrowser` no painel "Léxico neste texto") com busca por forma/lema/glosa, filtro por estado, mudança em lote com `mark_word` (`lote: true`) [INSPIRADO EM: LUTE, lista de termos]
- [x] Fatia 2: limpeza do cache `xs/` (teto 600 frases por idioma, a cada 25 explosões novas apaga as mais antigas; `oldest` testado)
- [x] PR da fatia 2 mergeado e Artifact publicado (D-37: capacidades completas)
- [x] `encounter` com lemas + `mark_word` de estado manual

## Ciclos de crítica

**Ciclo 1 (contra LUTE/LWT/LingQ, na tela).**
- Artigo do lema de card ("die Atemnot") marcava "die" como aprendendo em todo texto: bug herdado do `learningSet`. Corrigido em `cardMap` (ARTS), com teste que documenta a única diferença com a versão antiga.
- Card de frase inteira (criado pela explosão) marcaria todas as palavras como aprendendo: só lemas com até 4 partes ensinam palavras.
- Árabe: blocos da explosão grudavam ("ذهبالمريض…"); espaço entre blocos quando a frase tem espaços.
- Explosão vinda do cache não ensinava lemas; agora aplica (idempotente). Na tela, "المريض" passou de 0 a 4 via lema "مريض".
- Botões do estado e do modo do Ler estouravam em 390 px; `.seg.flex-wrap`.

**Ciclo 2 (contra Migaku/LinguaCafe e o limite do db).**
- O doc único com `known` + entradas passaria de 256 KiB (o `db` recusa): separado em `lexicon` + `lexstate`, codificação compacta em string, orçamento por bytes com teste de estresse (15 000 formas longas + 12 000 entradas).
- LinguaCafe/Migaku tratam card maduro como conhecido; antes o card ficava "aprendendo" para sempre. Agora ≥ 21 dias em revisão → 4 (não muda a cobertura, só a cor e a contagem).
- Timestamps por entrada custavam ~15 bytes cada; trocados por ordem de inserção (LRU).

**Revisão independente (Codex no PR #28), corrigida no PR seguinte.**
- `light-dark(13%, 24%)` dentro de `color-mix` é inválido: trocado por `light-dark(color-mix(…13%…), color-mix(…24%…))`; cor computada conferida em claro e escuro no Chromium.
- "Automático" na última entrada manual não persistia (o `lexstate` só era gravado com entradas): agora grava sempre que o doc já existiu.
- Card de frase inteira com até 4 palavras ensinava as palavras soltas ("Ich liebe dich."): `isSentenceCard` (pontuação final ou lema = frente sem `**`) exclui; teste novo.

**Integração com o W10 (pacotes de dados).** `LexData.lem` recebe o lema do pacote do idioma (`loadPack` + `lemmaOf`, UD + UniMorph) ao carregar o idioma; vale só quando a forma não tem lema próprio no `lexstate` (`lemmaFor`). Nada é gravado no db. Medido em `pack.test.ts` com o pacote real do alemão: uma frase clínica com os lemas conhecidos passou de 58,8 % para 94,1 % de cobertura estimada. Encontros (`encounter`) também levam o lema do pacote.

## Handoff (D-31)

**Arquivos:** `src/lib/lexicon/{index,explode,cache}.ts` (fatia 2: `listRows`, `originOf`, `pruneExplosions`, `oldest`), testes `lexicon.test.ts` e `explode.test.ts`, `src/lib/words.ts`, `src/views/{WordSheet,XRay,Read,Studio}.tsx`, `src/lib/prompts.ts` (`explodePrompt`), `src/state.tsx` (3 linhas), `src/index.css`.

**Testes:** `npm run check` → `tsc -p . && vitest run`: 284 testes passando no total do repo (26 do W03). Playwright: lista do léxico em 1200 e 390 px, 12 linhas com origem certa, lote "Conhecidas" aplicado. `npm run build` → `dist/artifact.html` 615 KB.

**Não feito:** termos multipalavra (inclui verbos separáveis do alemão: em "rief … an", o "an" aparece como nova); perguntas de revisão no texto.

**5 formas de falhar**
1. Sessões antigas abertas em outro aparelho salvam `meta/lexicon` sem saber do `lexstate`: não apagam nada (docs separados), mas podem reintroduzir no `known` uma forma que o usuário marcou como nova; o status manual continua vencendo.
2. O modelo devolve lema errado na explosão e liga uma forma desconhecida a um lema conhecido: cobertura superestimada para aquela forma. Mitigação: só liga formas presentes na frase; estado manual vence; "Automático" e "Nova" no painel.
3. `Intl.Segmenter` corta japonês de jeito diferente do modelo ("行き/ま/した"): a forma do modelo não casa com o token. Mitigação parcial: `whole.includes` aceita a forma; o token "ま" continua sem estado.
4. Orçamento de bytes corta entradas antigas sem aviso quando o léxico passa de ~10 000 entradas com glosa.
5. Cache de explosão: a limpeza lista até 1000 docs de uma vez (carrega as explosões inteiras); se o teto do `db` chegar antes, `quota_exceeded` aparece no toast. Mitigação: teto de 600 por idioma.

**3 pontos fracos e mitigação**
1. O estado manual vive só no `lexstate` (o log tem o `mark_word`, mas ninguém reconstrói o léxico a partir dele ainda). Mitigação: `rebuild` do léxico a partir do log numa fatia futura (D-04).
2. Verbos separáveis e outras expressões multipalavra ficam com a partícula solta como "nova" (ex.: "an" de "anrufen"). Mitigação: ignorar a partícula ou esperar o pacote do W10 + detecção multipalavra.
3. Lemas do pacote cobrem as 20 000 formas mais frequentes; fora disso, ainda dependem do Claude. ko (morfema), vi (sílaba) e ja/zh (segmentação do wordfreq) têm limites próprios (spec do W10).

**Próximo passo exato:** nada obrigatório do ROADMAP W03 em aberto. Pacote do W10 já ligado (lema em memória, sem gravar). Depois: avaliar detecção multipalavra (verbos separáveis) com os dados do UD.

## Pendências

- Revisão dentro do texto à la Orbit: cards vencidos cujas palavras aparecem no texto ganham pergunta no fim do parágrafo (combinar com W02/W05).
