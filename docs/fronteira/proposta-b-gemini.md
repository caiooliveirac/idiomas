# Proposta B — Roadmap de fronteira (produto, aprendizagem, 25 línguas e 3D)

**Autoria:** Gemini (parte t2 da missão #137 · issue #140)  
**Data:** 05/12/2026 · **Base analisada:** commit `716f397` (`mission/137`), `npm run check` verde (75 arquivos, 948 testes passando, 3 pulados) e `npm run build` (`dist/index.html` 2,13 MB; `dist/artifact.html` 7,53 MB).  
**Escopo:** só documentos + capturas reais do app em [`docs/fronteira/capturas/`](capturas/). Nenhum código de produto foi alterado.

---

## Conclusão executiva (para o Caio ler em 2 minutos)

O repositório **não está parado por falta de código** — em poucos dias entraram 20 workstreams, 75 arquivos de teste, FSRS-6, BKT, motor de missões, Corpus Engine, sincronização em Postgres e mundo 3D. Ele **parece parado para você** por quatro motivos práticos que aparecem em toda a varredura de documentos, no código e nas capturas ao vivo:

1. **O produto foi partido em duas metades que não se falam.** No **site** (`idiomas.mnrs.com.br`), onde vivem o 3D HD, o Corpus Engine (FLEURS/Lingua Libre), as "Outras vozes" (Forvo/Wikimedia/Tatoeba/Shtooka) e as prévias da ElevenLabs, **toda função com Claude está desligada** (`src/lib/claude.ts:28` — `Ler` gerado, `Missões`, `Pontes`, `Recast`, `Chefe`, `E01` e `Análise` travam com *"só funciona no claude.ai"*). Já no **Artifact** (`claude.ai`), onde a IA funciona, **a página não tem rede**, então o 3D HD, o áudio humano e o Corpus Engine somem. **Hoje não existe um único lugar onde o app funcione inteiro.**
2. **Quase tudo foi "feito no código" e quase nada foi "validado no seu uso".** Das 39 caixas `[ ]` abertas nas specs e 35 no `INSIGHTS-CHECKLIST.md`, a maioria não pede mais código: pede **ligar no servidor magalu** (W20, `IDIOMAS_WORLD_DIR`), **republicar e conectar o Artifact** (W19), **rodar 1 comando no Mac** (`build_lex.py all`) e **você usar uma semana de verdade** (I-108, E01, W06/W07 ao vivo, Android no 3D I-171).
3. **A interface virou um painel de engenharia com 15 abas e várias ilhas desconectadas.** Num celular de 390 px, só **5 das 15 abas** cabem na barra (`Cards` corta na letra "C"), o `Hoje` não mostra nenhuma atividade antes de rolar a tela, e o critério de sucesso **I-107** quebra dentro do próprio fluxo (o diretor do `Hoje` nunca manda para o `Estúdio`, só agenda missão 3 dias por semana no objetivo padrão, e `Ler` abre texto sintético em vez de texto real).
4. **25 línguas e 3D em nível de jogo ainda estão concentrados só no alemão — e o 3D sofre de "sopa de assets".** Só `de` tem o pacote completo (áudio humano, ElevenLabs, CEFR calibrado, cidade 3D com HD). Dos 25 idiomas, **23 abrem uma praça genérica europeia com emojis e nomes de NPC em português** (`src/lib/world/worlds.ts:347-361`). E o 3D tem "cara de Minecraft" não por falta de triângulos — a cena HD da Plaza Mayor bateu **6,52 milhões de triângulos** por causa de árvores fotoescaneadas de 300k triângulos cada (`docs/evidencias/issue-115/README.md:37`) — mas porque mistura fotogrametria crua, corpos MakeHuman estilo 2006, chafariz poligonal sem textura, ambulância low-poly, prédios-caixa com janelas 2D e um horizonte deserto vazio.

**Aposta central da Proposta B para os próximos ~3 meses:**  
Parar de abrir frentes novas de algoritmo, **unificar o produto numa porta principal funcionando de ponta a ponta (Site/PWA com IA + Sync + Corpus + 3D)**, cortar a navegação de 15 abas para **5 núcleos**, fechar a primeira semana real (I-108 + E01), tirar os 10 idiomas do Grupo A do estado vazio (dados + corpus + pontes prontas) e dar ao 3D uma **direção de arte estilizada única** encaixada na missão **#122** (mapa-múndi MMORPG) com orçamento real de celular (`< 100` draw calls, `< 100k` triângulos, `≥ 30 fps` no Android físico).

---

## 1. Varredura completa dos documentos

Foram lidos por inteiro: `CLAUDE.md`, `README.md`, `ROADMAP.md`, `DECISIONS.md` (56 decisões, D-01 a D-87 com adendos), `FINDINGS.md` (I-01 a I-174), `docs/poliglotismo.md`, `docs/program-state.json`, `docs/INSIGHTS-CHECKLIST.md`, `docs/reviews/2026-12-03-P4-W01-W02.md`, todas as **20 specs** em `docs/specs/W01`–`W13` e `W15`–`W21`, além de `docs/data/{matriz,packs,lex}.md`, `docs/audio-{elevenlabs,humano}.md`, `docs/experiments/*.md` e as evidências em `docs/evidencias/issue-{105,108,109,112,113,114,115}/`.

**Resumo numérico:**
- **39 itens `- [ ]` abertos nas specs** (em 8 das 20 specs: W06, W09, W10, W13, W18, W19, W20, W21) — sendo que **2 deles já são "zumbis"** (foram feitos no código em PRs posteriores, mas nunca marcados `[x]`: `W09:227` e `W20:28`) e **1 está bloqueado por licença** (`W10:78`, Common Voice).
- **35 linhas `[ ]` abertas em `docs/INSIGHTS-CHECKLIST.md`**: **31 IDs `I-nnn`** (dos quais 6 marcados literalmente `"aberto"` em `FINDINGS.md:615-620`) + **4 bases de dados** (`OPUS`, `Leipzig Corpora`, `Common Voice`, `FLEURS`).
- **15 contradições verificadas** entre documentos (e entre documentos e o código atual).
- **8 decisões** cujo "gatilho para rever" já disparou na prática.

### 1(a). Todos os itens `[ ]` abertos nas specs e `I-nnn` abertos/parciais/ausentes, por tema

#### Tema 1 — Sincronização, conector MCP e voz unificada (W19 · 9 caixas nas specs)
| Spec / ID | Arquivo e linha | Item aberto | Estado real |
|---|---|---|---|
| W19 / D-75 | `docs/specs/W19-sync-voz.md:28` | Caio adicionar `https://idiomas.mnrs.com.br/mcp` como conector personalizado e testar `idiomas_ping` no Artifact | Parcialmente superado por `W19:30` (`idiomas_ping` conferido) e `W19:39` (agora com `/mcp/<token>`) |
| W19 / D-75 | `docs/specs/W19-sync-voz.md:31` | Caio criar cliente OAuth no Google Cloud e ligar provedor Google no Cloudflare Access ("Idiomas") | Aberto (hoje usa código por e-mail) |
| W19 / D-37 / D-75 | `docs/specs/W19-sync-voz.md:39` | Caio adicionar conector "idiomas" com `https://idiomas.mnrs.com.br/mcp/<token>` + republicar Artifact | Aberto (espera thread publicadora + Caio) |
| W19 / D-75 | `docs/specs/W19-sync-voz.md:40` | Primeira semeadura: abrir Artifact com conector ligado e colar token no site | Aberto (depende do item acima) |
| W19 / D-79 | `docs/specs/W19-sync-voz.md:42` | Caio escolher a voz de cada idioma ouvindo as prévias no site (`VoicePicker.tsx`) | Aberto (só `de` definido) |
| W19 / D-76 / D-79 | `docs/specs/W19-sync-voz.md:43` | `scripts/audio/generate.mjs` ler escolha do idioma via `/api/sync` em vez da voz fixa no manifesto | Aberto (código) |
| W19 / D-75 / D-76 | `docs/specs/W19-sync-voz.md:44` | TTS ElevenLabs com cache no servidor (`bridge_audio`) e teto de créditos | Aberto (código + chave `.env` no magalu) |
| W19 / D-75 | `docs/specs/W19-sync-voz.md:45` | Agente de conversa do alemão (pronto-socorro) com webhook gravando eventos | Aberto |
| W19 / D-12 / D-75 | `docs/specs/W19-sync-voz.md:46` | Scribe no site para ditado corrigido | Aberto |

#### Tema 2 — Corpus Engine, pacotes dos 25 idiomas e dados linguísticos (W10, W18, W20 · 16 caixas nas specs + 22 `I-nnn` + 4 bases)
| Spec / ID | Arquivo e linha | Item aberto | Estado real |
|---|---|---|---|
| W18 / I-21 / D-72 | `docs/specs/W18-postergados.md:26` · `docs/INSIGHTS-CHECKLIST.md:41` | Registro por lema via Kaikki (`lexlib.kaikki_register` pronto; rodar `python3 scripts/data/build_lex.py all` no Mac) | Aberto — `docs/data/lex.md` mostra `registro = 0` nos 25 idiomas |
| W10 / I-61 / I-117 / I-139 | `docs/specs/W10-dados-linguisticos.md:78` · `docs/INSIGHTS-CHECKLIST.md:69,126,184` | Common Voice (áudio): pendente conta do Caio | **Conflito de licença:** D-78 (`W20:24`) já confirmou que termos do Mozilla Data Collective proíbem redistribuir no site mesmo CC0 |
| W20 / I-126 | `docs/specs/W20-corpus-engine.md:28` · `docs/INSIGHTS-CHECKLIST.md:198` | Regerar `ko`, `th` e `vi` no Mac com `seg.py` e atualizar `docs/data/packs.md` | **Item zumbi:** commit `d09f1ca` (#95) já regerou (`ko` 2000, `vi` 1837, `th` 1262 em `docs/data/packs.md`); falta só republicar esses 3 `lang/*.json` no Artifact |
| W20 / I-124 / I-129 / I-130 / D-78 | `docs/specs/W20-corpus-engine.md:43` · `docs/INSIGHTS-CHECKLIST.md:185,196,201,202` | No magalu: rodar `003_corpus.sql`, `IDIOMAS_MEDIA_DIR` no `.env`, importar FLEURS (train+dev) e Lingua Libre (`de`), carregar, reiniciar | Aberto — bloqueia toda a fatia do W20 no ar |
| W20 / I-129 / I-130 | `docs/specs/W20-corpus-engine.md:44` | Validar no site real: ditado toca mp3, grava `dictation`, ficha toca Lingua Libre | Aberto (depende da corrida acima) |
| W20 / I-141 | `docs/specs/W20-corpus-engine.md:45` · `docs/INSIGHTS-CHECKLIST.md:213` | Regerar `docs/data/corpus.md` a partir do servidor (`--from https://idiomas.mnrs.com.br`) | Aberto (`docs/data/corpus.md` nem existe no repo) |
| W20 / I-143 | `docs/specs/W20-corpus-engine.md:48` · `docs/INSIGHTS-CHECKLIST.md:215` | Diretor (W09) chamar `/api/corpus/sentences` com o domínio do aluno (90–98%, estrutura-alvo, tema) | Aberto (sem bloqueio técnico após corrida W20) |
| W20 / I-144 | `docs/specs/W20-corpus-engine.md:49` · `docs/INSIGHTS-CHECKLIST.md:216` | Mesma frase do corpus treinando várias habilidades (ditado, tradução reversa, reconstrução, produção) com nota por habilidade | Aberto (W05) |
| W20 | `docs/specs/W20-corpus-engine.md:50` | Card de frase do corpus no FSRS com `ctx` da fonte | Aberto (W04/W02) |
| W20 / I-129 / I-130 | `docs/specs/W20-corpus-engine.md:51` | Importar demais idiomas do FLEURS (25 cobertos) e Lingua Libre onde houver gravação | Aberto |
| W20 / I-128 | `docs/specs/W20-corpus-engine.md:52` · `docs/INSIGHTS-CHECKLIST.md:200` | Estruturas gramaticais além do alemão, chunks, velocidade de fala (palavras/s), dificuldade observada (W13) | Aberto (parcial só no alemão) |
| W20 / I-140 | `docs/specs/W20-corpus-engine.md:53` · `docs/INSIGHTS-CHECKLIST.md:212` | Passe de IA curadora (classificar tema/registro, traduzir faltas) gravado como `synthetic` | Aberto |
| W20 / I-137 | `docs/specs/W20-corpus-engine.md:54` · `docs/INSIGHTS-CHECKLIST.md:209` | FLORES+ na tabela de avaliação (requer aceite no Hugging Face) | Aberto (parcial: só FLEURS test) |
| W20 / D-78 | `docs/specs/W20-corpus-engine.md:55` | Mover mídia para bucket S3/Magalu Object Storage se passar de ~10 GB | Aberto (gatilho futuro) |
| W20 / I-62 / I-132..I-136 / I-138 | `docs/specs/W20-corpus-engine.md:56` · `docs/INSIGHTS-CHECKLIST.md:70,182,183,204-208,210` | Fontes P2/P3/P4: Wikivoyage (`I-133`), FSI/DLI (`I-132`), DRAL (`I-134`), MLS (`I-135`), VoxPopuli (`I-136`), OPUS (`I-138`, base sem resposta), Leipzig (base sem uso definido), LibriVox/Gutenberg/Wikidata/Commons (`I-62`) | Aberto (baixa prioridade antes de FLEURS funcionar) |
| W20 / I-131 | `docs/specs/W20-corpus-engine.md:57` · `docs/INSIGHTS-CHECKLIST.md:203` | CoVoST 2 / Common Voice só com conta do Caio e sem redistribuir áudio | Bloqueado por termos do MDC |

#### Tema 3 — Mundo 3D e Campanha RPG (W21 + W08 · 11 caixas nas specs + 8 `I-nnn`)
| Spec / ID | Arquivo e linha | Item aberto | Estado real |
|---|---|---|---|
| W21 / D-85 | `docs/specs/W21-mundo-3d.md:84` | Republicar o Artifact com a página nova (thread publicadora) | Aberto |
| W21 / I-171 | `docs/specs/W21-mundo-3d.md:85,111,118,126` · `FINDINGS.md:620` · `docs/INSIGHTS-CHECKLIST.md:260` | Testar desempenho e controles da Altstadt + Stadtarchiv + Turnhalle HD em Android físico (meta ≥ 30 fps no modo Leve) | **Aberto** (4 caixas repetindo a mesma dependência de aparelho físico!) |
| W21 / D-85 | `docs/specs/W21-mundo-3d.md:101` | Ligar `IDIOMAS_WORLD_DIR=/dados/world` no servidor magalu | Aberto (espera OK do Caio) |
| W21 / I-166 | `docs/specs/W21-mundo-3d.md:121` · `FINDINGS.md:615` · `docs/INSIGHTS-CHECKLIST.md:255` | Interior da Notaufnahme para a missão `consulta` em volta do paciente | **Aberto** |
| W21 / I-167 | `docs/specs/W21-mundo-3d.md:122` · `FINDINGS.md:616` · `docs/INSIGHTS-CHECKLIST.md:256` | Cenário próprio do Grupo A (`en, es, fr, it, zh, ja, ko, ar, ru`) | **Aberto** (só `es` Plaza Mayor entrou no #116; faltam 8 do Grupo A e 23 no total) |
| W21 / I-168 | `docs/specs/W21-mundo-3d.md:123` · `FINDINGS.md:617` · `docs/INSIGHTS-CHECKLIST.md:257` | Fala do morador com voz fixa do idioma (D-79) em mp3 (D-76) em vez da voz do navegador | **Aberto** |
| W21 / I-169 | `docs/specs/W21-mundo-3d.md:124` · `FINDINGS.md:618` · `docs/INSIGHTS-CHECKLIST.md:258` | Rotina dos moradores por hora do dia do aluno | **Aberto** |
| W21 / I-170 | `docs/specs/W21-mundo-3d.md:125` · `FINDINGS.md:619` · `docs/INSIGHTS-CHECKLIST.md:259` | Placas e cartazes (Litfaßsäule) com lemas i+1 do aluno | **Aberto** |
| W08 / I-154 | `docs/INSIGHTS-CHECKLIST.md:233` · `FINDINGS.md:593` | Customização de avatar (cabelo, pele, roupa) além dos 4 presets do 3D | Parcial |
| W05/W08 / I-155 | `docs/INSIGHTS-CHECKLIST.md:234` · `FINDINGS.md:594` | Calibração por confiança declarada (certeza/dúvida/chute) | Ausente |

#### Tema 4 — Validação ao vivo, experimentos e uso real (W06, W09, W13 · 3 caixas nas specs + 2 `I-nnn`)
| Spec / ID | Arquivo e linha | Item aberto | Estado real |
|---|---|---|---|
| W06 | `docs/specs/W06-cenarios.md:98` | Verificar com o Claude real (`sample`) uma sessão completa em `de`, `ja` e `ar` e ajustar prompts | Aberto (só no `claude.ai`; além dele, W07 `docs/specs/W07-cenas-visuais.md:147`, W08 Chefe `docs/specs/W08-gamificacao.md:252` e W15/W16 também seguem sem teste ao vivo) |
| W13 / I-16 | `docs/specs/W13-cefr-experimentos.md:49` | Primeiro registro real do experimento E01 no Laboratório (`docs/experiments/E01-recuperacao-x-releitura.md:38` continua vazio) | Aberto (depende do Caio rodar) |
| W09 / I-99 | `docs/specs/W09-dominio-diretor.md:227` | Usar `buildSession` (cota de 20% de novos) na fila de cards | **Item zumbi:** já implementado no W15 (`docs/specs/W15-costura.md:9`, `src/lib/mastery/queue.ts`, chamado em `src/state.tsx:192`) |
| W01/W02/W13 / I-88 | `docs/INSIGHTS-CHECKLIST.md:90` | EncounterLog ajustando agendamento (hoje só exibido sob flag experimental) | Parcial — espera ≥ 200 revisões e ≥ 30 com encontro para veredito `z > 2` no Lab |
| W17 / I-108 | `docs/INSIGHTS-CHECKLIST.md:110` · `ROADMAP.md:39,71` | Integração ponta a ponta em 1 semana real de uso do Caio | Parcial — só validada em teste automatizado (`src/lib/integration.test.ts`), nunca em semana real |

---

### 1(b). Pendências paradas por dependência externa (Caio × Mac × Servidor magalu × Thread publicadora)

| Gargalo | Pendência parada | Referência | O que destrava na prática |
|---|---|---|---|
| **Caio (uso real)** | 1 semana real de uso contínuo (P1) | I-108 · `ROADMAP.md:71` | Gera o histórico mínimo para W02 (otimizador ≥ 400 revs), W09 (BKT ~2.000 evs), W13 (`EncounterLog` ≥ 200 revs) e valida I-107 |
| **Caio (uso real)** | Rodar E01 (Recuperação × Releitura) e colar resultado | I-16 · `W13:49` · `E01:38` | Prova se o formato dos cards e a ordem do Hoje funcionam de fato para o Caio |
| **Caio (uso real)** | Testar ao vivo no `claude.ai`: 1 missão completa (`de`/`ja`/`ar`), 1 cena nova/pacote gerado (`es`), Chefe semanal, revisão no texto | `W06:98`, `W07:147`, `W08:252`, `W15:41` | Descobre erros de prompt/JSON do Claude real que mocks não pegam |
| **Caio (aparelho físico)** | Andar na Altstadt no Android físico e medir FPS no modo Leve | I-171 · `W21:85,111,118,126` | Valida orçamento 3D real no celular (SwiftShader no container dá 1–3 fps e não mede GPU) |
| **Caio (configuração)** | Adicionar conector personalizado `/mcp/<token>` no `claude.ai` + primeira semeadura + colar token no site | D-75 · `W19:39-40` | Fecha a sincronização entre Artifact e site |
| **Caio (configuração)** | Criar cliente OAuth Google Cloud para o Cloudflare Access | D-75 · `W19:31` | Troca login por código de e-mail por login Google em 1 clique |
| **Caio (configuração)** | Escolher vozes nos idiomas que estuda em Progresso → Voz | D-79 · `W19:42` | Define voz fixa por idioma (mas esbarra no `voice_limit = 3` da conta!) |
| **Caio (conta — obsoleto)** | Criar conta no Mozilla Common Voice | `W10:78` · `ROADMAP.md:72,76` | **Não destrava o site:** termos do MDC de 06/05/2026 proíbem hospedar o áudio fora da plataforma (D-78, I-139) |
| **Mac do Caio** | Rodar `python3 scripts/data/build_lex.py all` com acesso ao `kaikki.org` | I-21 · `W18:26` · `ROADMAP.md:72` | Preenche o campo `registro` (formal/coloquial/arcaico) hoje zerado nos 25 `lang/<c>.lex.json` |
| **Mac do Caio** | Rodar `scripts/audio/generate.mjs` para novos lotes ElevenLabs (via MCP do Grok) | D-76 · `docs/audio-elevenlabs.md:40` | Gera mp3 estáticos (hoje só há 9 frases em alemão) |
| **Servidor magalu** | Corrida do W20: `003_corpus.sql`, `IDIOMAS_MEDIA_DIR`, importar FLEURS + Lingua Libre (`de`), carregar, reiniciar, gerar `docs/data/corpus.md` | D-78 · `W20:43-45` · `ROADMAP.md:42` | Coloca ditado com voz humana e pronúncia Lingua Libre no ar (hoje o painel `CorpusDictation.tsx` fica invisível por corpus vazio) |
| **Servidor magalu** | Ligar `IDIOMAS_WORLD_DIR=/dados/world` no `.env` do `static.mjs` | D-85 · `W21:101` | Liga o pacote HD no site (hoje o site cai no kit leve) |
| **Servidor magalu** | Opcional: `FORVO_KEY` no `.env` e chave ElevenLabs + `bridge_audio` + teto | D-80 · `W19:44` | Ativa Forvo em "Outras vozes" e TTS com cache no servidor |
| **Thread publicadora** | Republicar `dist/artifact.html` com D-37 completa + `files` de `lang/<c>.lex.json` (25) e `lang/{ko,th,vi}.json` | D-37 · D-38 · D-72 · `W19:39` · `W21:84` · `W18:51` | Sem republicar o Artifact, nada do que entrou em W18/W19/W20/W21 chega ao `claude.ai` |

> **Observação crítica sobre a Ponte D-73 (`ROADMAP.md:74`):** o ROADMAP ainda descreve a ponte manual (`scripts/bridge/apply.ts`) como pendência ativa, mas ela foi superada na prática pela W19 (D-75, sync automático via `/api/sync` e `/mcp/<token>`), cujo backend já está rodando no magalu (`W19:38`).

---

### 1(c). Contradições verificadas entre documentos (com os dois trechos)

| # | Tema | Trecho A (onde diz uma coisa) | Trecho B (onde diz o contrário) |
|---|---|---|---|
| **1** | Versão do FSRS | `docs/poliglotismo.md:3`: *"O app já seguia input compreensível i+1 (~98% de cobertura), narrow input, **FSRS-5**"* e `README.md:19`: *"Repetição espaçada com **FSRS-5**"* | `ROADMAP.md:25`: *"W02 \| **FSRS-6**, agenda, otimizador \| feito"* e `DECISIONS.md:75` (D-13): *"O app passa a usar **FSRS-6** (21 pesos)"* |
| **2** | O que é "Manutenção" | `README.md:22`: *"estados Foco, **Manter (só cards)** e Depois"* e `src/views/Atlas.tsx:18`: *"os outros ficam em **manutenção (só cards)**"* | `docs/poliglotismo.md:41`: *"um idioma em manutenção precisa de **mais do que cards**"* e `src/views/Today.tsx:165`: *"Cards todo dia e, de tempos em tempos, **uma sessão curta de leitura ou escuta**"* |
| **3** | W19 ausente do `program-state.json` | `docs/program-state.json:318-362`: a lista `workstreams` pula de `W18` para `W20` (**não existe entrada `W19`**), mas `W20` (L337) declara `"depends": ["W10", "W01", "W19"]` | `ROADMAP.md:41`: lista `W19 \| Um progresso e uma voz \| docs/specs/W19-sync-voz.md` como workstream ativo |
| **4** | Estado da W19 no magalu | `ROADMAP.md:41`: *"sync no código (D-75); **falta ligar no magalu** e o conector"* | `docs/specs/W19-sync-voz.md:38`: *"`[x]` **No magalu: `002_sync.sql` rodada**, `IDIOMAS_TOKEN` e PG* no `.env` do app, pm2 reiniciado; `/api/sync` e `/mcp/<token>` respondem (2026-12-03)"* |
| **5** | Recálculo do FSRS no servidor (contradição **interna** na D-75 e na W19) | `DECISIONS.md:229` (D-75, 4ª frase): *"O agendamento é **recalculado do log no servidor**."* (repetido em `W19-sync-voz.md:20` e `:52`) | `DECISIONS.md:229` (D-75, 7ª frase, mesmo parágrafo!): *"A fusão é por tipo de documento (...), **não um recálculo do FSRS no servidor**."* (confirmado por `W19-sync-voz.md:34,56` e `server/syncMerge.mjs`) |
| **6** | `buildSession` (cota de 20% de novos) na fila | `docs/specs/W09-dominio-diretor.md:227`: *"`[ ]` Usar `buildSession` (cota de 20 % de novos) na fila: depende do W02... hoje só a ordem intercalada está ligada"* e `docs/program-state.json:68,175,186` (*"aberto só o buildSession"*) | `docs/specs/W15-costura.md:9`: *"`[x]` 1. `buildSession` na fila de cards (I-99)... `queueFor` em `src/state.tsx` usa isso"* (verificado em `src/state.tsx:192`) |
| **7** | Segmentação e regeração de `ko`, `th` e `vi` | `docs/specs/W20-corpus-engine.md:28`: *"`[ ]` Regerar ko, th e vi no Mac"*; `docs/specs/W10-dados-linguisticos.md:113`: *"th ficou sem frase e ko com 85"*; `docs/program-state.json:346`: *"Mac: regerar ko/th/vi"*; `docs/INSIGHTS-CHECKLIST.md:198,266`: *"regerar os 3 pacotes no Mac"* | `docs/data/packs.md:14,30,31` (commit `d09f1ca`, PR #95) e os JSONs reais em `src/data/lang/packs/{ko,th,vi}.json`: **`ko` já tem 2.000 frases**, **`vi` 1.837** e **`th` 1.262** |
| **8** | Mundo 3D e licenças CC BY | `DECISIONS.md:59` (D-10): *"Rejeições: **Mundo 3D**, Phaser, RPG-JS como base"* (sem marca de substituição) e `docs/specs/W21-mundo-3d.md:132`: *"Rejeitado: ~~Modelos com licença CC BY ou de loja (Mixamo, Sketchfab)~~"* | `DECISIONS.md:279,285` (D-85 e Adendo 3): adota Mundo 3D e *"liberou **CC-BY** com crédito"* (casas do Objaverse/Sketchfab em `W21:97,115` e `src/lib/world/hd-buildings.json`) |
| **9** | Peso do `artifact.html` e publicação do kit 3D | `CLAUDE.md:10`: *"embute o kit em base64 só no `dist/artifact.html` (**~4 MB**)"*; `W21:27` (*"2 MB"*), `W21:83` (*"4,1 MB"*); `docs/INSIGHTS-CHECKLIST.md:268`: *"publicar o Artifact com **`world/kit/*`**"* | `DECISIONS.md:283-284` (D-85 Adendos 1–2): Artifact **recusou `.glb` como arquivo extra**, kit vai em base64 e `artifact.html` foi para **7,4 MB** (`npm run build` hoje gera **`7.525 KB`**) |
| **10** | Quantas cidades 3D existem fora do alemão | `docs/specs/W21-mundo-3d.md:12,77`: *"**Os outros 24**: até lá, cada idioma abre a cidade genérica"* e `docs/INSIGHTS-CHECKLIST.md:249`: *"implementado (alemão) \| **outros 24** com cidade genérica"* | `src/lib/world/worlds.ts:276-340,367-370` e `docs/evidencias/issue-115/README.md`: **`ES_WORLD` ("Plaza Mayor") já foi entregue no PR #116** — são **2 cidades próprias** e **23 genéricas** |
| **11** | Common Voice no site | `docs/specs/W10-dados-linguisticos.md:78` (`[ ] Common Voice: exige conta do Caio`), `ROADMAP.md:72,76` e `docs/program-state.json:201` tratam a conta do Caio como o bloqueio para usar o áudio | `docs/specs/W20-corpus-engine.md:24` e `DECISIONS.md:244` (D-78): *"os termos do Mozilla Data Collective (06/05/2026) **proíbem hospedar o dataset fora da plataforma, mesmo CC0**"* (`redistribute: false`) |
| **12** | Eventos reais no `db` do W01 | `docs/INSIGHTS-CHECKLIST.md:33` (`I-10`): *"**0 eventos reais ainda**; não testado ao vivo"* | `docs/program-state.json:42` e `docs/specs/W01-eventos.md:90`: *"**19 eventos reais** em `l-de/events` verificados com ArtifactData"* |
| **13** | CardOverflow e FLEURS na seção 5 do Checklist | `docs/INSIGHTS-CHECKLIST.md:264`: *"Ainda fora: OPUS... e **o clone do CardOverflow**. Leipzig e **FLEURS** abrem do Mac, mas **não têm uso definido**."* | `docs/INSIGHTS-CHECKLIST.md:177`: *"`[x]` **CardOverflow** \| código (W18: `dharmaturtle/CardOverflow`)"* e L185/201: **`FLEURS` já tem importador e ditado com voz humana no W20** |
| **14** | Estado desatualizado de `program-state.json`, specs antigas e `README.md` | `docs/program-state.json:155` (`W08`: *"fatias 1–3"*), `W08:3` (*"fatias 1–4"*), `program-state.json:345,359` (`W20` e `W21` com `"prs": []`), `W01:3` / `W05:3` (*"em andamento"*), `W09:5` (*"Falta o que depende dos eventos do W01"*), `README.md:7` (*"em localStorage, sem o banco"*) | `W08:190-219` e `DECISIONS.md` D-81/D-84 (**fatias 5 e 6 entregues** nos PRs #98, #100); `git log` mostra ~12 PRs mergeados em W20/W21 (#95, #97, #101–106, #110, #116, #118–120); `ROADMAP.md` marca W01/W05/W09 como *"feito"*; `README.md:49` já anuncia sync no Postgres |
| **15** | Contradições internas em `FINDINGS.md` e contagem de specs | `FINDINGS.md:258` (`Loopky: não localizado`), `:404` (`Armin: não localizado`), `:408` (`CardOverflow: clone falhou`), `:13` (*"I-80 a I-105"*), `docs/INSIGHTS-CHECKLIST.md:74,82` (*"13 specs"*) | `FINDINGS.md:473` (`Loopky` estudado no código), `:229` (`Armin` estudado), `:545` (`CardOverflow` estudado), `:286-316` (Meta vai até **`I-108`**); há **20 specs** em `docs/specs/W*.md` |

---

### 1(d). Decisões em `DECISIONS.md` cujo "gatilho para rever" já disparou

| Decisão | Gatilho escrito em `DECISIONS.md` | Por que já disparou |
|---|---|---|
| **D-01** (`DECISIONS.md:15`) · App é Artifact puro sem rede | *"Um recurso de alto valor comprovado que exija rede ou processamento pesado."* | Já disparou **cinco vezes**: sync Postgres (D-75), Corpus Engine (D-78), voz ao vivo (D-80/D-87), 3D HD (D-85 Adendos 3–4) e PWA offline (#126). Manter o app dividido entre Artifact (com IA, sem rede) e Site (com rede, sem IA) é hoje o maior defeito do produto. |
| **D-10** (`DECISIONS.md:59`) · Rejeitar Mundo 3D | *"Reavaliar se W06 provar necessidade."* | Superada pelo pedido do Caio (D-85 e #122), mas nunca marcada como revista/substituída. |
| **D-36** (`DECISIONS.md:127`) · Sem servidor de sync | *"Rever se aparecer perda de dados entre aparelhos."* | Disparou quando o site em `localStorage` (D-74) criou progresso separado do Artifact; revista pela D-75, mas a ponte manual intermediária D-73 ainda aparece como ativa no ROADMAP (`ROADMAP.md:74`). |
| **D-41** (`DECISIONS.md:146`) · Calibração CEFR local | *"Lista de frequência do W10 disponível ou acesso ao Hugging Face para as outras bases do UniversalCEFR."* | Disparou e foi aplicada só no alemão (`cefr-validacao.md:59-86`), deixando 8 outros idiomas presentes no UniversalCEFR (`en, es, fr, it, nl, cs, ar, ru`) sem reajuste. |
| **D-74** (`DECISIONS.md:226`) · Site não grava no Postgres | *"A página no magalu passar a gravar no Postgres. Aí a rota nasce com autenticação."* | Já aconteceu em D-75 (`server/sync.mjs` + Cloudflare Access), mas D-74 não foi marcada substituída. |
| **D-75** (`DECISIONS.md:231`) · Duas portas sincronizadas via MCP | *"Conector personalizado não funcionar dentro do Artifact (...) ou o Caio preferir só uma das portas."* | Mesmo com o conector funcionando, as duas portas **não são equivalentes**: uma não tem IA e a outra não tem 3D HD/Corpus/Voz. Além disso, a própria D-75 tem contradição interna sobre recalcular FSRS no servidor. |
| **D-79** (`DECISIONS.md:251`) · Voz fixa ElevenLabs por idioma | *"A conta pay as you go tem `voice_limit` 3 (...) Se o Caio estudar mais de dois idiomas com voz gerada ao mesmo tempo, vale um plano com mais vagas ou voz multilíngue."* | **Disparou por construção:** o alemão já usa 2 vozes (Alexander + Leonie, `docs/audio-elevenlabs.md:57-58`), deixando só **1 vaga** para todos os outros 24 idiomas! |
| **D-85** (`DECISIONS.md:282`) · 3D em kit CC0 único no Artifact e site | *"O Artifact não servir `.glb` como arquivo extra (aí o 3D completo fica só no site), o celular do Caio não passar de 30 fps no modo leve, ou o pacote de humanos entrar pelo `/dados/world` (aí o kit do Artifact e o do site se separam)."* | **Os três gatilhos já dispararam:** o Artifact recusou `.glb` (hoje já ocupa 7,5 MB em base64), site e Artifact já se separaram (HD só no site), e o pedido #122 (mapa-múndi MMORPG) + árvores HD de 300k tris estouram qualquer orçamento de arquivo único. |

---

## 2. Jornada do aluno — o que o Caio encontra hoje e onde o I-107 quebra

Para não analisar só no papel, subimos o app servido pelo próprio servidor de produção (`PORT=3169 node server/static.mjs`, exatamente o que roda em `idiomas.mnrs.com.br`) e capturamos as telas principais no Chromium em **desktop (`1280×800`)** e **celular (`390×844`, toque, DPR 2)** com WebGL por software (`ANGLE/SwiftShader` — **FPS em software não representa GPU física**), semeando um estado realista mínimo (`de` B2.1 e `ja` A1 em foco, `en` B2 e `es` B1 em manutenção, 3 cards de alemão).

### 2(a). Evidências visuais (desktop e celular)

| Tela | Captura | O que a tela mostra de verdade |
|---|---|---|
| **Hoje (Desktop)** | ![Hoje desktop](capturas/hoje-desktop.jpg) | Visual editorial bonito, **mas** a barra de 15 abas já estoura em 1280 px (`scrollWidth 1246 > clientWidth 1152`: `Idiomas` fica cortada fora da tela!). O cabeçalho + heatmap vazio consomem ~75% da altura; a 1ª tarefa (`Revisar cards`) aparece cortada no rodapé. Além disso, após as 23h o modo cansaço encurta o plano para 15 min sem botão de override para quem sai de plantão tarde (`src/lib/director.ts:53,78`). |
| **Hoje (Celular 390 px)** | ![Hoje mobile](capturas/hoje-mobile.jpg) | **Só 5 de 15 abas cabem sem rolar** (`scrollWidth 1270` em `351 px`, 3,6× a largura da tela; `Cards` corta na letra **"C"**). Acima da dobra aparecem 5 números + heatmap — **zero tarefas do plano do dia visíveis** antes de rolar uma tela inteira. |
| **Cards (Celular 390 px)** | ![Cards mobile](capturas/cards-mobile.jpg) | **Ponto alto do produto:** leitura limpa, frase médica real com marca em `Atemnot`, estabilidade, lembrança 89%, escada de formatos visível e botões confortáveis. Dois deslizes: a barra superior não rola até a aba ativa (`Cards` continua cortada em `"C"`) e o texto pede atalho de teclado `"Lembre antes de virar (espaço)"` no celular (`src/views/Cards.tsx:152`). |
| **Ler (Desktop, no site)** | ![Ler desktop](capturas/ler-desktop.jpg) | **Prova visual da cisão Site × Artifact:** o botão principal `"Gerar texto"` está desabilitado com *"O Claude só gera textos com a página aberta no claude.ai"*. A opção `"Textos reais da web"` — que é o 1º pilar do I-107 — fica escondida dentro do `<select>` de Tema (`src/views/Read.tsx:169-172`). |
| **Missões (Desktop, no site)** | ![Missões desktop](capturas/missoes-briefing-desktop.jpg) | Briefing excelente (papel, 10 objetivos verificáveis, alvos do diretor), mas fora do `claude.ai` o botão `"Começar a missão"` trava (`src/views/Missions.tsx:135-136`). O mesmo acontece quando o Caio clica no Dr. Weber dentro do Mundo 3D no site! |
| **Atlas / Idiomas (Desktop)** | ![Atlas desktop](capturas/atlas-desktop.jpg) | Ótima visão das 25 lombadas e "Próximos da escada" (`Italiano`, `Nederlands`, `Svenska`). Porém o subtítulo (`src/views/Atlas.tsx:18`) diz *"manutenção (só cards)"*, contradizendo o `Hoje`, e o progresso de cada barra vem apenas do `<select>` manual de nível (`Atlas.tsx:54`), não de evidência medida. |

### 2(b). Fluxo real do dia passo a passo (`App.tsx` → telas)

1. **`src/App.tsx:26-27` — 15 abas no mesmo nível hierárquico:** `Hoje`, `Ler`, `Ouvir`, `Estúdio`, `Treinar`, `Cards`, `Jogos`, `Cenas`, `Falar e escrever`, `Missões`, `Pontes`, `Campanha`, `Progresso`, `Laboratório`, `Idiomas`. Há sobreposição clara de propósito (`Falar e escrever` embute `Missões` em `Produce.tsx:120`; `Cards`, `Jogos`, `Cenas` e `Treinar` disputam a mesma prática; `Progresso` e `Laboratório` dividem métricas). Além disso, `App.tsx:73-76` lê `location.hash` apenas na montagem e não escuta `hashchange`.
2. **`src/views/Today.tsx` — O Diretor (W09) só conhece metade do app:** `director.ts:33` aponta apenas para `cards`, `pontes`, `ler`, `ouvir`, `treinar`, `produzir` e `missoes`. Quatro abas inteiras — **`Estúdio`** (W04), **`Cenas`** (W07), **`Jogos`** (W05/W16) e **`Campanha / 3D`** (W08/W21) — são **ilhas fora do plano do dia**.
3. **`src/views/Cards.tsx` — O coração mais maduro do app:** FSRS-6 (`src/lib/fsrs.ts`), fila intercalada + cota de 20% + pré-requisitos (`src/state.tsx:192`), formatos adaptativos W05, curva de esquecimento e frases reais do Tatoeba (`Cards.tsx:95`). É a única aba que entrega quase tudo offline/no site (exceto o formato `produce` e gerar cards novos via Claude).
4. **`src/views/Read.tsx` — Excelente leitor, mas abre no modo errado:** Tem léxico 0–5 (W03), cores, Sentence Explosion, revisão dentro do texto à la Orbit (`InTextReview.tsx`, W15) e `tBands` 0T/1T/2T/≥3T. Mas abre em `theme = 'serie'` (`Read.tsx:49`), que depende de `caps.ai`, escondendo `Textos reais` no dropdown.
5. **`src/views/Listen.tsx` e `src/views/Train.tsx` — Escuta dividida e bug no XP de fala:**
   - Em `Listen.tsx:78`, gerar episódio exige Claude. Os dois painéis de áudio humano na lateral — `CorpusDictation` (`Listen.tsx:121`) e `HumanVoices` (`Listen.tsx:122`) — só aparecem no site (no Artifact retornam `null`) e hoje `CorpusDictation` está invisível porque a corrida W20 ainda não rodou no magalu, enquanto `HumanVoices` só tem 50 frases em **1 de 25 idiomas** (`de`).
   - Em `Train.tsx:207`, o ciclo `Ouvir → Digitar → Falar` continua gravando eventos `shadowing` **sem `meta.asr`** (`meta: { cycle: true, score }`), mantendo vivo o bug documentado na pendência `W08:243`: a fala avaliada por ASR no ciclo do `Treinar` **paga 0 XP** na Campanha!
6. **`src/views/Campaign.tsx` e `src/views/Progress.tsx` — Sobrecarga vertical extrema:**
   - `Campaign.tsx` + `CampaignRpg.tsx` + `CampaignDepth.tsx` empilham **13 seções** numa única página — incluindo **duas fichas de personagem concorrentes** logo uma abaixo da outra (`SheetPanel` com Base Lv/Job Lv/6 stats/15 skills em `CampaignRpg.tsx:192` e `HeroAndQuests` com Posto/Classe/5 barras de atributos em `CampaignDepth.tsx:57`)!
   - `Progress.tsx` empilha **15 painéis** misturando aprendizado (cobertura, X_Lex, horas, competência/min, lacunas, interferência, grafo de domínio) com administração de infraestrutura (Sync, Escolher voz, Exportar/Importar, Agenda/Calibração, JSON bruto).

### 2(c). Onde exatamente o critério de sucesso I-107 quebra

O critério central do `ROADMAP.md:5` é: *"ler um texto real, gerar frases i+1, jogar 1 cenário por dia e lembrar as palavras 7 dias depois sem reencontrá-las nos cards."* Ele é medido em código por `success7()` em `src/lib/cefr/report.ts:57-74`. Veja onde cada um dos 4 pilares falha na jornada real:

| Pilar do I-107 | Como `src/lib/cefr/report.ts` mede | Onde quebra na jornada real |
|---|---|---|
| **1. Ler um texto real** | `report.ts:59`: `≥ 1` texto nos últimos 7 dias com `url`, `source` ou `theme === 'real'` | `Read.tsx:49,169-172` abre por padrão na série sintética (`serie`/`viagem`), que não conta como real e trava no site. "Textos reais" está escondido no dropdown e a busca automática de textos reais só entrega no `db` do Artifact (via tarefa agendada). |
| **2. Gerar/minerar frases i+1** | `report.ts:60,69`: `≥ 5` cards nos últimos 7 dias com `domain === 'estudio' \|\| domain === 'mineracao'` | **Quebra direta no fluxo:** `src/lib/director.ts:33` **nunca agenda a aba `estudio`**. Mesmo seguindo 100% do plano do `Hoje`, o aluno cria cards em `Ler` (domínio `serie`/`medicina`/`real`) e `Ouvir` (`ouvir`), que **não entram** no filtro `estudio`/`mineracao` de `report.ts:60`! |
| **3. Jogar 1 cenário por dia** | `report.ts:18-20,61-62,70`: `7 de 7 dias` com evento `roleplay_turn` (`meta.w06 === 'turn'`) | **Três quebras:** (1) No objetivo padrão `escuta` (`Today.tsx:74`), `sim` (`Today.tsx:82`) só ativa em dias com `r.o === 'falar'` — ou seja, **3 dias na semana** (ter/qui/sáb, `Today.tsx:24-27`), tornando matematicamente impossível bater `7/7` seguindo o Hoje; (2) se houver fadiga, `director.ts:154` cancela a missão; (3) no site, `Missions.tsx:135` bloqueia todas as missões por falta de `caps.ai`; (4) `Today.tsx:80` marca `missao` como "feita" só por passar 3 min na aba (`sec.missoes >= 180`), mesmo sem falar 1 turno! |
| **4. Lembrar em 7 dias sem reencontrar nos cards** | `report.ts:64-66,71`: teste de 7 dias do experimento (`≥ 80%`), senão proxy = cards de 7–14 dias sem lapso | Como o E01 ainda nunca foi rodado (`E01:38`) e exige `caps.ai` (`experiments.ts`), o app cai sempre no proxy — que mede **cards revisados no FSRS**, exatamente o oposto de *"sem reencontrá-las nos cards"*! |

> **Quebra extra no `Hoje` (`Today.tsx:80`):** o bloco de contraste de interferência (`Pontes`) é marcado como "feito" quando `(dd.drills || 0) > 0` — qualquer ditado no `Treinar` ou partida em `Jogos` apaga o bloco de `Pontes` sem o aluno treinar o contraste. E em `Bridges.tsx:64-65`, apenas **gerar** a lição já soma `dd.readings++` e registra `read_done` antes de ler ou responder o quiz.

---

## 3. Poliglotismo na prática — o que funciona e o que falta para 25 línguas de verdade

### 3(a). Auditoria: `docs/poliglotismo.md` × código real

| Conceito de `docs/poliglotismo.md` | O que está vivo no código | Onde está raso ou faltando |
|---|---|---|
| **Transferência L3 (TPM, LPM, CEM)** | `src/lib/polyglot.ts:16-59` (`prox`, `known`, `bridges`, `knownLine`) injeta até 3 línguas conhecidas nos prompts de `Read`, `Recast`, `XRay` e `Analysis` (`src/lib/prompts.ts:2,32,60`). | A matriz `RAW` (`polyglot.ts:16-21`) tem só **31 pares chutados à mão**; idiomas dos Tiers 3–4 (`tr`, `id`, `th`, `el`, `he`, `vi`, `hu`, `fi`) quase não têm proximidade calibrada (caem no default `0.1`). Sem medição real por dados (ASJP/Swadesh/OMW, adiado em `poliglotismo.md:62`). |
| **EuroCom e "sete peneiras" + contraste intercalado** | `src/views/Bridges.tsx` gera lição de ponte (correspondências, falsos amigos que viram cards, gramática que transfere/não transfere, texto para adivinhar e quiz intercalado de contraste) salva em `l-<lang>/meta/bridge-<src>`. | **Zero conteúdo pronto offline:** depende 100% do Claude (`caps.ai`, travado no site). Não há banco curado de cognatos/falsos amigos nem integração automática com os pacotes OMW/W18. |
| **Interferência medida** | `Recast.tsx:32` e `Missions.tsx:266` somam `prof.interf[src]`; `src/lib/mastery/misconceptions.ts` transforma em misconception com remédio `pontes`; `Progress.tsx:111-117` mostra o painel; `Cards.tsx:60` envia ao formato contrastivo (W15). | Só nasce quando o aluno usa `Recast` ou `Missões` no Artifact. Não há rastreamento temporal fino de intrusão por par de idiomas no log (`prof.interf` é contador acumulado simples, sem janela móvel além do `gapEx`). |
| **Choque entre línguas próximas** | `polyglot.ts:65-71` (`clashes`) dispara aviso em `Atlas.tsx:31` e `Today.tsx:176` quando duas línguas em foco têm `prox >= 0.45` e ambas estão abaixo do B1. | Apenas texto de aviso passivo: o `Hoje` continua empilhando os dois idiomas em foco um logo abaixo do outro na mesma rolagem (`Today.tsx:160`), sem separar blocos de turno (manhã/noite). |
| **Escada de idiomas** | `polyglot.ts:99-118` (`ladder`, `ladderPicks`) ranqueia próximos idiomas por transferência, tier e FSI em `Atlas.tsx:32-42`. | Baseia-se no `<select>` autodeclarado (`app.global.langs[c].level`), não em proficiência medida (X_Lex + sondas CEFR + cobertura). |
| **Manutenção espaçada (Bahrick)** | `polyglot.ts:81-95` (`reactivationDays` 4/7/14/21 d por nível) e `Today.tsx:162-175` mostram dias desde último input e botão `"Reativar · 10 min"`. | Intervalo é fixo por nível — **ignora a taxa de "Errei" nos cards do idioma** (adiado em `poliglotismo.md:64`). O botão `"Reativar · 10 min"` (`Today.tsx:171`) sempre abre `Ler` (nunca `Ouvir` ou `Missões`). |
| **Modo de linguagem (Grosjean)** | `src/lib/covers.ts` muda a cor da lombada/capa por idioma (`applyCover`). | **Incompleto (`poliglotismo.md:63`):** voz ainda não é distinta por idioma na prática (só `de` tem 9 frases ElevenLabs + 50 Tatoeba; resto usa TTS genérico), não há persona/ambiente sonoro próprio, e `Today.tsx` mistura todos os idiomas na mesma página. |

### 3(b). A desigualdade real dos 25 idiomas hoje

O app declara 25 idiomas (`src/lib/languages.ts:20-45`), mas hoje eles vivem em **4 classes muito desiguais**:

| Camada do produto | Cobertura hoje (de 25 idiomas) | Onde dói no estudo real |
|---|---|---|
| Pacote lexical (`wordfreq` + UD + Tatoeba `tx`) | **25 / 25** (`docs/data/packs.md`) | Base ótima! Mas `vi` mede sílabas (não palavras) e `ru`/`fi`/`tr`/`hu`/`cs` têm cobertura total 69–77% nas 20k formas. |
| Kaikki no pacote (gênero, plural, IPA) | **9 / 25** (`de, es, fr, it, nl, sv, da, pl, ru`) | **Faltam 16**, incluindo `en`, `ja`, `zh`, `ko`, `ar` do Grupo A! |
| Camada léxica (`lex.json`: sentidos PT + colocações) | **25 / 25** sentidos/colocações · **0 / 25** registro (`docs/data/lex.md`) | `registro` está zerado em todos os 25 (espera `build_lex.py all` no Mac). `vi` só tem 736 lemas (36 KB). |
| Nível por lema (KELLY / CEFR-J) | **7 / 25** (KELLY: `en, it, ru, ar, zh, sv`; CEFR-J: `en`) | Nem o alemão tem lista lexical CEFR aberta. |
| Estimador CEFR de texto calibrado próprio | **6 / 25** (`de, ja, ar, en, fr, ru`; `zh, ko, th` = `nenhum`) | 16 idiomas usam modelo emprestado (±1,2 nível) e `zh/ko/th` ficam sem estimativa local (`cefr-validacao.md:35`). |
| Cenas visuais prontas (W07, 8 cenas) | **7 / 25** (`de, ja, ar, en, es, fr, it`) | Os outros 18 dependem do Claude gerar o pacote (impossível no site). |
| Áudio humano / voz fixa gravada | **1 / 25** (`de`: 9 ElevenLabs + 50 Tatoeba; Corpus Engine **0 / 25** no ar) | Nos outros 24 idiomas o aluno só tem TTS do sistema/Claude ou clique palavra-a-palavra em "Outras vozes" no site. |
| Mundo 3D próprio (W21) | **2 / 25** (`de` Altstadt e `es` Plaza Mayor) | **23 idiomas** abrem a mesma praça europeia genérica com placas de emoji e nomes de NPC em português (`worlds.ts:347-361`). |
| Escrita não latina (kana/pinyin) no fluxo diário | Parcial | No `ja`, cards guardam kanji sem leitura em kana: digitar kana dá erro no W05 (`W05:95`) e divergência kanji/kana derruba o score do ASR no W11 (`W11:99`). |

### 3(c). Como medir "25 línguas funcionando de verdade" (Painel de Saúde do Portfólio)

Hoje `Atlas.tsx:17` mede o portfólio por um único número autodeclarado (`"X de 25 idiomas no B1 ou acima"`). Para saber de verdade se os 25 idiomas estão vivos (e não enfeite), propomos **6 métricas por idioma**, todas extraídas de dados que o app já grava ou está prestes a gravar:

| Métrica por idioma | Alvo — Foco (1–3 idiomas) | Alvo — Manutenção | De onde sai (arquivo / log / tela) |
|---|---|---|---|
| **Dias ativos na semana** | ≥ 5 de 7 dias (ou meta ajustada por plantão) | ≥ 2 dias de cards + 1 reativação no ciclo | `l-<lang>/days/<yyyy-mm-dd>` (`studiedDays` em `src/state.tsx:214`) |
| **Retenção real em 7d e 30d** | ≥ 88% nas revisões vencidas (30d); ≥ 75% no teste 7d do E01 | ≥ 85% nas revisões vencidas (se < 80%, encurta `reactivationDays` à metade!) | `l-<lang>/events/*` (`kind: 'review'`, `Calibration.tsx`) + `l-<lang>/exp/*` |
| **Cobertura i+1 em textos reais** | Mediana 95–98% com ≥ 1 texto real/semana | ≥ 95% na sessão de reativação | `l-<lang>/texts/*` (`coverage` onde `url \|\| source \|\| theme==='real'`) |
| **Minutos de escuta real / semana** | ≥ 60 min/semana (ou ≥ 30 min em semana de plantão) | ≥ 10 min por reativação no prazo | `l-<lang>/listen/*` + `l-<lang>/days/*` (`listenSec`) + eventos `dictation` do W20 |
| **Taxa de interferência por par** | Tendência de queda em 4 semanas (< 15% dos erros do recast) | < 10% nas reativações | `l-<lang>` (`prof.interf`, `prof.gapEx`) + eventos `output_recast` |
| **Prontidão do idioma (infra de dados)** | 5/5 verde: pacote + `lex` + áudio (Corpus/Voz) + 1ª ponte + 1º texto real pronto | Mínimo 3/5 (pacote + `lex` + voz) | `docs/data/packs.md`, `docs/data/lex.md`, `docs/data/corpus.md`, `l-<lang>/meta/bridge-*` |

---

## 4. 3D em nível de jogo — diagnóstico honesto e o que é realista

### 4(a). Evidência visual do estado atual

Além de ler `src/views/World3D.tsx`, `src/views/world3d/{engine,build,textures}.ts`, `src/lib/world/{worlds.ts,kit.json}` e `docs/specs/W21-mundo-3d.md`, inspecionamos as imagens das issues #105, #108, #112, #113, #114 e #115 em `docs/evidencias/` e tiramos 3 novas capturas ao vivo:

| Cena capturada | Evidência | Diagnóstico direto |
|---|---|---|
| **Altstadt alemã no site sem pacote HD (e no Artifact)** — Desktop | ![Altstadt 3D desktop](capturas/campanha-3d-de-desktop.jpg) | Avatar low-poly de shortinho parado diante de um chafariz octogonal bege sem textura e água azul chapada; prédios-caixa cinzas com janelas pintadas em canvas 2D plano; árvores poligonais de 12 faces; paralelepípedo PBR fotográfico contrastando feio com os objetos low-poly em cima dele; botão azul de missão cortado no canto inferior direito. |
| **Altstadt alemã no celular (390 px)** | ![Altstadt 3D mobile](capturas/campanha-3d-de-mobile.jpg) | Metade da tela acima do 3D é consumida pelo cabeçalho e um parágrafo de 7 linhas sobre XP. O jogo vira uma janelinha pequena, com joystick branco quase invisível sobre o paralelepípedo claro e um botão `"Rolar"` sem função pedagógica. |
| **Cidade genérica em Japonês (`ja`)** — Desktop (igual para 23 de 25 idiomas) | ![Cidade 3D genérica ja](capturas/campanha-3d-ja-generica-desktop.jpg) | `Cidade · 日本語` abre a mesma praça europeia de paralelepípedo com NPCs chamados `"Pregoeiro"` e `"Mestre de Combos"` em **português**, sem nenhuma arquitetura japonesa e um emoji `🚀` cortado lá embaixo. |
| **Pacote HD no site** (`docs/evidencias/issue-105`, `108`, `112`, `113`, `114`, `115`) | Evidências commitadas no repo | **Asset soup clássico:** na Plaza Mayor (`issue-115/depois.jpg`), árvores hiper-realistas de **300 mil triângulos cada** (jogando a cena para **6.521.826 triângulos**!) ficam na frente de caixas brancas com janelas 2D e chafariz de papelão. No Klinikum (`issue-108/klinikum-hd.jpg`), um prédio neoclássico fotográfico divide a rua com uma ambulância estilo Lego (Kenney) e um deserto plano vazio no horizonte. Na Turnhalle (`issue-113`), a placa vermelha fica colada em cima do telhado tampando a claraboia. Os 6 corpos MakeHuman (`issue-114/depois-corpos.jpg`, 2,1–2,3 MB **cada** = 13,5 MB no total) têm estética de *Second Life* (2006) com braços rígidos. |

### 4(b). O que separa o estado atual de "nível de jogo" (frente a referências reais no navegador)

Referências concretas que atingem "nível de jogo" em WebGL/three.js no navegador — como [**Slow Roads**](https://slowroads.io/) (three.js puro, mundos contínuos procedurais com clima e luz atmosférica fluida), [**Bruno Simon**](https://bruno-simon.com/) (three.js + Blender estilizado com direção de arte coesa, iluminação quente, sombras assadas e resposta tátil imediata), showcases estilizados em **PlayCanvas**, e referências de jogos de idiomas como **LingoLooper**, **Noun Town** e **Influent** — provam que **qualidade visual no navegador vem de coesão artística, iluminação e "game feel", nunca de misturar escaneamentos pesados**.

Seis degraus separam o `World3D` atual de um jogo de verdade:

1. **Direção de arte única (o maior salto visual):** abandonar o fotorrealismo remendado (Objaverse + Poly Haven 300k tris + MakeHuman) e adotar **uma única estética estilizada AA** (na linha de *Tiny Glade / Townscaper / Zelda: Wind Waker / Bruno Simon / Animal Crossing*): silhuetas limpas como o próprio `stadtarchiv.glb` (71 KB, CC0, 2 draw calls, `docs/evidencias/issue-105/README.md:49`), paleta quente coerente, iluminação direcional dourada com *baked AO* e céu limpo, zero janelas pintadas em caixas lisas e zero mistura de estilos.
2. **Mundo contínuo e fim do "cercadinho no deserto" (encaixe com a #122):** hoje o mundo é um retângulo plano de `56 × 46 m` (`worlds.ts:160`) cercado por um plano vazio de grama/terra até a névoa (`engine.ts:119`). Nível de jogo exige **bordas naturais que fecham o horizonte** (colinas, morros, fachadas de fundo, água/rio, muralhas ou horizonte estilizado), **regiões conectadas / mapa-múndi MMORPG** (escopo em andamento na **#122**, com streaming por região e portais/estação de trem/aeroporto), e **interiores reais** onde o estudo acontece (ex.: entrar na Notaufnahme em I-166 e ver o paciente na Kabine 3).
3. **Escala realista para 25 idiomas sem modelar 25 cidades do zero:** em vez de criar 25 pacotes manuais (em que 23 ficaram na praça genérica), criar **5 a 6 kits arquitetônicos regionais estilizados** (*Germânico/Centro-Europeu, Ibérico/Mediterrâneo, Leste Asiático, Oriente Médio/Semítico, Nórdico, Urbano Global*) que montam automaticamente bairros críveis para os 25 idiomas, com placas, cartazes, trilha sonora/ambiente, roupas e falas 100% no idioma-alvo (zero português nas etiquetas de NPC!).
4. **Animação, câmera e "game feel":** hoje a câmera é uma órbita rígida que só puxa o braço perto de paredes (`engine.ts:446-452`), o boneco tem um botão `"Rolar"` fora de contexto e os NPCs ficam congelados no mesmo ponto (`engine.ts:421-431`). Para sentir como jogo:
   - **Câmera cinematográfica no diálogo:** ao falar com um morador, a câmera aproxima num enquadramento *over-the-shoulder* suave focando o NPC (escondendo a barra de página).
   - **Modo tela cheia / foco no celular** (sem 7 linhas de texto sobre XP esmagando o canvas!).
   - **Vida na praça:** NPCs circulando por rotas conforme a hora do dia (I-169), som ambiente sutil + passos + feedback tátil ao interagir, e voz gravada/nativa no NPC (I-168) no lugar do TTS robótico.
5. **O 3D precisa ensinar dentro da cena (não ser só um menu bonito para abrir abas):** hoje o 3D é um *launcher*: você anda até o prédio para clicar "Entrar" e sair do 3D para uma aba 2D (e no site, clicar num morador de missão nem funciona porque falta Claude!). Para virar jogo de idiomas:
   - **i+1 ambiental (I-170):** placas, vitrines, cardápio da padaria e a Litfaßsäule mostram frases reais calibradas no léxico do Caio (tocou numa palavra da placa → abre `WordSheet` ali mesmo).
   - **Objetos tocáveis estilo *Influent*:** fundir a ideia de W07 (tocar objetos e ouvir/nomear) dentro do 3D.
   - **Missões jogadas com a cena viva:** o diálogo do W06 roda como caixa de diálogo de RPG sobre a câmera focada no NPC (e no interior da Notaufnahme, com o prontuário/paciente à vista). Continua valendo D-03/D-35: **andar nunca paga XP**; só a evidência linguística paga.
6. **Orçamento real de celular (WebGL mobile):** pelas melhores práticas de three.js mobile, o teto seguro para 30–60 fps num Android médio sem ferver a bateria é **< 100 draw calls**, **< 80k–100k triângulos visíveis**, `devicePixelRatio` travado em ≤ 1,5–2 (1 no Leve), **`THREE.InstancedMesh`** para toda repetição (árvores, postes, bancos, janelas, pedras), texturas em **KTX2/Basis Universal** (ficam comprimidas na VRAM!) + geometria **meshopt/gltfpack**, sombras leves ou assadas e **zero pós-processamento pesado (GTAO/Bloom) no celular**. Hoje a cena HD violava esse teto em **65× nos triângulos** (6,52 milhões!).

### 4(c). O que é realista no Site × no Artifact

| Dimensão | Site / PWA (`idiomas.mnrs.com.br` + #126) | Artifact (`claude.ai`, HTML único ≤ 16 MB) |
|---|---|---|
| **Orçamento de assets 3D** | Streaming por região via HTTP + cache do Service Worker (#126); pode ter 5–6 kits regionais, interiores, KTX2 e áudio nativo sem pesar o carregamento inicial. | **Inviável para nível de jogo:** hoje já está em **7,53 MB** (`dist/artifact.html`) com só 1 kit leve em base64 (47% do teto de 16 MB!). Mais 2 cidades ou kits regionais estouram o limite. |
| **Áudio, Corpus e Vozes** | Toca mp3/ogg do servidor (`/media/corpus`, `/audio`, `/api/speak`, prévias ElevenLabs). | Bloqueado sem rede arbitrária (D-01). |
| **IA (Claude)** | **Hoje bloqueada** (`caps.ai = null`) — precisa ser resolvida (proxy autenticado atrás do Cloudflare Access ou arquitetura decidida no debate t3). | Nativa via `claude.use('sample')` da assinatura do Caio. |
| **Veredito realista** | **É a única casa viável para o 3D em nível de jogo (#122) e para o Corpus Engine (W20).** | **Congelar o 3D do Artifact** no fallback leve (2.5D ou kit mínimo atual sem crescer 1 byte). Não tentar embutir mapa-múndi MMORPG no HTML único. |

---

## 5. Proposta B — Visão, metas (3 meses), missões candidatas e cortes

### 5(a). Para quem é o produto

O produto é para **uma pessoa específica: o Caio** — médico com rotina de plantões, construtor de produtos de IA/saúde digital e aprendiz hiperpoliglota pragmático (meta: **alemão B2.1 → C1** focado em medicina/tech, e **25 idiomas até o B1**, sempre 1–3 em foco e o resto em manutenção).  
Por isso, o produto precisa funcionar em **dois ritmos reais**:
- **Bolso (celular, 5–15 min entre plantões):** abrir direto na próxima atividade de alto valor (1 toque), revisar cards com áudio real, ouvir 3 frases de ditado humano ou fazer 1 cena/missão curta — inclusive offline (#126).
- **Mesa (desktop/Mac, 30–60 min):** ler textos reais no nível i+1, minerar mídia real no Estúdio, explorar o mundo 3D conectado (#122) com missões orais imersivas e gerenciar o portfólio de 25 línguas.

O método permanece inegociável (D-02, D-03, D-35): **competência por minuto, evidência real, i+1 (~98%), narrow input, FSRS-6, recast e escuta diária — zero pontos por volume, zero punição por falta.**

### 5(b). Salto de qualidade nos próximos ~3 meses (4 metas mensuráveis)

| Meta | Métrica | Alvo numérico (em 90 dias) | De onde o número sai (arquivo / log / tela) |
|---|---|---|---|
| **Meta 1 · Uma casa só, usada de verdade** | (a) Dias ativos/semana no app unificado<br>(b) Revisões com histórico completo no idioma principal (`de`)<br>(c) Experimentos N-of-1 concluídos<br>(d) Funcionalidades do I-107 funcionando na porta principal | (a) **≥ 5 dias/sem em ≥ 10 de 12 semanas**<br>(b) **≥ 400 revisões completas** (destrava otimizador D-14)<br>(c) **≥ 2 replicações do E01** registradas<br>(d) **100% (4/4)** rodando na mesma porta (Site/PWA) | (a) `l-de/days/*` → `Campaign.tsx` (`weekNow`)<br>(b) `l-de/events/*` (`kind:'review'`) → `Calibration.tsx` (`historiesFromEvents`)<br>(c) `l-de/exp/*` + `docs/experiments/E01-recuperacao-x-releitura.md`<br>(d) Checklist E2E no site real (`idiomas.mnrs.com.br`) |
| **Meta 2 · Aprendizagem real (I-107 sem proxy enganoso)** | (a) Retenção real 30d em revisões vencidas (`de`)<br>(b) Cobertura mediana em textos reais (`meta.real`)<br>(c) Frases i+1 mineradas/semana<br>(d) Missões com fala/semana<br>(e) Retenção a 7 dias sem card (E01) | (a) **≥ 88%**<br>(b) **95% a 98%**, com **≥ 2 textos reais/sem**<br>(c) **≥ 5 frases/sem**<br>(d) **≥ 5 dias/sem** com `roleplay_turn`<br>(e) **≥ 75%** no braço vencedor do E01 | (a) `l-de/events/*` → `Progress.tsx` / `Calibration.tsx`<br>(b) `l-de/texts/*` (`url \|\| source`) → `src/lib/cefr/report.ts` (`success7`)<br>(c) `l-de/cards/*` (`domain: 'estudio' \| 'mineracao'`)<br>(d) `l-de/events/*` (`kind: 'roleplay_turn'`, `meta.w06 === 'turn'`)<br>(e) `l-de/exp/*` → `Lab.tsx` |
| **Meta 3 · 25 línguas vivas (sair do "só alemão")** | (a) Idiomas com pacote + `lex` com registro Kaikki<br>(b) Idiomas com áudio humano no Corpus Engine (magalu)<br>(c) Idiomas do Grupo A (10) sem estado vazio ao abrir (ponte + áudio + 1º texto)<br>(d) Reativações de manutenção cumpridas no prazo | (a) **25/25** (registro Kaikki > 0 onde existir no Wiktionary)<br>(b) **≥ 10 idiomas** (todo o Grupo A com FLEURS + Lingua Libre no ar)<br>(c) **10/10** idiomas do Grupo A<br>(d) **≥ 80%** das reativações no prazo nos idiomas em manutenção | (a) `docs/data/packs.md` e `docs/data/lex.md` (coluna `registro`)<br>(b) `docs/data/corpus.md` gerado por `scripts/corpus/report.mjs --from https://idiomas.mnrs.com.br`<br>(c) `l-<lang>/meta/bridge-*` + `/api/corpus/stats`<br>(d) `src/lib/polyglot.ts` (`reactivationDue`) + `l-<lang>/days/*` |
| **Meta 4 · 3D em nível de jogo que ensina (#122)** | (a) Draw calls e triângulos visíveis (modo Leve)<br>(b) FPS real medido em Android físico (I-171)<br>(c) Idiomas do Grupo A com cenário próprio (não genérico)<br>(d) Interiores jogáveis + missões iniciadas pelo 3D gerando evento no log | (a) **< 100 draw calls** e **< 100.000 triângulos** (vs 6,52M no HD atual)<br>(b) **≥ 30 fps estáveis** no Android físico<br>(c) **10/10** do Grupo A (via 5 kits regionais estilizados)<br>(d) **≥ 1 interior** (Notaufnahme I-166) e **≥ 70%** das sessões no 3D gerando evento linguístico real | (a) `renderer.info.render` em `scripts/world/benchmark_*.py`<br>(b) Medição real no Android do Caio (registrada em `docs/evidencias/`)<br>(c) `src/lib/world/worlds.ts` (`full === true`)<br>(d) `l-<lang>/events/*` (`roleplay_turn`/`review`/`dictation` com `meta.fromWorld: true`) |

### 5(c). Missões candidatas (7 missões, encaixadas com #122 e #126 sem duplicar)

> **Como se encaixam com as missões já abertas:** **#126 (PWA offline)** cuida de instalação, cache offline e fila local; **#122 (mundo 3D / mapa-múndi estilo MMORPG)** cuida da arquitetura de regiões conectadas, streaming e travessia. As missões abaixo **não duplicam** nenhuma das duas — elas resolvem a cisão de produto, a UX diária, as 25 línguas, a direção de arte/pedagogia do 3D e a governança dos docs.

#### M1 · Uma casa só e a 1ª semana real (Fechar a cisão Site × Artifact + ligar magalu)
- **Objetivo:** eliminar o limbo onde o Site não tem IA e o Artifact não tem rede/3D HD/Corpus, ligar a sincronização W19 e o Corpus Engine W20 no servidor magalu, e colocar o Caio para concluir a 1ª semana real (I-108) e a 1ª replicação do E01.
- **Por que agora:** hoje nenhum outro trabalho gera retorno real enquanto não existir uma porta única onde o Caio consiga fazer cards, ler, ouvir áudio humano, conversar nas missões e andar no 3D sem trocar de app no meio.
- **Critérios de aceite verificáveis:**
  1. Decisão arquitetural fechada e em produção: o site `idiomas.mnrs.com.br` (atrás do Cloudflare Access) executa 100% do ciclo (incluindo chamadas de IA via endpoint autenticado no servidor com teto de gasto, **ou** decisão explícita documentada se o Artifact continuar obrigatório para IA com transição sem atrito).
  2. Sync W19 com primeira semeadura feita (`sync_doc` populada no magalu, `W19:39-40` marcados `[x]`) e login Google no Cloudflare Access (`W19:31`).
  3. Migration `003_corpus.sql` rodada no magalu com FLEURS + Lingua Libre de alemão carregados, `CorpusDictation.tsx` tocando e gravando `dictation`, e `docs/data/corpus.md` gerado (`W20:43-45`).
  4. Roteiro real P1/I-108 executado pelo Caio por 7 dias no alemão (≥ 5 dias ativos, 1 missão real W06, 1 cena real W07, 1 replicação E01 iniciada e registrada).
- **Riscos:** custo de API se a IA entrar no servidor (mitigar com teto mensal rígido, cache e modelo adequado por tarefa — rápido para glosa/recast, forte para missão/análise); dependência de ações manuais do Caio no Google Cloud / claude.ai.
- **Dependências:** nenhuma (destrava M2, M3, M5, M6 e potencializa #126).
- **Tamanho:** **M** · **Notas (1–5):** Impacto **5** · Esforço **3** · Risco **3**.

#### M2 · Faxina de UX e Jornada I-107 sem atrito (de 15 abas para 5 núcleos)
- **Objetivo:** transformar uma interface de 15 abas que estoura no desktop e esconde 10 abas no celular numa experiência limpa, mobile-first, onde o `Hoje` leva diretamente aos 4 pilares do I-107 sem ilhas perdidas.
- **Por que agora:** cada nova feature adicionada sobre 15 abas piora a usabilidade no celular. Consertar o fluxo antes de encher mais conteúdo multiplica o uso diário real.
- **Critérios de aceite verificáveis:**
  1. Navegação principal reduzida para **5 núcleos** (ex.: `Hoje`, `Estudar` [Ler / Ouvir / Estúdio], `Praticar` [Cards / Treinar / Jogos / Cenas], `Mundo` [3D + Missões + Campanha], `Portfólio` [Idiomas / Pontes / Progresso / Lab]), com **0 overflow horizontal** em desktop `1280 px` e barra inferior ou topo 100% visível em `390 px`.
  2. No `Hoje` mobile (`390×844`), o botão `"Começar"` da 1ª atividade do dia aparece **acima da dobra** (visível sem rolar); modo cansaço após 23h oferece botão `"Estou descansado (usar meta normal)"`.
  3. As 6 quebras do I-107 corrigidas com testes: `Estúdio` entra no plano do `director.ts`; `Ler` oferece `"Textos reais"` como opção de 1º nível (não escondido no `<select>`); `sim`/missões e `success7` usam o mesmo critério (turno falado `roleplay_turn`, não 3 min de aba aberta); `Today.tsx:80` não marca `contraste` por drill aleatório; `Train.tsx:207` grava `meta.asr` no Ciclo; `Campaign.tsx` elimina a duplicação entre `SheetPanel` e `HeroAndQuests`.
  4. `App.tsx` passa a responder a `hashchange`, e `Cards.tsx` oculta dicas de teclado (`"(espaço)"`) em dispositivos de toque (`pointer: coarse`).
- **Riscos:** mexer em `App.tsx` e `Today.tsx` pode quebrar testes ou hábitos; mitigar mantendo os hashes antigos (`#ler`, `#cards`, etc.) como redirecionamento compatível.
- **Dependências:** nenhuma técnica (mas brilha junto com M1 e #126).
- **Tamanho:** **M** · **Notas (1–5):** Impacto **5** · Esforço **3** · Risco **2**.

#### M3 · 25 línguas vivas: dados fechados, Corpus do Grupo A e Pontes prontas
- **Objetivo:** tirar o app do estado "alemão completo + 24 rascunhos" e fazer o estudo poliglota funcionar de verdade nos 10 idiomas do Grupo A (e com base limpa nos 25).
- **Por que agora:** o Caio pediu explicitamente *"o estudo de 25 línguas funcionando de verdade"*; hoje 16 idiomas não têm Kaikki, 25 têm `registro = 0`, 24 não têm áudio humano no ar e `Pontes` está vazia sem Claude.
- **Critérios de aceite verificáveis:**
  1. `build_lex.py all` rodado no Mac com `kaikki.org`: `docs/data/lex.md` passa a ter `registro > 0` nos idiomas cobertos; Kaikki expandido nos pacotes para os 10 idiomas do Grupo A (incluindo IPA/leituras em `en, ja, zh, ko, ar`).
  2. Corpus Engine no magalu com FLEURS + Lingua Libre carregados para os **10 idiomas do Grupo A** (`de, en, es, fr, it, zh, ja, ko, ar, ru`), confirmado em `docs/data/corpus.md`, e `director.ts` chamando a busca do corpus por cobertura/domínio (I-143) + criação de card com `ctx` (`W20:50`).
  3. Suporte real a leitura em **kana** (`ja`) e **pinyin** (`zh`) nos cards, na correção do W05 (`W05:95`) e no `compare()` do W11 (`W11:83,99`), com testes unitários.
  4. `Pontes` (`Bridges.tsx`) com **lições EuroCom pré-geradas/cacheadas** para os pares principais a partir de `pt`/`en`/`de` (funcionando instantaneamente sem esperar LLM), matriz de proximidade `polyglot.ts` calibrada com dados (OMW/Swadesh) nos 25 idiomas, e `reactivationDays` ajustado automaticamente pela taxa de "Errei" dos cards.
  5. Novo **Painel de Saúde dos 25 Idiomas** no `Atlas` mostrando, por idioma, as 6 métricas da seção 3(c) em vez de só o `<select>` manual.
- **Riscos:** tempo de download/importação do FLEURS para 10 idiomas (~3 GB em disco no magalu — cabe com folga abaixo do gatilho de 10 GB da D-78); qualidade de segmentação/transliteração em `zh`/`ja`/`ar`/`th`.
- **Dependências:** M1 (corrida W20 no magalu + acesso ao Mac).
- **Tamanho:** **G** · **Notas (1–5):** Impacto **5** · Esforço **4** · Risco **2**.

#### M4 · Direção de arte estilizada única + 5 kits regionais + 30 fps no celular (complemento visual à #122)
- **Objetivo:** acabar com a "cara de Minecraft" e com a "sopa de assets" no 3D — substituindo a mistura de fotogrametria pesada + MakeHuman + caixas 2D por **uma estética estilizada AA coesa**, rodando suave em celular Android e cobrindo os 10 idiomas do Grupo A com 5 kits arquitetônicos regionais.
- **Por que agora:** a #122 está construindo o motor de regiões conectadas estilo MMORPG; se o motor conectar regiões com árvores de 300k triângulos e caixas com janelas 2D, o mundo ficará maior mas continuará feio e travando no celular.
- **Critérios de aceite verificáveis:**
  1. Guia de arte e pipeline unificado (Blender + `gltfpack` meshopt + KTX2/Basis + `InstancedMesh`): **zero** árvore de 300k tris, **zero** corpo MakeHuman de 2,3 MB, **zero** caixa com janela desenhada em canvas 2D plano.
  2. Orçamento técnico travado em teste automatizado + benchmark: **< 100 draw calls/quadro**, **< 100.000 triângulos visíveis** no modo Leve e **< 200.000** no Alto, **≥ 30 fps estáveis medidos em Android físico** (fecha I-171).
  3. **5 kits regionais estilizados** (Germânico, Ibérico/Mediterrâneo, Leste Asiático, Árabe/Semítico, Nórdico/Urbano) cobrindo os **10 idiomas do Grupo A** com arquitetura, placas, iluminação, horizonte contínuo (sem deserto plano vazio) e nomes/falas 100% no idioma-alvo (fim dos NPCs `"Pregoeiro"` em português no japonês!).
  4. Câmera cinematográfica *over-the-shoulder* ao dialogar com NPCs, botão de tela cheia no celular (sem 7 linhas de texto acima do canvas), joystick com contraste legível e remoção do botão `"Rolar"`.
  5. Artifact congelado no fallback leve (2.5D ou kit mínimo atual sem aumentar `dist/artifact.html`).
- **Riscos:** encontrar/produzir kits estilizados CC0/CC-BY coerentes entre si para 5 culturas sem estourar o tempo (mitigar gerando variações modulares em Blender como o piloto bem-sucedido `scripts/world/stadtarchiv.py` da issue #105, que pesou 71 KB e 2 draw calls!).
- **Dependências:** coordenação direta com **#122** (mesmo formato de regiões/streaming).
- **Tamanho:** **G** · **Notas (1–5):** Impacto **5** · Esforço **4** · Risco **4**.

#### M5 · 3D que ensina de verdade: interior da Notaufnahme, voz nativa e i+1 ambiental
- **Objetivo:** transformar o mundo 3D de "menu 3D bonito" em ambiente real de aprendizagem onde a imersão gera evidência pedagógica.
- **Por que agora:** sem ligação real com estudo, o 3D vira brinquedo visitado 2 vezes e abandonado. Com interior jogável, voz nativa e placas i+1, o 3D vira o *modo de linguagem* (Grosjean) que puxa o Caio para dentro do idioma todos os dias.
- **Critérios de aceite verificáveis:**
  1. **Interior da Notaufnahme (I-166):** entrar pela porta do Klinikum carrega a sala de triagem/Kabine 3 e executa a missão `consulta` (W06) como caixa de diálogo de RPG integrada à cena (sem rolar para fora do canvas), gravando eventos `roleplay_turn` com `meta.fromWorld: true`.
  2. **Voz real nos NPCs (I-168):** falas fixas dos moradores tocam áudio nativo/voz fixa do idioma (cache do servidor / mp3) em vez do TTS do navegador.
  3. **i+1 ambiental (I-170):** placas, vitrines e a Litfaßsäule exibem frases reais do pacote/corpus com exatamente 1 palavra desconhecida do léxico do Caio; tocar na placa abre a `WordSheet` e permite criar card ali mesmo.
  4. **Rotinas por hora do dia (I-169) + objetos tocáveis:** moradores mudam posição/fala entre manhã, tarde e noite; objetos-chave da praça/interior (pão na padaria, estetoscópio na Notaufnahme) podem ser tocados para ouvir e nomear (trazendo o melhor do W07/*Influent* para dentro do 3D).
- **Riscos:** manter a UI de diálogo legível no celular sobre o canvas 3D (mitigar com painel inferior retrátil e modo voz de 1 toque).
- **Dependências:** M1 (IA funcionando no site + áudio no servidor) e M4/#122 (cena estilizada + streaming de interior).
- **Tamanho:** **M** · **Notas (1–5):** Impacto **4** · Esforço **3** · Risco **2**.

#### M6 · Voz unificada e escuta diária sem gargalo de cota (Fechar W19 voz)
- **Objetivo:** resolver o limite `voice_limit = 3` da conta ElevenLabs (D-79), subir o cache de TTS no servidor com teto rígido e conectar escuta real ao dia a dia sem custo surpresa.
- **Por que agora:** o objetivo declarado do `ROADMAP.md:7` é *"entender vídeos sem legenda e podcasts"*, mas hoje a voz unificada do W19 parou na escolha de prévias (`W19:42-44`) e só 9 frases foram geradas no alemão.
- **Critérios de aceite verificáveis:**
  1. Decisão formal revendo D-79 para o `voice_limit = 3` (ex.: 2 vozes fixas para idiomas em foco + áudio humano FLEURS/Tatoeba/Lingua Libre como padrão nos demais, ou plano com mais vagas).
  2. Endpoint de TTS no servidor com cache por SHA-256 (`bridge_audio`), teto mensal em caracteres configurável no `.env` e fallback silencioso para áudio humano/sistema quando atingir o teto (`W19:44`).
  3. `scripts/audio/generate.mjs` lendo a escolha de voz via `/api/sync` (`W19:43`).
  4. Painel de escuta do `Hoje` integrando FLEURS/Tatoeba humano + registro rápido de podcast/YouTube com 1 toque para abrir legenda no `Estúdio`.
- **Riscos:** vazamento ou estouro de créditos ElevenLabs (mitigar com `character_count` verificado antes de cada geração e trava dura no servidor).
- **Dependências:** M1 (W19 sync e servidor configurados).
- **Tamanho:** **M** · **Notas (1–5):** Impacto **4** · Esforço **3** · Risco **3**.

#### M7 · Saneamento documental e guarda automática contra deriva
- **Objetivo:** fechar as 15 contradições levantadas na Seção 1(c), atualizar `ROADMAP.md`, `DECISIONS.md`, `docs/program-state.json` e `docs/INSIGHTS-CHECKLIST.md`, e impedir no CI que docs voltem a mentir sobre o estado do código.
- **Por que agora:** com várias IAs trabalhando em paralelo (Codex, Gemini, Claude), docs contraditórios fazem cada agente desperdiçar rodadas refazendo o que já existe (`ko/th/vi`, `buildSession`) ou perseguindo caminhos mortos (Common Voice no site, `.glb` como arquivo extra no Artifact).
- **Critérios de aceite verificáveis:**
  1. Todas as 15 contradições da Seção 1(c) corrigidas; W19 adicionada a `docs/program-state.json` com PRs reais de W08/W19/W20/W21.
  2. Decisões superadas (D-10, D-17, D-36, D-73, D-74 e contradição interna da D-75) explicitamente marcadas conforme a regra do topo de `DECISIONS.md`.
  3. Novo teste em `src/lib/specs.test.ts` verificando que todo workstream em `ROADMAP.md` existe em `docs/program-state.json` e que toda spec em `docs/specs/W*.md` está mapeada.
- **Riscos:** mínimo (só documentação e 1 teste rápido).
- **Dependências:** decisão da parte t3/t4 desta própria missão #137 (pode ser absorvida parcialmente pela t4).
- **Tamanho:** **P** · **Notas (1–5):** Impacto **3** · Esforço **1** · Risco **1**.

#### Matriz resumo de priorização (Impacto × Esforço × Risco · escala 1–5)

| Ordem | Missão | Tam. | Impacto | Esforço | Risco | Relação | Encaixe |
|---|---|---|---:|---:|---:|---|---|
| 1 | **M1 · Uma casa só + 1ª semana real** | M | 5 | 3 | 3 | Altíssima | Destrava uso real, W19, W20 e #126 |
| 2 | **M7 · Saneamento documental + guarda no CI** | P | 3 | 1 | 1 | Vitória rápida | Alinha equipe de IAs antes das próximas ondas |
| 3 | **M2 · Faxina de UX (15 → 5 núcleos) + corrigir I-107** | M | 5 | 3 | 2 | Altíssima | Remove atrito diário no celular |
| 4 | **M3 · 25 línguas vivas (Kaikki, Corpus Grupo A, Pontes)** | G | 5 | 4 | 2 | Alta | Entrega "25 línguas de verdade" |
| 5 | **M4 · Arte estilizada única + 5 kits regionais + 30 fps** | G | 5 | 4 | 4 | Alta (estratégica) | Complementa #122 no visual e mobile |
| 6 | **M6 · Voz unificada com cache e teto (fechar W19)** | M | 4 | 3 | 3 | Média-alta | Entrega voz reconhecível sem estourar cota |
| 7 | **M5 · 3D que ensina (Notaufnahme, voz NPC, i+1 ambiental)** | M | 4 | 3 | 2 | Alta (após M1+M4) | Transforma o 3D em ambiente de imersão |

---

### 5(d). O que CORTAR ou CONGELAR agora

Para os repositórios "saírem do lugar", dizer **não** é tão importante quanto priorizar:

1. **CORTAR o caminho de fotogrametria HD crua no 3D** (árvores Poly Haven de 300k triângulos, casas fotoescaneadas soltas do Objaverse de 3–85 MB e corpos MakeHuman de 2,3 MB/cada). Esse caminho criou a "sopa de assets", levou a cena espanhola a 6,52 milhões de triângulos e não escala para 25 culturas.
2. **CONGELAR novos assets 3D no `dist/artifact.html`.** Com `7,53 MB` em base64 (quase metade do limite de 16 MB) só para 1 kit leve, tentar embutir mapa-múndi MMORPG ou novos biomas no Artifact é beco sem saída. O Artifact fica congelado no fallback leve/2.5D; o 3D nível de jogo vive no Site/PWA.
3. **CORTAR mecânicas RPG decorativas ou duplicadas na Campanha:** remover o botão `"Rolar"` (Espaço) do 3D (sem utilidade pedagógica) e fundir as duas fichas concorrentes (`SheetPanel` em `CampaignRpg.tsx` × `HeroAndQuests` em `CampaignDepth.tsx`) em uma ficha limpa só.
4. **CONGELAR novas features nas abas `Jogos` (W05/W16) e `Cenas` SVG 2D (W07).** O que existe já funciona e fica acessível dentro de `Praticar`, mas não vale investir mais ciclos em cenas SVG esquemáticas ou minijogos avulsos enquanto o 3D estilizado e o fluxo principal I-107 estiverem inacabados.
5. **ENCERRAR a pendência do Mozilla Common Voice para hospedagem no site** (proibida pelos termos do MDC, D-78/I-139) e **CONGELAR as fontes P2–P4 do Corpus Engine** (OPUS, Leipzig, FSI/DLI, DRAL, MLS, VoxPopuli, FLORES+, passe sintético de IA I-140) até FLEURS + Lingua Libre + Tatoeba estarem rodando no magalu e gerando eventos reais nos 10 idiomas do Grupo A.
6. **CONGELAR otimizações prematuras de algoritmos** (FSRS-7 D-13, SSP-MMC-FSRS, otimizador em Web Worker, recalibração BKT, `EncounterLog` alterando agendamento, calibração por confiança declarada I-155, Scribe pago W19:46, agente ElevenLabs por telefone W19:45, LanguageTool automático) **até existirem dados reais no log** (≥ 400 revisões completas para FSRS, ≥ 2.000 eventos para BKT, 2 replicações do E01 fechadas).
7. **APOSENTAR a ponte manual D-73 (`scripts/bridge/apply.ts`)** assim que o sync automático da W19 (D-75) completar a primeira semeadura — manter dois mecanismos de sincronização só gera divergência e custo de manutenção.

---

## 6. Pontos em que esperamos discordância de uma proposta de engenharia (Proposta A / Codex)

Para enriquecer o debate conduzido pela terceira IA (parte t3 / Claude), registro explicitamente onde uma visão centrada em **produto, aprendizagem e experiência** provavelmente vai colidir com uma visão centrada em **código e engenharia**:

1. **Fim do Artifact como porta principal (rever D-01) × preservar "IA grátis sem servidor de LLM":**
   - *Tensão esperada:* a engenharia pode defender manter o Artifact como porta principal para não pagar/gerenciar chave de API de LLM no servidor magalu e evitar risco de custo ou abuso.
   - *Posição da Proposta B:* a cisão Site × Artifact é o **defeito nº 1 de produto**. Um app em que você anda no 3D HD no site, clica no Dr. Weber e lê *"abra no claude.ai"* nunca vai ser usado todo dia. Com o site já atrás do Cloudflare Access (só o e-mail do Caio) e um teto mensal rígido no servidor (ou escolha consciente de priorizar o Site/PWA como porta única), o custo de algumas chamadas pessoais de estudo é mínimo perto do custo de ter um produto quebrado em dois.
2. **Descartar o pipeline HD (Objaverse + Poly Haven + MakeHuman) × aproveitar o código já mergeado:**
   - *Tensão esperada:* a engenharia investiu múltiplos PRs recentes (#104, #110, #116, #118, #119, #120) no pipeline `hd_buildings.mjs` / `hd_people.mjs` e pode querer apenas "otimizar LODs e decimar malhas".
   - *Posição da Proposta B:* otimizar triângulos não resolve o choque de direção de arte visto nas capturas (`issue-108`, `114`, `115`). Mesmo decimados, MakeHuman estilo 2006 + ambulância Kenney + árvores fotográficas + casas de Troyes não parecem um jogo coeso e não escalam para 25 línguas (como o próprio `issue-115` provou ao não achar fachadas espanholas CC-BY viáveis!). Um pipeline estilizado modular no Blender (como o `stadtarchiv.py` de 71 KB) entrega muito mais beleza, leveza e escala.
3. **Faxina de UX agora (15 abas → 5 núcleos) × refatoração interna primeiro (`state.tsx`, code-splitting, store):**
   - *Tensão esperada:* a engenharia deve apontar dívidas reais de arquitetura (ex.: `src/state.tsx` global mutável com `bump()`, `dist/index.html` de 2,13 MB em singlefile mesmo no site sem code-splitting por rota, `list()` limitado a 1.000 docs).
   - *Posição da Proposta B:* code-splitting no site faz total sentido (e ajuda o celular!), mas uma grande reescrita interna de `state.tsx` antes de destravar uso real, reduzir 15 abas para 5 e corrigir o I-107 seria mais um mês de código invisível enquanto a queixa literal do Caio continua sem resposta (*"os repos não saem do lugar"*).
4. **Congelar algoritmos e infraestrutura sofisticada × "fechar a arquitetura limpa":**
   - *Tensão esperada:* a engenharia pode querer completar o recálculo de FSRS no servidor (D-75), reconstrução de léxico pelo log, otimizador em worker e novos importadores de corpus.
   - *Posição da Proposta B:* sem ≥ 400 revisões reais e 1 semana real de uso (I-108), tudo isso é sofisticação no vácuo. O maior risco do projeto não é bug matemático no FSRS-6 (já tem 948 testes verdes!) — é **zero dias de estudo real por atrito de produto**.
5. **Investir cedo no 3D de nível de jogo (M4/M5 + #122) × tratar o 3D como distração cara:**
   - *Tensão esperada:* a engenharia pode ressuscitar o espírito da D-10 original e propor estacionar o 3D para focar só em estabilidade, testes e backend.
   - *Posição da Proposta B:* o Caio pediu literalmente *"3D em nível de jogo"*. Além de motivação (que decide se ele abre o app após um plantão), quando o 3D ganha voz nativa (I-168), placas i+1 (I-170) e interiores de missão (I-166), ele passa a ser o ambiente cognitivo que separa cada língua (modo de linguagem de Grosjean) — desde que sob orçamento mobile estrito e sem quebrar D-03/D-35.
6. **Confiabilidade de voz/áudio com custo controlado × engenharia acrobática gratuita:**
   - *Tensão esperada:* a engenharia pode preferir empilhar mais scrapers de áudio ao vivo (`server/speak.mjs`) e manter o fluxo manual via MCP do Grok no Mac para evitar pagar qualquer API.
   - *Posição da Proposta B:* o áudio humano gratuito (FLEURS + Lingua Libre + Tatoeba no Corpus Engine) deve ser a base dos 25 idiomas, mas para a voz fixa consistente das missões/cards do idioma em foco, um cache simples no servidor com teto mensal vence um fluxo manual dependente do Mac ligado e limitado a 3 vozes.
