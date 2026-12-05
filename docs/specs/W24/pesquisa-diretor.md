# W24 · Pesquisa do Diretor Criativo de Quests Adaptativas (RPG-10 / RPG-21 / RPG-24 / RPG-25 / RPG-26 / RPG-30)

> **Status:** Pesquisa concluída e reconciliada com o dossiê integrado em `mission/168` (`fb17337`) e com o núcleo RPG da `main` (`b471adf`) — somente documento; nenhuma implementação ou decisão definitiva (cabe à arquitetura `r2t3`/`r2t4`/`r8t1` e à revisão do dono).
> **Data de referência e consulta de fontes externas:** 2026-12-04.
> **Referência obrigatória de requisitos:** `docs/rpg-visao-backlog.md` (consultado na íntegra em `origin/main` `b471adf`: regras de produto, "Loop de jogo e diretor criativo", **RPG-01 a RPG-31**, checkpoints C0–C4, "Identidade dos lugares, profissões e calendário cultural" e "Candidatas de jogo com crianças e cachorros"; este documento referencia o backlog e não o substitui) e `docs/rpg-arquiteto-falas.md` (regras de fala para o diretor criativo em RPG-10/21/24).
> **Documentos relacionados no repositório:** `ROADMAP.md`, `DECISIONS.md` (em especial D-01 a D-06, D-09, D-11, D-32, D-34, D-35, D-37, D-38, D-41, D-52, D-53, D-62, D-72, D-75, D-78, D-84, D-88 em `origin/main`, D-90 e **D-91** em `origin/main`), `FINDINGS.md`, `docs/agent-api.md`, `docs/audio-elevenlabs.md`, `docs/rpg-mapa-execucao.md` (`origin/main`) e `docs/residencia-ideias.md`.
> **Coordenação com o dossiê da #168 (`origin/mission/168` `fb17337`):** integra e referencia diretamente os resultados já entregues em `#170` (voz ElevenLabs), `#171` (design de RPG: Doran/Parberry, rAthena, autodeterminação — usado como base sem repetição), `#172` (inventário C0), `#175` (anti-softlock e perfil CEFR), `#177` (cadeia-piloto), `#178` (vínculos, multirrota e direitos de mídia), `#179` (inventário de desafios e evidência), `#180` (fontes históricas 1120/1845), `#181` (inventário de eventos e avisos), `#182` (mundo vivo e agência), `#184` (calendário cultural e profissões), `#185` (identidade de NPC, voz estável e overlays) e `#186` (qualidade de conversa com profissão e sazonal sem FOMO). A pesquisa `#169` (cidade/OSM) segue em paralelo; este documento não toca nos arquivos nem branches de `#122`, `#141` e `#137`, apenas registra pontos de interface.

---

## 0. Inventário do que já existe no repositório (reaproveitar antes de criar peça nova)

Antes de propor qualquer serviço novo, o código atual já resolve mais da metade da fundação do diretor criativo — mas com lacunas claras que a W24 precisará estender:

| Peça já existente | Onde está | O que já faz e serve direto | O que falta para o diretor adaptativo (RPG-10/21/24/25) |
|---|---|---|---|
| **Núcleo RPG puro + Arquiteto das falas (`origin/main`, PRs #201/#205/#209/#212/#218, D-91)** | `src/lib/rpg/{items,collections,quest,validate,curriculum,pilotLines,save}.ts`, `docs/rpg-arquiteto-falas.md` | Já entrega grafo de quest multirrota (`QuestDef`/`Edge`), ajuda escalonada em 5 degraus (`ASSISTED_FROM = 4`), operações atômicas/idempotentes (`applyOp`, `opIdOf`), moeda `euro` aprovada em `rpg/inv` (fora de `l-<lang>/`, D-91), **validador exaustivo anti-softlock** (`validate.ts`), currículo "eu consigo…" (`UNITS`, `unitStates`, **`nextUnits(lingua, estados)`** — entrada oficial do diretor criativo!), `glossForLine` (tocar na palavra = ajuda), `porque` por opção, distratores plausíveis e `cena` para voz dirigida `eleven_v4`. | Ainda cobre apenas a missão-piloto (`pilot.ts`/`pilotLines.ts`, `de`/`fr` em A0 e B1); faltam catálogo de templates parametrizáveis, gerador/provedor de quests, fontes datadas, fila editorial de rascunhos, regras de sync/fusão para `rpg/*` (`#185`) e faixas intermediárias A1/A2/B2/C1. |
| **Diretor determinístico do dia (W09)** | `src/lib/director.ts` | Calcula orçamento diário, fadiga (`fatigue`), equilíbrio semanal por modalidade (`ler`/`ouvir`/`treinar`/`produzir`), prioridade de FSRS vencidos (`due`), `misc` ativas (misconceptions) e âncora de missão/leitura (`anchor`). Pura e explicável. | Escolhe *qual aba* e *quantos minutos*, não *qual quest narrativa*, tema pessoal, fontes datadas ou adaptação multi-rota. Atenção (`#172`): há três estruturas chamadas "quest" e duas chamadas "director" — separar nomes no contrato RPG-01. |
| **Diretor pedagógico de cenários (W06)** | `src/lib/scenario/director.ts` | `pickTargets(m, level, gaps, uses, n)` pontua construções-alvo de `src/data/missions/targets.ts` usando `prof.gaps` (recast) e contagem de usos anteriores (`scn/stats`). | Não consulta itens FSRS vencidos/sanguessugas, `nextUnits()` do currículo RPG, preferências temáticas do jogador nem déficit por modalidade (escuta/leitura/fala/escrita). |
| **Motor, tipos e validador de cenários (W06)** | `src/lib/scenario/types.ts`, `validate.ts`, `engine.ts`, `store.ts` | `MissionDef` declarativo (fases, objetivos, slots ocultos, variáveis limitadas, finais, `targets`), `step()` puro que valida propostas do LLM contra citação literal (D-02/D-34), `retry()` recuperável, `scn/drafts/<id>` com `needsReview: true`. | Fases são lineares (`phase.next` único); o contraexemplo da `#175` mostrou que `validateMission()` do W06 aceita final inalcançável (logo o Gate 1 deve se apoiar no validador exaustivo de `src/lib/rpg/validate.ts`), e `src/lib/scenario/evidence.ts` hoje não grava `hints` no evento (`#172`/`#179`). |
| **Prompts centralizados** | `src/lib/prompts.ts` | `readingPrompt` (i+1 ~98%, reciclagem, input flood de `gaps`), `recastPrompt` (`ERROR_CATS` + `used` + interferência L3), `missionOpenPrompt`/`missionTurnPrompt` (`MISSION_PROMPT_V`), `cefrRatePrompt`, `adaptPrompt`. | `LEARNER` está fixo no código (linha 6: médico brasileiro em alemão B2) — precisa virar perfil configurável por jogador/idioma (RPG-10/RPG-21, sem hardcode do dono). |
| **Caixa de entrada de agentes e resumo (W12)** | `src/lib/agentInbox.ts`, `docs/agent-api.md` | Já tem `kind: 'scenario.draft'` validado por `validateMission()` e salvo em `l-<lang>/scn/drafts/<doc_id>` com `needsReview: true` (D-35); `scriptOk()` para os 25 idiomas; glosa PT obrigatória até A2; `buildSummary()` grava `l-<lang>/agent/summary` com `dueList`, `leeches`, `hard`, `gaps`, `recentErrors`, `interference`, `graph` (pré-requisitos BKT). Tarefas agendadas no `claude.ai` via `ArtifactData` já rodam diariamente. | `scenario.draft` valida apenas `MissionDef` atual (sem fontes, licença, data de referência, cobertura lexical, `nextUnits` ou checagem de segurança); `summary` não expõe preferências de temas do RPG, `unitStates`, histórico de quests recentes nem déficit semanal por modalidade. |
| **Conector MCP `idiomas` e Sync (W19, D-75 + PR #215)** | `server/mcp.mjs`, `server/sync.mjs`, `server/syncMerge.mjs`, `src/lib/sync.ts`, `db/migrations/002_sync.sql` | Sincroniza documentos `l-<lang>/*` (inclusive `scn/drafts`, `scn/runs`, `scn/chars`, `inbox`) entre Artifact (`/mcp/<token>` `idiomas_sync`), site (`/api/sync`) e Postgres `sync_doc`. Login do site pelo Google via Cloudflare Access (`idiomas-login`) já está ativo (`PR #215`, 2026-12-04). | `sync_doc` ainda é single-tenant (sem `user_id` e com `IDIOMAS_TOKEN` único); `syncMerge.mjs` só faz merge semântico para `cards`, `days` e `events` (demais caminhos usam LWW por `t`); `SyncEngine.run` (`src/lib/sync.ts`) não semeia `rpg/*` nem coleções novas fora de `MERGEABLE`/`CHOICE` na primeira sincronização do site (`#181`/`#185`). |
| **Pacotes lexicais e cobertura (W03/W10/W18)** | `src/lib/words.ts`, `src/lib/lexicon/index.ts`, `src/data/lang/pack.ts`, `src/data/lang/lex.ts`, `src/lib/cefr/estimate.ts` | `profile()` calcula cobertura contra estados 0–5 do aluno; `oneT()`/`tBands()` medem frases 1T; `lang/<c>.json` traz 20k formas, Zipf e lemas; `lang/<c>.lex.json` traz sentidos PT/EN e colocações; `estimateText()` + `fitFor()` estimam CEFR offline. | Não há hoje um validador unificado de texto de quest que combine cobertura lexical + compostos alemães + CEFR + registro. |
| **LanguageTool em lote (W16, D-53)** | `src/lib/agents/languagetool.ts`, `scripts/lt/check.ts` | Conecta em Docker local (`erikvl87/languagetool`) ou API pública e mapeia regras do LT para as 14 categorias de `ERROR_CATS`. Cobre 14/25 idiomas (inclui `de`). | Hoje gera apenas `cards.add` a partir de erros do aluno; pode ser reutilizado diretamente como Gate 3 de validação gramatical de quests geradas. |
| **Quests diárias determinísticas e atributos (W08)** | `src/lib/game/quests.ts`, `src/lib/game/levels.ts` | `seedOf`/`rng` (FNV-1a + mulberry32) sorteiam missões determinísticas por `(lang, day)` com `shield` (plantão reduz de 3 para 1); `levels.ts` calcula 6 stats cumulativos (`MEM`, `OUV`, `LEI`, `VOZ`, `PEN`, `RET`) sem decaimento. | `quests.ts` hoje gera metas operacionais ("zere o atraso"), não quests narrativas situadas no mundo. |
| **Lembrete PWA (W22, D-88 em `origin/main`)** | `src/lib/lembrete.ts`, `docs/specs/W22-pwa.md` §9 | Camada 1 implementada: opt-in por gesto, 1 aviso/dia, `periodicsync` (Chromium), timer de aba aberta e `.ics` diário (iPhone). Camada 2 desenhada: Web Push + VAPID (I-179). | Dispara apenas para revisão FSRS vencida; precisa de preferência unificada para digest opcional de quest/meta diária e horário silencioso (RPG-26). |
| **LLM no Artifact e TTS no servidor** | `src/lib/claude.ts` (`askJSON`), `server/tts.mjs` (D-90) | `askJSON` chama `claude.use('sample')` no Artifact sem chave de API; `server/tts.mjs` já implementa padrão exemplar de chave no `.env`, cache em disco por SHA-256, `ledger.json` de teto diário/mensal e rate-limit por minuto. | O site (`idiomas.mnrs.com.br`) não tem `caps.ai` (`unavailable_here`); o padrão de ledger/teto/cache de `server/tts.mjs` serve de molde direto para um eventual endpoint/worker de geração de quests no servidor. |

---

## 1. Opções de provedor para gerar quests

> **Regra de ouro sobre assinaturas de chat vs. API (verificado em 2026-12-04):**
> **Nenhuma assinatura de chat de consumidor (ChatGPT Plus, Claude Pro, Google AI Pro) concede acesso de API de servidor sem faturamento separado.**
> - **OpenAI:** ChatGPT Plus ($20/mês) é estritamente para os apps/web do ChatGPT e **não** inclui créditos de API; a API (`platform.openai.com`) é cobrada separadamente por token ([OpenAI Terms of Use](https://openai.com/policies/terms-of-use/), verificado 2026-12-04; notas sobre créditos promocionais ocasionais em planos Pro/Business corporativos não substituem a conta de API dedicada).
> - **Anthropic:** Claude Pro (`claude.ai`) e Claude Console/API (`platform.claude.com/settings/billing`) são produtos com cobrança totalmente separada ([Claude Help Center — Why is Claude API usage billed separately from my paid Claude plan?](https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan), consultado em 2026-12-04). Além disso, os [Consumer Terms](https://www.anthropic.com/legal/consumer-terms) restringem credenciais/OAuth de assinatura a apps oficiais da Anthropic — extrair token de sessão/OAuth para usar em backend próprio ou multiusuário viola os termos.
> - **Google:** Assinaturas Google AI Pro/Ultra (consumidor) são separadas do faturamento da Gemini Developer API (`aistudio.google.com/docs/pricing`). O Google AI Studio oferece **Free Tier** para modelos selecionados, mas com dois alertas contratuais oficiais nos [Gemini API Additional Terms of Service](https://aistudio.google.com/docs/terms) (consultado em 2026-12-04): (1) no Free Tier, prompts e respostas podem ser usados para melhorar produtos do Google e revisados por humanos; (2) *"You may use only Paid Services when making API Clients available to users in the European Economic Area, Switzerland, or the United Kingdom"* (relevante caso algum amigo jogue da Europa).

### 1.1 Opção 1 — API paga por uso no servidor (OpenAI, Anthropic ou Google Gemini)

O backend do site (`server/` no Magalu ou job cron no mesmo host) chama a API oficial de um provedor configurável (interface `QuestProvider` atrás de variável de ambiente, sem chave no cliente/HTML — mesmo padrão de `server/tts.mjs` na D-90), preferencialmente via **Batch API** (50% de desconto em todos os três fornecedores) e **Structured Outputs / JSON Schema** estrito:

- **OpenAI API** ([Pricing](https://developers.openai.com/api/docs/pricing), [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs), [Batch API](https://developers.openai.com/api/docs/guides/batch), consultados em 2026-12-04):
  - Modelos candidatos para geração de quests: `gpt-5-nano` ($0,05 / $0,40 MTok), `gpt-6-luna` ($0,10 / $0,50 MTok), `gpt-4.1-mini` ($0,40 / $1,60 MTok), `gpt-5-mini` ($0,25 / $2,00 MTok), `gpt-5.4-mini` ($0,75 / $4,50 MTok) e `gpt-6.1-terra` ($1,00 / $5,00 MTok). Batch API corta 50%; Prompt Caching automático economiza 75–90% em prefixos repetidos.
  - Credencial: `OPENAI_API_KEY` no `.env` do servidor + conta pré-paga em `platform.openai.com`.
- **Anthropic API** ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Batch Processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), consultados em 2026-12-04):
  - Modelos candidatos: `Claude Haiku 5.5` ($0,10 / $0,50 MTok até 100K tokens; atenção: tokenizador Claude 4.7+/5.x gera ~30% mais tokens pelo mesmo texto, conforme doc oficial), `Claude Haiku 4.5` ($1,00 / $5,00 MTok), `Claude Sonnet 5.5` ($2,00 / $10,00 MTok), `Claude Sonnet 4.6` ($3,00 / $15,00 MTok). Batch API corta 50%; Prompt Caching reduz leitura de prefixo para 0,05×–0,10× e acumula com Batch.
  - Credencial: `ANTHROPIC_API_KEY` no `.env` do servidor + créditos pré-pagos em `platform.claude.com/settings/billing`.
- **Google Gemini Developer API** ([Pricing](https://aistudio.google.com/docs/pricing), [Batch API](https://aistudio.google.com/docs/batch-api), [Rate Limits](https://aistudio.google.com/docs/rate-limits), consultados em 2026-12-04):
  - Modelos candidatos: `gemini-2.5-flash-lite` ($0,10 / $0,40 MTok; modelo legado em transição), `gemini-3.1-flash-lite` ($0,25 / $1,50 MTok), `gemini-3.5-flash-lite` ($0,30 / $2,50 MTok), `gemini-3.8-flash` ($0,75 / $3,75 MTok promocional até 31/12/2026; **$1,50 / $7,50 a partir de 01/01/2027**), `gemini-4-hydrogen` ($1,50 / $7,50 MTok). Batch API corta 50%. Em Paid Tier, dados **não** são usados para treinamento. *Free Tier* existe para prototipagem em alguns modelos (ex.: Flash-Lite, 3.8 Flash), com cotas dinâmicas por projeto visíveis em `aistudio.google.com/rate-limit` (não publicadas como constante fixa na doc oficial — **a confirmar** no painel do projeto).
  - Credencial: `GEMINI_API_KEY` no `.env` + billing Google Cloud vinculado (Paid Tier) para privacidade e ausência de bloqueio regional EEA/UK.
- **Nota breve sobre roteadores/alternativas (OpenRouter / DeepSeek):** funcionam como fallback de provedor único compatível com SDK OpenAI, mas introduzem intermediário extra de privacidade/faturamento sem ganho de preço relevante frente a `gpt-6-luna` / `Haiku 5.5` / `Gemini 3.1 Flash-Lite` (~$0,001–$0,004/quest). Preços de terceiros ficam **a confirmar** caso a arquitetura queira roteador.

### 1.2 Opção 2 — Geração em lote por agente/CLI (tarefas agendadas no `claude.ai` ou CLI no servidor/Mac)

Há dois subcasos muito distintos em termos contratuais e operacionais:

1. **Subcaso 2A — Tarefas agendadas do `claude.ai` via `ArtifactData` (ZERO chave de API nova; já funciona hoje em W12):**
   - Exatamente como já operam "Busca diária de textos reais" e "Cards dos meus erros" (`docs/agent-api.md` linhas 194–200): uma tarefa agendada na conta pessoal do Caio lê `l-<lang>/agent/summary` e `l-<lang>/director/prefs`, gera 1–7 rascunhos validáveis e grava `kind: 'scenario.draft'` (ou novo `kind: 'quest.draft'`) em `l-<lang>/inbox` via `ArtifactData`.
   - Ao abrir o Artifact (ou sincronizar via W19 `/mcp/<token>`), o app valida tudo deterministicamente e coloca na fila `needsReview: true`.
   - **Limite real:** serve estritamente para uso pessoal do titular da conta (1 jogador). Não atende 5 jogadores com contas independentes sem transformar a conta pessoal em serviço de terceiros.
2. **Subcaso 2B — CLIs de agente no servidor/Mac (`claude` Code CLI, `codex` CLI, `gemini` CLI):**
   - **Claude Code CLI** ([Overview](https://code.claude.com/docs/en/overview)): autenticação OAuth é para uso interativo do titular em desenvolvimento; para automação headless/servidor em produto, a Anthropic exige `ANTHROPIC_API_KEY` (cobrança Console API).
   - **OpenAI Codex CLI** ([Codex CLI](https://learn.chatgpt.com/docs/codex/cli), [Auth](https://learn.chatgpt.com/docs/auth)): login com ChatGPT Plus/Pro é interativo (OAuth de navegador) e voltado a fluxo individual de dev; para servidores headless, cron ou CI/CD, exige `OPENAI_API_KEY` (`codex login --with-api-key`), que cai na cobrança pay-as-you-go da Opção 1.
   - **Gemini CLI** ([github.com/google-gemini/gemini-cli](https://github.com/google-gemini/gemini-cli)): conta Google pessoal tem cota diária gratuita interativa, mas sob termos de consumidor (dados podem melhorar produtos); ao apontar `GEMINI_API_KEY` com billing ativo, cada chamada é cobrada por token como na Opção 1.
   - **Conclusão sobre CLIs em servidor:** usar CLI de desenvolvimento como "atalho gratuito" para backend de 5 jogadores é frágil (quebra em renovação OAuth) e arrisca violação de Termos de Serviço. Em servidor headless, CLI só faz sentido com API key oficial — e nesse caso chamar a API HTTP/Batch direto em Node (sem overhead de CLI/sandbox) é mais barato, previsível e auditável.

### 1.3 Opção 3 — Recursos nativos do próprio Artifact (`claude.use('sample')`) — **ZERO chave de API nova**

- O app já implementa `askJSON()` em `src/lib/claude.ts` usando `claude.use('sample')` com `modelTier: 'quick' | 'default' | 'complex'` e `cache: false`.
- **Como funciona:** quando o jogador abre o app no `claude.ai` e pede uma quest nova (ou gera o lote semanal da própria sessão), a página chama `askJSON(questDirectorPrompt(...))`, recebe o JSON, passa pelos validadores locais em TypeScript (schema, cobertura `lang/<c>.json`, CEFR `estimateText`) e salva como rascunho em `l-<lang>/scn/drafts/<id>` (`needsReview: true`). Se o sync W19 (`/mcp/<token>`) estiver ligado, a quest aprovada sincroniza automaticamente para o site no Magalu!
- **Vantagens:** zero chave de API nova, zero custo incremental para o dono, já autorizado na lista canônica da D-37 (`"sample": {}`), sem risco de violar ToS (é a capacidade oficial da plataforma).
- **Limitações:**
  1. **Não funciona no site `idiomas.mnrs.com.br`** (`caps.ai === null` → erro `unavailable_here`).
  2. Depende de o usuário estar com a aba aberta no `claude.ai` (não gera sozinho em segundo plano na madrugada, salvo combinado com Subcaso 2A).
  3. Sujeito ao `rate_limited` da conta do usuário no `claude.ai` (limite diário exato não é publicado como número fixo — **a medir**).
  4. Não roda LanguageTool (sem rede externa no Artifact, D-01/D-53).

### 1.4 Opção 4 — Modelo local (Ollama / `llama.cpp` no Magalu ou Mac; WebLLM no navegador)

- **No servidor Magalu ou Mac (Ollama / `llama.cpp`):**
  - Tanto [Ollama Structured Outputs](https://ollama.com/blog/structured-outputs) quanto [`llama.cpp`](https://github.com/ggml-org/llama.cpp) (via gramáticas GBNF / JSON Schema) garantem sintaxe JSON 100% aderente ao schema sem custo marginal por token.
  - **Requisito mínimo de hardware para qualidade aceitável em alemão B1–C1:** modelos 7B–14B em quantização Q4_K_M (ex.: Qwen 2.5/3 14B, Gemma 3 12B, Mistral Nemo 12B) exigem ~6–10 GB de RAM/VRAM livres apenas para o peso + contexto KV. Em CPU pura (sem GPU), a geração de ~2.000 tokens de saída leva dezenas de segundos a alguns minutos por quest — aceitável apenas em **lote noturno**, nunca em tempo real.
  - **Dado faltante (a confirmar):** especificação real da VPS no Magalu (vCPUs, RAM livre, disco, presença ou ausência de GPU) — não existe no repositório. Se a VPS tiver 2–4 GB de RAM, modelo local de 12B–14B simplesmente não cabe sem travar Postgres/Node; um 3B–4B cabe em memória mas degrada declinação e naturalidade em alemão.
  - **Alternativa Mac do Caio:** gerar lotes semanais localmente no Mac (Apple Silicon com memória unificada) e subir o pacote aprovado via git/API/inbox.
- **No navegador (WebLLM / WebGPU):** descartado para P0/P1 — exigiria baixar 2–5 GB de pesos no celular, bateria/RAM crítica no iPhone e incompatibilidade total com o teto de 16 MB do Artifact (D-01).

### 1.5 Opção 5 — Só templates (motor combinatório determinístico) — **ZERO chave de API nova, 100% offline**

- **Como funciona:** biblioteca curada de templates de quest (compatíveis com `MissionDef` + grafo RPG-22) parametrizados por tabelas tipadas de:
  - locais e NPCs da região (`src/lib/world/worlds.ts` + catálogo W24);
  - variáveis narrativas (restrição alimentar, orçamento, produto em falta, sintoma fictício benigno, encomenda, documento a decifrar);
  - alvos lexicais/FSRS sorteados deterministicamente por `seedOf(lang + '|' + day + '|' + theme)` + `mulberry32` (já em `src/lib/game/quests.ts`);
  - frases reais licenciadas do `lang/<c>.json` (`tx`/`cx`) e Corpus Engine (`corpus_sentence`, W20) + diálogos estruturados com escolhas e pistas graduais pré-escritas e revisadas por humanos.
- **Vantagens:** **zero chave de API**, **$0/mês**, **100% offline** (Site PWA + Artifact), zero alucinação factual/clínica/financeira, cobertura lexical e gramatical garantidas em tempo de build, funciona imediatamente para 1 ou 5 jogadores.
- **Limitações:** variedade narrativa finita (repete estrutura após esgotar combinações se não houver renovação editorial ou camada LLM opcional); não comenta notícia de mercado *da semana* sozinho sem um parser/extrator de dados abertos (ex.: séries do Destatis/Eurostat/BCE preenchidas em template).

### 1.6 Matriz comparativa de provedores, credenciais e ações do dono

| Opção | Assinatura de chat dá API? | Credencial exigida | Onde roda | Funciona sem chave nova? | Custo marginal (geração) | O que o dono precisa confirmar / contratar |
|---|---|---|---|---|---|---|
| **5. Só templates (determinístico)** | N/A | Nenhuma | Site + Artifact + Offline | **Sim** | $0 | Nada a contratar; aprovar curadoria inicial de templates no W24 |
| **3. Artifact `sample` (`askJSON`)** | Usa a própria plataforma `claude.ai` (não é chave de API externa) | Permissão `"sample": {}` (já na D-37) | Só Artifact (`claude.ai`) | **Sim** | $0 incremental | Nada a contratar; confirmar cota prática de uso no dia a dia |
| **2A. Tarefa agendada `claude.ai` (`ArtifactData`)** | Usa a própria conta `claude.ai` (uso pessoal) | Nenhuma chave nova (usa `ArtifactData`, já ativo em W12) | Nuvem `claude.ai` → `inbox` → Sync W19 | **Sim** (só 1 jogador) | $0 incremental | Criar/ativar tarefa agendada de rascunho semanal (como já fez na busca diária) |
| **1A. OpenAI API (Batch / Std)** | **NÃO** (ChatGPT Plus não inclui API) | `OPENAI_API_KEY` no `.env` do servidor | Servidor Magalu (atende Site + Artifact via sync) | Não | ~$0,0006–$0,015 / quest | Criar/usar conta em `platform.openai.com`, pré-pagar créditos (ex.: $5–$10), definir teto mensal |
| **1B. Anthropic API (Batch / Std)** | **NÃO** (Claude Pro/Max não dá chave gratuita ilimitada; cobrança separada) | `ANTHROPIC_API_KEY` no `.env` do servidor | Servidor Magalu | Não | ~$0,001–$0,023 / quest | Criar/usar conta em `platform.claude.com`, pré-pagar créditos, definir teto mensal |
| **1C. Google Gemini API (Paid / Free)** | **NÃO** (Google AI Pro não dá Paid API; Free Tier usa dados p/ treino e bloqueia usuários EEA/UK) | `GEMINI_API_KEY` no `.env` do servidor | Servidor Magalu | Parcial (Free Tier com restrições) | $0 (Free) ou ~$0,0006–$0,011 / quest (Paid Batch) | Para produção privada: vincular billing Google Cloud (Paid Tier) e definir teto; confirmar se algum jogador está na UE/UK |
| **2B. CLI no servidor (Codex/Claude/Gemini)** | **NÃO** para backend automatizado/multiusuário (OAuth é interativo/pessoal) | API key oficial (cai na Opção 1) | Servidor Magalu / Mac | Não em produção | Igual à Opção 1 | Não usar OAuth de chat em servidor; se usar CLI no Mac pessoal, confirmar se é só geração manual assistida |
| **4. Modelo local (Ollama / `llama.cpp`)** | N/A | Nenhuma chave externa | VPS Magalu ou Mac do Caio | **Sim** (se hardware suportar) | $0 API (custo de RAM/VPS **a confirmar**) | Confirmar RAM/CPU/GPU do Magalu (`free -h`, `lscpu`) ou decidir rodar lote no Mac |

---

## 2. Custo por quest e por mês (1 jogador e 5 jogadores; 1 quest/dia)

### 2.1 Premissas explícitas de consumo de tokens (estimativa inicial — a medir em piloto)

1. **Geração de 1 quest completa (template curado + preenchimento narrativo, diálogos de abertura, 3–4 degraus de pista, rotas alternativas, glossário A2/B1 e debrief):**
   - Entrada base: **2.500 tokens** (~1.600 tokens estáveis de sistema/schema/catálogo da cidade + ~900 tokens variáveis de resumo do jogador, FSRS vencidos, lacunas e trecho curto de fonte).
   - Saída base: **2.000 tokens** de JSON estruturado.
   - Fator de retrabalho / revisão automática (1 em cada 5 quests regenerada após falha em gate): **1,2×** → consumo efetivo estimado por quest aprovada = **3.000 tokens de entrada + 2.400 tokens de saída**.
   - **Ajuste oficial de tokenizador Anthropic 4.7+/5.x:** conforme [Anthropic Pricing](https://platform.claude.com/docs/en/about-claude/pricing) (consultado em 2026-12-04), modelos Claude 4.7+ (incluindo Haiku 5.5 e Sonnet 5.5) produzem **~30% mais tokens** para o mesmo texto; nas linhas desses modelos abaixo já aplicamos **1,3×** (3.900 entrada / 3.120 saída).
   - **Alerta de *thinking tokens*:** modelos com raciocínio estendido (Gemini 2.5+/3.x/4, OpenAI reasoning) cobram *thinking tokens* como saída. A tabela assume raciocínio desligado ou mínimo (`thinking_budget: 0` / `reasoning_effort: low`), adequado para preenchimento de template estruturado; com raciocínio alto, a saída pode subir **2×–3×** (a medir no piloto).
2. **Cenários exigidos:**
   - **1 jogador, 1 quest/dia:** 30 quests/mês.
   - **5 jogadores, 1 quest/dia (100% exclusivas):** 150 quests/mês.
   - **5 jogadores, 1 quest/dia (pool compartilhado por `(idioma, região, tema, faixa CEFR)` + parametrização local):** estimativa de **45 quests base/mês** (redução de ~70%, mantendo variedade semanal por tema/nível).

### 2.2 Preços oficiais verificados e custo projetado — SOMENTE geração da quest

> Todas as tarifas abaixo foram verificadas diretamente nas páginas oficiais em **2026-12-04**:
> - OpenAI: [developers.openai.com/api/docs/pricing](https://developers.openai.com/api/docs/pricing)
> - Anthropic: [platform.claude.com/docs/en/about-claude/pricing](https://platform.claude.com/docs/en/about-claude/pricing)
> - Google Gemini: [aistudio.google.com/docs/pricing](https://aistudio.google.com/docs/pricing) (redirecionamento canônico de `ai.google.dev/gemini-api/docs/pricing`)

| Provedor e modelo | Tarifa oficial Std (in / out por 1M tok) | Tarifa Batch (-50%) | Custo / quest (Std) | Custo / quest (Batch) | 1 jog. / mês (30q Batch) | 5 jog. exclusivas / mês (150q Batch) | 5 jog. pool 45q / mês (Batch) |
|---|---|---|---|---|---|---|---|
| **Templates / Artifact `sample` / Tarefa `claude.ai`** | $0 incremental | $0 | **$0,0000** | **$0,0000** | **$0,00** | **$0,00** *(só templates)* | **$0,00** *(só templates)* |
| **OpenAI `gpt-5-nano`** | $0,05 / $0,40 | $0,025 / $0,20 | $0,0011 | $0,0006 | **$0,02** | **$0,08** | **$0,02** |
| **OpenAI `gpt-6-luna`** | $0,10 / $0,50 | $0,05 / $0,25 | $0,0015 | $0,0008 | **$0,02** | **$0,11** | **$0,03** |
| **Google `gemini-2.5-flash-lite`** *(legado)* | $0,10 / $0,40 | $0,05 / $0,20 | $0,0013 | $0,0006 | **$0,02** | **$0,09** | **$0,03** |
| **Anthropic `Claude Haiku 5.5`** *(≤100K, ×1,3 tok)* | $0,10 / $0,50 | $0,05 / $0,25 | $0,0020 | $0,0010 | **$0,03** | **$0,15** | **$0,04** |
| **Google `gemini-3.1-flash-lite`** | $0,25 / $1,50 | $0,125 / $0,75 | $0,0044 | $0,0022 | **$0,07** | **$0,33** | **$0,10** |
| **OpenAI `gpt-4.1-mini`** | $0,40 / $1,60 | $0,20 / $0,80 | $0,0050 | $0,0025 | **$0,08** | **$0,38** | **$0,11** |
| **OpenAI `gpt-5-mini`** | $0,25 / $2,00 | $0,125 / $1,00 | $0,0056 | $0,0028 | **$0,08** | **$0,42** | **$0,12** |
| **Google `gemini-3.5-flash-lite`** | $0,30 / $2,50 | $0,15 / $1,25 | $0,0069 | $0,0035 | **$0,10** | **$0,52** | **$0,16** |
| **Google `gemini-3.8-flash`** *(promo até 31/12/2026)* | $0,75 / $3,75 | $0,375 / $1,875 | $0,0113 | $0,0056 | **$0,17** | **$0,84** | **$0,25** |
| **OpenAI `gpt-5.4-mini`** | $0,75 / $4,50 | $0,375 / $2,25 | $0,0131 | $0,0065 | **$0,20** | **$0,98** | **$0,29** |
| **OpenAI `gpt-6.1-terra`** / **Anthropic `Haiku 4.5`** | $1,00 / $5,00 | $0,50 / $2,50 | $0,0150 | $0,0075 | **$0,23** | **$1,13** | **$0,34** |
| **Google `gemini-4-hydrogen`** / **`3.8-flash` (2027+)** | $1,50 / $7,50 | $0,75 / $3,75 | $0,0225 | $0,0113 | **$0,34** | **$1,69** | **$0,51** |
| **Anthropic `Claude Sonnet 5.5`** *(×1,3 tok)* | $2,00 / $10,00 | $1,00 / $5,00 | $0,0390 | $0,0195 | **$0,59** | **$2,93** | **$0,88** |
| **Anthropic `Claude Sonnet 4.6`** | $3,00 / $15,00 | $1,50 / $7,50 | $0,0450 | $0,0225 | **$0,68** | **$3,38** | **$1,01** |

*Observação:* Os totais mensais são calculados sobre o custo unitário exato (sem arredondamento prévio) com arredondamento padrão ao centavo. No modo **Standard** (síncrono, sem Batch), os valores mensais acima dobram — ainda assim ficando abaixo de **$0,40/mês** para 1 jogador nos modelos mini/lite e abaixo de **$2,00/mês** para 5 jogadores exclusivos com `gpt-5.4-mini` ou `gemini-3.5-flash-lite`.

### 2.3 Custo oculto que domina o orçamento: turnos abertos ao vivo e voz (separação obrigatória)

Gerar a quest **não** é o gargalo financeiro. O que multiplica o custo em 3× a 50× é o **runtime**:

1. **Turnos de diálogo aberto com LLM ao vivo (se usados no site fora do Artifact):**
   - Estimativa de 10 turnos/quest (~18.000 tokens de entrada acumulada, sendo 12.000 cacheáveis + 6.000 novos, e ~3.500 tokens de saída):
     - `gpt-6-luna`: ~$0,0025/sessão → **$0,07/mês** (1 jog.) / **$0,37/mês** (5 jog.).
     - `Claude Haiku 5.5` (×1,3 tok): ~$0,0032/sessão → **$0,10/mês** (1 jog.) / **$0,48/mês** (5 jog.).
     - `gpt-5-mini` / `gpt-4.1-mini`: ~$0,009/sessão → **$0,27/mês** (1 jog.) / **$1,35/mês** (5 jog.).
     - `Claude Sonnet 5.5` (com prompt caching): ~$0,063/sessão → **$1,88/mês** (1 jog.) / **$9,40/mês** (5 jog.).
   - Em **modo estruturado/offline** (escolhas + preenchimento + recast único no fim): custo de turnos = **$0**.
2. **Voz sintética ElevenLabs (D-90, `server/tts.mjs`, cruzado com `#170` e `#185`):**
   - A pesquisa `#170` (`docs/research/freiburg-viva/02-voz-elevenlabs.md`, consultada via [elevenlabs.io/pricing/api](https://elevenlabs.io/pricing/api) em 2026-12-04, sem desconto de franquia) estimou que na Arquitetura C (híbrido push-to-talk → Scribe v2 + árvore de intenções com falas em cache + LLM seletivo em 15% dos turnos), o custo típico por jogador é de **US$ 0,020 em 15 min** e **US$ 0,040 em 30 min** (preparar 48 falas iniciais custa ~US$ 0,125 uma vez para todos). Saldo, conversão em créditos e tarifa efetiva da conta atual seguem **a medir na conta**.
   - **Achado crítico da `#185` (`inventario-identidade-voz-overlay.md`):** ao medir as 37 falas dirigidas reais de `audio/de/npc/script.json` (`eleven_v4`), 65 caracteres exibidos na tela viram **89 caracteres enviados** por causa das tags emocionais de direção (**+38% de consumo de caracteres**, não descontado na planilha inicial da `#170`). Um kit de 24 falas dirigidas por NPC âncora consome ~2.150 caracteres (~US$ 0,09 em Flash / US$ 0,17 em `eleven_v4`, preço de tabela sem franquia).
   - Se cada quest adaptativa gerar ~1.000 caracteres inéditos falados por NPCs (ou ~1.380 chars com tags `eleven_v4`) sem reuso entre jogadores, 5 jogadores × 30 quests = **150.000–207.000 caracteres/mês** (75%–104% do teto padrão `ELEVENLABS_MONTHLY_CHARS = 200.000`). Já com **pool compartilhado + cache por SHA-256** (D-90) + áudio humano licenciado (D-77/W20) + fallback de voz do sistema, o consumo fica sob controle — confirmando que o gargalo financeiro é voz não cacheada e diálogo livre ao vivo, **não** a geração de texto da quest.
3. **Fontes externas e infraestrutura auxiliar:**
   - LanguageTool em Docker no servidor: $0 API (custo de RAM **a confirmar**).
   - Web Push VAPID: $0 (enviado direto do Node aos endpoints push dos navegadores).
   - E-mail digest opcional via Resend ([resend.com/pricing](https://resend.com/pricing), verificado em 2026-12-04): **plano Free $0/mês** até **3.000 e-mails/mês e 100/dia** (5 jogadores × 30 dias = 150 e-mails/mês, 5% da cota gratuita).
   - Grounding com Google Search (caso usado na API Gemini 3+): 5.000 buscas grátis/mês compartilhadas, depois $14/1.000 buscas ([aistudio.google.com/docs/pricing](https://aistudio.google.com/docs/pricing), 2026-12-04) — desnecessário se o coletor de fontes abertas rodar via HTTP/RSS próprio.

---

## 3. Desenho de geração barata e segura

O princípio central vem de **D-02** e **`docs/rpg-visao-backlog.md`** ("Loop de jogo e diretor criativo"): **o motor possui a mecânica, o grafo, os NPCs, os itens, o dinheiro e o estado; o LLM só preenche a camada narrativa/linguística dentro de um schema validado.**

### 3.1 Arquitetura em 2 camadas: Templates curados + preenchimento controlado

Em vez de pedir ao LLM "invente uma missão de RPG do zero" (caro, sujeito a softlock, invenção de NPCs/itens inexistentes e texto genérico com cara de IA):

1. **Catálogo de Templates Estruturais (código/dados curados, versionados no repo):**
   - Baseado nas estruturas já pesquisadas em `#171` (Doran/Parberry, rAthena), nos **storylets em dois eixos (motivação × estrutura mecânica com cooldown)** e no padrão **Branch and Bottleneck (diamante em DAG)** da `#178`, nas famílias já validadas do W06 (`consulta`, `mercado`, `detetive`, `negociacao`, `entrevista`, `escape`, `pitch`, `aluguel`, `aeroporto`, `congresso`) e no núcleo já mesclado na `main` (`src/lib/rpg/quest.ts` — `QuestDef`/`Edge`/`op`/`ajuda` em 5 degraus — e `docs/rpg-arquiteto-falas.md`).
   - Cada template fixa em código: o **grafo de estados e rotas alternativas** (ex.: Rota A comunicação direta, Rota B favor/troca/compra conforme D-91, Rota C resolução assistida), as **regras de inventário/moeda** (`op` compartilhado entre rotas convergentes para nunca pagar duas vezes; faixas permitidas nunca decididas pelo LLM), os **tipos de evidência pedagógica** e a **garantia de anti-softlock** verificável por `src/lib/rpg/validate.ts`.
2. **Preenchimento de Slots (LLM ou combinatório determinístico):**
   - O diretor monta um pacote compacto de entrada (`DirectorQuestRequest`) contendo: `templateId`, `region`, `npcs` reais da região (âncoras/residentes com ID estável, `voiceId` e memória resumida — RPG-29 / `#185` / `l-<lang>/scn/chars/*`), `items` reais do catálogo (`src/lib/rpg/items.ts`), `cefrTarget`, `theme`, `targetUnits` (vindas de `nextUnits(lingua, estados)` em `src/lib/rpg/curriculum.ts`), `dueLemmas` (3–6 palavras FSRS vencidas), `grammarTargets` (1–2 construções desbloqueadas do `graph`), `modalities` prioritárias, `factPack` / `sourceSnippet` com `factId` (quando factual ou pacote de profissão RPG-30, `#186`) e `seed`.
   - O gerador preenche apenas: título natural, premissa, falas iniciais (com campo `cena` para direção de voz `eleven_v4` quando aplicável, `PR #218`), conteúdo dos documentos/pistas (ex.: bilhete, ficha de triagem fictícia, nota de mercado datada), **5 degraus de ajuda escalonada** (`ASSISTED_FROM = 4`, RPG-17/18 + `src/lib/rpg/quest.ts`), opções estruturadas com **distratores plausíveis e `porque` por opção** (`docs/rpg-arquiteto-falas.md`), glossário PT (obrigatório até A2) e debrief.
   - **Dificuldade narrativa separada da dificuldade linguística (RPG-21):** o mesmo template + mesma premissa podem gerar variantes `A0/A1`, `A2`, `B1` e `B2/C1` variando apenas unidades "eu consigo…", sintaxe, velocidade de áudio, glosas e nível de pista — sem alterar a recompensa narrativa essencial. Como o `src/lib/rpg/curriculum.ts` já implementa, quando todas as unidades da faixa inicial de uma cena são dominadas em dois dias distintos, o jogo promove automaticamente a fala para a faixa seguinte.

### 3.2 Geração em lote com revisão antes de entrar no jogo

- **Ciclo semanal em lote (ex.: domingo à noite, Batch API ou tarefa agendada `claude.ai`):** gera 7–14 quests candidatas de uma vez (para 1–5 jogadores, agrupadas por `(idioma, região, faixa CEFR, tema)`).
- **Pipeline:** `Coleta de contexto/fontes` → `Geração em lote` → `Validação automática (5 gates, Seção 6)` → `Fila editorial (needsReview: true, D-35)` → `Aprovação humana` → `Publicação no catálogo/inbox`.
- **Benefício triplo:** 50% mais barato (Batch), zero latência na hora em que o jogador abre o jogo, e 100% blindado contra publicação acidental de erro factual, gramatical ou softlock.

### 3.3 Cache, semente determinística, validade e idempotência

- **Chave de cache (dedup e reuso entre jogadores):**
  `cacheKey = sha256(templateId, templateV, lang, region, cefrBand, theme, sourceHash, seedBucket)`
  - Para temas atemporais (`cotidiano`, `cultura`, `medicina` fictícia), `sourceHash` é constante e o mesmo pacote base serve a múltiplos jogadores no mesmo `(lang, cefrBand)` — apenas a camada de *reciclagem pessoal* (palavras FSRS individuais ou memória do NPC) entra no runtime ou em variante leve.
  - Para temas datados (`mercado_financeiro`, `tecnologia` atual), `sourceHash` inclui URL + `referenceDate` da fonte.
- **Semente determinística (`seed`):** padrão já adotado em `src/lib/game/quests.ts` (`seedOf` FNV-1a + `mulberry32`), ex.: `seed = seedOf(`${lang}|${region}|${theme}|${weekOrDay}|${slot}`)`. Garante reprodutibilidade em testes, depuração e consistência entre aparelhos.
- **Validade (`validFrom`, `validUntil`, `stalePolicy` — alinhado às "3 portas sem FOMO" da `#186`):**
  - Quests atemporais (cotidiano, cultura, caso clínico fictício): `validUntil: null` (ou renovação semestral de curadoria); entram no catálogo permanente.
  - Quests baseadas em notícia/indicador datado (ex.: taxa de juros do BCE ou inflação do Destatis de novembro/2026) ou evento sazonal (RPG-31 / `#184` / `#186`): `referenceDate` explícita na tela e `validUntil` de **14–30 dias** na vitrine de novidades; após vencer, **não quebra save nem some se o jogador já começou** (RPG-26) e continua acessível pelo **arquivo em modo datado/de lembrança** ("Contexto de 12/2026") ou reprise anual, garantindo zero FOMO.

### 3.4 Fallback offline completo (sessão inteira sem IA online — RPG-10 / RPG-17 / W22)

O jogo **nunca** pode travar ou exigir conexão/IA para completar uma sessão. Três camadas de fallback em cascata garantem isso tanto no Site (PWA W22) quanto no Artifact:

1. **Camada 1 — Pool pré-gerado em cache local:** ao abrir online (ou no bundle/SW cache `idiomas-lang-v1`), o aparelho mantém um buffer local de **7–14 quests aprovadas** (cada quest validada pesa ~6–15 KB em JSON → 14 quests ≈ ~150 KB, cabendo facilmente em `localStorage`, no `db` do Artifact e no cache do PWA).
2. **Camada 2 — Templates determinísticos locais (zero LLM):** se o buffer acabar offline, o motor local instancia uma quest a partir dos templates curados + `lang/<c>.json` (`tx`/`cx`) + dados locais da cidade (`worlds.ts`), usando `seedOf(lang + '|' + day)`.
3. **Camada 3 — Execução de turnos sem LLM ao vivo:** toda quest aprovada carrega um **roteiro estruturado de fallback** por passo: falas pré-escritas do NPC, opções de resposta (exibidas só sob demanda/offline, respeitando D-35), checagem determinística por `normalize.ts` (`mentions`/`quoteIn`/tolerância a digitação da D-51), leitura de documentos/bilhetes, palavras cruzadas/lacunas e áudio em cache (Tatoeba D-77, corpus W20 ou voz do sistema). Se o jogador digitar resposta aberta offline, o motor salva a produção localmente e oferece recast diferido assim que voltar online (ou validação imediata por palavra-chave/escolha estruturada para não travar a narrativa).

---

## 4. Fontes por tema, licenças, ficção × fato e lista de proibidos

### 4.1 Fontes abertas e licenças verificadas por tema (consultadas em 2026-12-04)

| Tema | Fonte verificada | URL oficial (HTTP 200) | Licença / Termos verificados | Como usar com segurança no diretor |
|---|---|---|---|---|
| **Mercado financeiro / Economia (datado)** | **Eurostat** (dados e releases UE: inflação HICP, PIB, desemprego) | [ec.europa.eu/eurostat/help/copyright-notice](https://ec.europa.eu/eurostat/help/copyright-notice) | **CC BY 4.0** (exceto material de terceiros e logotipos) | Excelente: permite reutilizar, adaptar e traduzir números/textos citando `"Fonte: Eurostat"` + data + link da licença. |
| **Mercado financeiro / Economia (datado)** | **Destatis** (Statistisches Bundesamt — índices de preços, comércio, demografia DE) | [destatis.de/DE/Service/Impressum/_inhalt.html](https://www.destatis.de/DE/Service/Impressum/_inhalt.html) e [govdata.de/dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0) | **Datenlizenz Deutschland – Namensnennung – Version 2.0 (`dl-de/by-2-0`)** | Permite cópia, adaptação e redistribuição com atribuição (`© Statistisches Bundesamt (Destatis)` + data). |
| **Mercado financeiro / Economia (datado)** | **Banco Central Europeu (BCE / ECB)** (comunicados, taxas, Data Portal) | [ecb.europa.eu/.../disclaimer](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) e [data.ecb.europa.eu](https://data.ecb.europa.eu/) | Reutilização pública permitida com crédito à fonte e aviso de isenção (salvo restrições específicas como contratos com `€STR`) | Ideal para quests B1–C1 de discussão de juros/inflação com `referenceDate` e link oficial; nunca dar recomendação de investimento. |
| **Mercado financeiro / Economia (datado)** | **Deutsche Bundesbank** (séries estatísticas e comunicados) | [bundesbank.de/en/homepage/imprint](https://www.bundesbank.de/en/homepage/imprint) | Direitos reservados com regras próprias de reprodução (conferir cada série/publicação) | Citar fatos/números públicos e linkar; evitar copiar textos integrais sem verificar aviso da série. |
| **Notícias gerais / Economia (link + resumo)** | **Tagesschau** (`/api2u` e acervo CC) | [tagesschau.de (acervo CC)](https://www.tagesschau.de/multimedia/video/creative-commons-index-100.html) e spec [github.com/bundesAPI/tagesschau-api](https://github.com/bundesAPI/tagesschau-api) | `/api2u`: **uso privado não comercial, sem republicação**, limite ≤ 60 req/h. Apenas itens marcados no acervo CC têm licença aberta. | **Não** copiar corpo de reportagem para pool multiusuário. Usar somente itens CC explícitos OU o padrão já adotado em W12 (`library`: título + link + resumo próprio + `referenceDate`). |
| **Notícias / Cultura / Aprendizado** | **Deutsche Welle (DW)** | [corporate.dw.com/en/legal-notice/a-15718492](https://corporate.dw.com/en/legal-notice/a-15718492) | **Todos os direitos reservados (© DW)**; RSS apenas para leitura pessoal | **Proibido copiar texto integral** para o app/quests. Só usar como referência externa linkada (igual à biblioteca W12). |
| **Notícias abertas (datado)** | **Wikinews (DE/EN)** | [de.wikinews.org/wiki/Wikinews:Lizenzbestimmungen](https://de.wikinews.org/wiki/Wikinews:Lizenzbestimmungen) e [creativecommons.org/licenses/by/2.5/](https://creativecommons.org/licenses/by/2.5/) | **CC BY 2.5** | Permite adaptação e uso derivativo com atribuição a `de.wikinews.org` e autores; volume menor em DE, útil como complemento. |
| **Medicina de emergência / Residência (APENAS ficção linguística)** | **Wiktionary / Kaikki + OMW** (já em W10/W18) + **Wikipedia DE** | [de.wikipedia.org/wiki/Wikipedia:Lizenzbestimmungen](https://de.wikipedia.org/wiki/Wikipedia:Lizenzbestimmungen) | **CC BY-SA 4.0** (Wikipedia/Wiktionary) | Base para **vocabulário e definições leigas** em alemão. Casos clínicos são **100% ficcionais** (inventados para prática de comunicação). |
| **Medicina (consulta terminológica)** | **BfArM ICD-10-GM** (nomenclatura oficial alemã) e **gesundheitsinformation.de** (IQWiG) | [bfarm.de/.../ICD-10-GM](https://www.bfarm.de/EN/Code-systems/Classifications/ICD/ICD-10-GM/_node.html) e [gesundheitsinformation.de/ueber-uns/impressum/](https://www.gesundheitsinformation.de/ueber-uns/impressum/) | ICD-10-GM: obra oficial (§5 UrhG) com termos de download e proibição de alterar códigos/textos oficiais. IQWiG: direitos reservados, mas **citações e links expressamente incentivados** (*Linking Policy*). | Usar apenas para conferir grafia/nomenclatura alemã natural e oferecer link opcional de leitura externa; **nunca** copiar artigos inteiros nem ensinar conduta médica. (Ideias de treino clínico vão para `docs/residencia-ideias.md`, D-09.) |
| **Tecnologia** | **Netzpolitik.org** (privacidade, IA, políticas digitais na Alemanha) + **Wikipedia DE/EN** | [netzpolitik.org/impressum/](https://netzpolitik.org/impressum/) e [creativecommons.org/licenses/by-nc-sa/4.0/](https://creativecommons.org/licenses/by-nc-sa/4.0/) | **CC BY-NC-SA 4.0** (textos próprios da redação; mídia externa à parte) | Excelente fonte autêntica em alemão sobre tecnologia e proteção de dados (atenção à cláusula **NC**: válida para uso pessoal/não comercial, igual aos treebanks NC da D-38; trocar se o app virar produto comercial). |
| **Cultura local, história e profissões (Freiburg e 25 idiomas)** | **FR.ITZ / Open Data Freiburg**, **Wikidata**, **Wikipedia DE**, fontes verificadas em `#180` e `#184` | [fritz.freiburg.de](https://fritz.freiburg.de/), [govdata.de/dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0), [wikidata.org/wiki/Wikidata:Licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) | Freiburg Open Data: `dl-de/by-2-0`; Wikidata: **CC0**; Wikipedia: **CC BY-SA 4.0**. **Alerta (`#180`):** as duas cronologias de `schule-bw.de` citadas em `docs/rpg-visao-backlog.md` foram **encerradas em 30/09/2026** — usar apenas as fontes ativas auditadas em `#180` (`freiburg.de`, Landesarchiv BW, `freiburgermuenster.info`, `uni-freiburg.de`, DHM/HdG LeMO) e `#184` (`visit.freiburg.de`, Fraunhofer ISE). | Base para fatos locais verificáveis (horários de mercado, calendário cultural RPG-31, pacotes de profissão RPG-30 e episódios históricos RPG-27). |
| **Cotidiano e mídia curta (RPG-24)** | **Corpus Engine do próprio repo (W20 / D-77 / D-78)** + **Wikimedia Commons** (`#178`) | `src/lib/corpus/sources.json`, `src/data/lang/packs/*.json` | Tatoeba (**CC BY 2.0 FR / CC0**), FLEURS (**CC BY 4.0**), Lingua Libre (**CC BY-SA 4.0**), Wikimedia Commons (`CC0`/`CC BY 4.0`/`CC BY-SA 4.0` + legendas `TimedText`). | Reaproveitamento direto offline-ready com atribuição já implementada. Conforme `#178`, vídeo do YouTube entra **somente** como embed oficial via IFrame API (`start`/`end`) no site online e **sempre com fallback** (áudio/texto local); vedado recorte em `CC BY-ND` e licença vazia. |

### 4.2 Marcação obrigatória de Ficção × Fato e Data de Referência

Toda quest gerada carrega no nível raiz do contrato (e exibe em selo discreto na UI):

- `factuality`: enum fechado com 3 valores:
  - `"fiction"` — narrativa, personagens e situação totalmente inventados (ex.: caso clínico fictício, compras no Münstermarkt, mistério de bairro).
  - `"factual_dated"` — baseada em fato/dado/notícia verificável de uma data específica (ex.: decisão de juros do BCE de novembro/2026 ou estatística do Destatis). Exige `referenceDate` (ISO `YYYY-MM-DD`) e `sources[]` com ≥ 1 item contendo `url` (`https://`), `publisher`, `license` e `accessedAt`.
  - `"mixed_historical"` ou `"mixed_cultural"` — ambientação factual verificada (ex.: marco de Freiburg ou episódio histórico RPG-27) com personagens/diálogos fictícios; exige `factualNotes[]` separados de `fictionalElements[]` para nunca confundir o jogador.
- `disclaimer`: obrigatório quando `theme === 'medicina'` ("Caso fictício para treino de idioma; não substitui conduta clínica") ou `theme === 'mercado_financeiro'` ("Conteúdo educativo de idioma baseado em dados públicos da data indicada; não é recomendação financeira").
- **Ancoragem factual por ID (`#186`, RPG-30):** em quests `factual_dated`, `mixed_historical` ou pacotes de profissão, o diretor injeta um `factPack[]` com `factId`, texto curto, fonte e data, e o modelo declara os `usedFactIds[]` na saída. Instruir "responda só com isto" reduz, mas não zera invenções ([Dziri et al., 2022](https://arxiv.org/abs/2204.07931), citado em `#186`); por isso o Gate 4 confere programaticamente se números, datas e nomes próprios do texto gerado têm lastro no `factPack`.

### 4.3 Lista explícita de proibidos (reprovação imediata)

1. **Dados reais de paciente (PHI/PII):** nomes reais, prontuários, exames reais, relatos clínicos copiáveis de casos identificáveis ou fotos médicas reais (D-09, `docs/rpg-visao-backlog.md`).
2. **Conselho clínico ou posologia apresentada como conduta real:** prescrever dose, indicar medicação específica ao jogador ou criar módulo de preparação médica aqui (qualquer ideia clínica/ENARE vai para `docs/residencia-ideias.md`, D-09). Em emergências ficcionais, o atendimento imediato nunca pode depender de o jogador acertar um enigma linguístico (RPG-22/RPG-26).
3. **Conselho financeiro ou recomendação de investimento:** "compre ação X", previsões de preço, sinais de compra/venda ou promessas de retorno. A quest discute *vocabulário, leitura de indicadores datados e interpretação de cenários*, nunca aconselhamento.
4. **Cópia integral de conteúdo sob copyright restritivo:** artigos da DW, Tagesschau não-CC, Heise, Amboss, Pschyrembel ou jornais pagos; recorte/recompressão de mídia `CC BY-ND` ou com licença vazia (`#178`). No máximo link oficial + resumo curto autoral + data, como já faz `library` no W12.
5. **Mistura silenciosa de épocas ou caricatura cultural:** não misturar eventos históricos (1120/1845) com a Freiburg contemporânea sem selo de capítulo histórico (RPG-27); não confundir Freiburg com Munique/Baviera no festival nem atribuir fábricas de Stuttgart a Freiburg (RPG-30).
6. **Padrões proibidos de gamificação e proteção a crianças/animais (D-35, RPG-23, RPG-26, adendo `W21-mundo-3d.md`):** texto culpabilizante por falta, urgência falsa, ameaça a pet/NPC por ausência, moedas concedidas livremente pelo LLM, e qualquer quest com **comércio direto com crianças, romance envolvendo crianças ou criança acompanhando o jogador sozinha** sem adulto responsável por perto.

---

## 5. Como alvos pedagógicos entram na quest e checagem lexical (`lang/<c>.json` e `lang/<c>.lex.json`)

### 5.1 Da evidência do aluno ao prompt/parâmetro da quest

O diretor criativo lê cinco sinais que **já existem** no repositório (sem criar modelo novo de student modeling):

1. **Unidades comunicativas "eu consigo…" (`src/lib/rpg/curriculum.ts` e `docs/rpg-arquiteto-falas.md`, `origin/main` PRs #209/#212):**
   - `nextUnits(lingua, unitStates(events))` devolve exatamente as unidades da língua-alvo prontas para entrar (pré-requisitos já ao menos `praticada`). Conforme `docs/rpg-arquiteto-falas.md`, **essa é a entrada primária do diretor criativo** para encadear quests em espiral.
   - **Regras obrigatórias de autoria para qualquer fala gerada pelo diretor (RPG-10/21/24):** (a) serve a uma ação real da quest; (b) ensina **1–2 unidades** da língua da fala, contendo ao menos um chunk literal (`hasChunk`); (c) **distratores plausíveis** (número parecido, registro errado, inversão de papéis, palavra parecida, resposta certa para outra situação — proibidas opções absurdas como *"Ich heiße Karte"*); (d) **um `porque` explicativo por opção** (citando o trecho que confirma ou desmente); (e) campo `cena` descrevendo a intenção emocional para a direção de voz `eleven_v4`; (f) **tocar na palavra (`TapText`)** na língua do app conta como evidência assistida (PR #212), e unidade só vira `dominada` após acertos independentes em **2 dias distintos** (recuperação espaçada).
2. **Alvo `i+1` (~98% de cobertura lexical):**
   - Usa `profile(lexData, text, lang)` de `src/lib/words.ts` (estados 0–5 de `src/lib/lexicon/index.ts`).
   - Meta para falas do NPC e documentos obrigatórios da quest: **95%–99% de cobertura** (ideal ~98%, ou seja, 1–2 palavras novas a cada 50–100 palavras corridas, conforme `verdict()` em `words.ts`; ressalva da `#186`: 98% vem da literatura de leitura e, em falas curtas de NPC de 1–3 frases, funciona como aproximação combinada com bandas de frequência + chunks transparentes/cognatos).
   - **Cold start (`mapSize < 300`, ex.: novo idioma A0/A1):** quando o mapa pessoal ainda é pequeno (como `words.ts` linha 86 já detecta), o diretor substitui a cobertura pessoal por **faixa de frequência do `lang/<c>.json`** (`rankOf`/`zipfOf`): para A1, manter ≥ 90% das palavras dentro do top 1.000–1.500 (ou cognatos PT/EN); para A2, top 2.500–3.000; para B1, top 5.000–6.000, além da estimativa estrutural de `estimateText()` + `fitFor()` (`src/lib/cefr/estimate.ts`).
3. **Itens FSRS vencidos e sanguessugas (`agent/summary`):**
   - Seleciona **3 a 6 lemas** de `dueList` (mais atrasados), `leeches` (`lapses >= 2`) e `hard` (`D >= 7`) que façam sentido semântico no tema escolhido (ou ao menos 2–3 de domínio geral + 2–3 do tema).
   - **Regra anti-pedágio (RPG-09 / `docs/rpg-visao-backlog.md`):** os lemas entram como *insumo natural* da cena (no rótulo de um produto, na fala do NPC, no quadro de avisos ou como vocabulário útil na resposta) — nunca como uma lista artificial de 10 flashcards colados na porta.
   - **Regra anti-duplo crédito (D-03 / D-91 / RPG-09 / `#172` / `#179`):** apenas ver/ouvir o lema na quest gera evento `encounter` (I-88, `src/lib/events.ts`), e resolver desafio no núcleo RPG grava `roleplay_turn` com `src: 'rpg'`, `meta.unidades` e `meta.tipo` (`independente | assistida`) rendendo **zero XP** (D-91) — nunca conta como revisão FSRS limpa nem concede XP duplicado com W08. Atenção (achado de `#172`/`#179`): `roleplay_turn` e `drill` ainda não alimentam o BKT de `src/lib/mastery/evidence.ts`, e `src/lib/scenario/evidence.ts` (W06) ainda não grava `hints`; a arquitetura precisa alinhar esse adaptador em C0/C1.
4. **Lacunas por modalidade e gramática:**
   - **Modalidade defasada:** reaproveita a fórmula de `src/lib/director.ts` linhas 120–125 (`week`: se alguma modalidade estiver abaixo de 50% da fatia-alvo do objetivo nos últimos 7 dias, a quest prioriza um passo dessa modalidade — ex.: ouvir anúncio/fala com texto oculto, ler bilhete/etiqueta, falar pedido por voz ou escrever resumo/passagem).
   - **Construção gramatical-alvo:** combina `pickTargets()` (`src/lib/scenario/director.ts`) com `graph` (`src/lib/mastery/prereq.ts` / `agent/summary.graph`) e `detect()` (`src/lib/mastery/misconceptions.ts`): prioriza **1–2 alvos** cujos pré-requisitos estejam desbloqueados (`unlocked: true`) e com `label: 'nao_sabe'` ou misconception ativa (`n14 >= 2`), evitando bombardear construções cuja base ainda está frágil.
5. **Recast discreto e revisão pós-quest:**
   - Durante o diálogo, mantém o modo já existente em `MissionRun.feedback` (`'recast' | 'prompt'`): correção implícita curta sem quebrar a imersão (Lyster & Ranta, já citado em `types.ts` linha 120; e como sintetizado em `#186`, recast mantém o fluxo enquanto pistas e debrief fora do papel garantem retenção explícita), e erro nunca trava a cena (D-34).
   - Ao concluir a quest, o debriefing mostra no máximo **2–4 recasts** consolidados e propõe **até 3 cards atômicos** via `cards.add` com `needsReview: true` (D-35, I-96, sem duplicar lemas já presentes no baralho, `addCards`).

> **Por que a checagem programática pós-geração é obrigatória (`#186`):** estudos empíricos mostram que apenas instruir o nível CEFR no prompt **não garante** aderência ao nível pedido ([Imperial & Tayyar Madabushi, 2023](https://aclanthology.org/2023.gem-1.18/); [Malik et al., 2024](https://arxiv.org/abs/2406.03030)). Toda saída do diretor precisa ser verificada em código no Gate 2 antes de entrar na fila editorial.

### 5.2 Pipeline de checagem do texto gerado contra `lang/<c>.json` e `lang/<c>.lex.json`

Toda quest gerada passa por um verificador léxico determinístico sobre todos os textos no idioma-alvo (abertura, falas do NPC, documentos/pistas, opções de fallback):

1. **Tokenização multilíngue:** `tokenize(text, lang)` (`src/lib/text.ts`, via `Intl.Segmenter` — cobre os 25 idiomas, inclusive `ja`, `zh`, `th`, `ko`, `ar`).
2. **Checagem de escrita:** `scriptOk()` (`src/lib/agentInbox.ts`) garante ≥ 85% das letras na escrita do idioma-alvo (tolerando nomes próprios/siglas como `EKG` ou `Euro`).
3. **Mapeamento forma → lema e frequência (`lang/<c>.json`, W10):**
   - `rankOf(packIx, w)`, `zipfOf(packIx, w)` e `lemmaOf(packIx, w)` de `src/data/lang/pack.ts`.
   - Em `de.json` (auditado no repo em 2026-12-04): **20.000 formas**, **13.825 lemas**, `tx = 2.000`, `lv = false` (sem KELLY CEFR por lema em alemão ainda).
4. **Enriquecimento e checagem semântica/registro (`lang/<c>.lex.json`, W18/D-72):**
   - `lexInfo(lexIx, lemma, form)` de `src/data/lang/lex.ts` consulta sentidos (`sn`), colocações (`co`), registro (`rg`: `c/g/v/f/a`) e nível CEFR-J (`lv`, hoje só `en`).
   - Em `de.lex.json` (auditado em `docs/data/lex.md` e no JSON real): **3.840 lemas com sentidos** (5.068 glosas PT), **784 lemas com colocações**, **`rg = 0`** (Kaikki ainda não rodou no Mac, W18) e **`lv = 0`**.
5. **Cruzamento com o léxico pessoal (`LexData`):** `profile(lexData, text, lang)` retorna cobertura exata (`cov`), contagem por estado 0–5 e lista `newTypes` ordenada por frequência no texto.
6. **Checagem estrutural de CEFR (`src/lib/cefr/estimate.ts`):** `estimateText(text, lang, { rare })` + `fitFor()` verificam comprimento de frase (`msl`), subordinação (`commas`), palavras longas (`longR`) e diversidade (`mattr`). Lembrando que para alemão (`CLAUDE_HEAVY`), o modelo local erra mais em textos web (D-41), então a faixa aceita deve ser de ±1 nível estrutural + cobertura lexical.

### 5.3 Achados empíricos críticos ao testar `src/data/lang/packs/de.json` e `lex/de.json`

Ao consultar palavras reais dos nossos dois exemplos diretamente contra os arquivos do repositório em 2026-12-04, surgiram **três armadilhas reais** que o validador da W24 precisa tratar para não gerar falsos negativos:

| Achado empírico no repo (`de.json` / `de.lex.json`) | Exemplos verificados | Risco se ignorado | Mitigação recomendada no validador |
|---|---|---|---|
| **1. Compostos produtivos alemães (*Komposita*) e nomes locais ficam fora do top-20k** | `Atemnot`, `Wechselgeld`, `Wochenmarkt`, `Münsterplatz` retornam `rank = null`, `lemma = null` em `de.json` (embora `Notaufnahme` = rank 16.159, `Allergie` = 18.696, `Brötchen` = 6.876, `Tüte` = 9.435 existam). | Validador ingênuo reprova vocabulário legítimo de A2/B1 ou conta nomes próprios da cidade (`Münsterplatz`, `Freiburg`, `Bächle`) como "palavras desconhecidas raras". | (a) Whitelist de entidades/topônimos da região (`regionEntities` tratados como estado 5 / ignorados na cobertura); (b) decomposição simples de compostos alemães (`Wochen+markt`, `Wechsel+geld`, `Atem+not`, `Brust+schmerzen`) contra o `packIx`: se ambos os radicais estão no top-6k ou no léxico do aluno, rebaixar a penalidade de "raro". |
| **2. Lematização sem desambiguação de classe gramatical (POS) em `pack.ts`** | `zahlen` (rank 618, Zipf 5,2) mapeia em `de.json` para o substantivo `Zahl` (plural "números") em vez do verbo `zahlen` ("pagar"). | Checar colocação ou glosa apenas pelo `fl` do pacote puxa glosa errada ("número") em frase de pagamento ("Ich möchte zahlen"). | Em alemão, usar maiúscula/minúscula do token original (`Zahlen` = substantivo vs. `zahlen` no meio da frase = verbo) antes de aceitar `fl`, e priorizar a glosa contextual da quest quando validada. |
| **3. Cobertura parcial do `lang/<c>.lex.json` (400 KB cap, D-72)** | `Notaufnahme` e `Allergie` existem no `de.json`, mas têm `senses = false` no `de.lex.json`; `rg` (registro) está em `0` em todos os 25 idiomas até rodar Kaikki no Mac. | Exigir que 100% das palavras novas existam no `lex.json` bloquearia termos temáticos essenciais; filtrar registro por `rg` hoje não pega nada. | Usar `lex.json` como **enriquecimento e conferência positiva** (quando existe sentido/colocação/registro, verificar coerência e reaproveitar glosa PT); para termos fora do `lex.json`, exigir entrada explícita no `glossary[]` da quest (obrigatória para A0–A2) e lista local de termos vulgares/proibidos até `rg` ser populado. |

---

## 6. Validação automática e fila de revisão editorial

### 6.1 Pipeline de 5 gates automáticos (determinísticos, antes de chegar ao humano)

1. **Gate 1 — Schema, integridade referencial, anti-softlock exaustivo e contrato de falas (apoia-se em `src/lib/rpg/validate.ts`, `src/lib/rpg/pilotLines.test.ts` e `src/lib/agentInbox.ts`):**
   - JSON válido contra versão do contrato (`schemaVersion`), limites de tamanho (≤ 120 KB/quest para caber com folga no limite de 256 KiB do Artifact e `MAX_DOC = 260 KB` do `server/sync.mjs`), zero HTML/markup (`hasMarkup`) e identificadores seguros para caminho de sincronização (`id`/`questId` e `doc_id` compatíveis com `pathOk()` em `server/syncMerge.mjs`: apenas `[A-Za-z0-9_.~-]`, iniciando em `[A-Za-z0-9]`, sem `:` e respeitando o teto de 300 caracteres do caminho completo).
   - Todos os NPCs, locais e itens referenciados existem no catálogo da região (ou são marcados explicitamente como figurante efêmero da quest, nunca alterando entidade global).
   - **Validação exaustiva do grafo (`src/lib/rpg/validate.ts` + `#175`):** em vez de depender só de `validateMission()` do W06 (que aceitou final inalcançável em contraexemplo da `#175`), explorar todos os estados alcançáveis: nenhum estado sem saída até um final, **pelo menos 1 rota de sucesso alcançável sem IA ao vivo** e **pelo menos 1 rota assistida alcançável** mesmo com NPC ausente, saldo zero ou perda de item não protegido; retorno garantido à região `casa`; não duplicação de item/recompensa por chave `op`.
   - **Regras estruturais das falas (`src/lib/rpg/pilotLines.test.ts`):** ≥ 3 opções distintas por desafio estruturado, `porque` explicativo (> 10 chars) para **cada** opção, `opcoesGlosa` em desafios de fala, `hasChunk()` confirmando presença literal das unidades `ensina` na língua certa e `bandIx()` respeitando o teto da faixa.
   - Verificação de fronteira D-02 / D-91: o payload da quest **não** pode declarar valores fora dos limites do template (ex.: recompensa de `euro` acima do teto do template, criação de item crítico destrutível, compra de XP ou concessão de CEFR/stat).
2. **Gate 2 — Cobertura lexical, escrita e calibração CEFR:**
   - `scriptOk()` ≥ 85% na escrita do idioma-alvo.
   - `profile()` (com whitelist regional + regra de compostos DE): cobertura ≥ 95% (ideal 97%–99%) para B1+, ou aderência à banda de frequência no cold start; no máximo 2–4 termos-alvo novos sem apoio por etapa.
   - `isBeginner(cefrTarget)` (`A0`/`A1`/`A2`): **100% das falas principais e itens de glossário têm tradução/glosa em português (`pt`)**.
   - `estimateText()` + `fitFor()`: estimativa estrutural dentro de `[target - 1,0 ; target + 1,0]` (ou aviso para revisão editorial se exceder).
   - Presença efetiva de pelo menos 2 lemas FSRS-alvo solicitados (quando o jogador tem fila vencida).
3. **Gate 3 — Checagem gramatical e ortográfica (LanguageTool, D-53):**
   - Nos **14 idiomas suportados pelo LanguageTool** (`LT_LANG` em `src/lib/agents/languagetool.ts`: `de, en, fr, es, it, nl, pl, ru, sv, da, el, ar, ja, zh`), rodar checagem automática nos textos da quest no idioma-alvo.
   - **Infraestrutura recomendada:** container Docker local (`erikvl87/languagetool`) no servidor/Mac (custo $0 API, sem limite de requisições e sem enviar dados fora). Se usada a API pública do LanguageTool, respeitar estritamente os limites verificados em [dev.languagetool.org/public-http-api](https://dev.languagetool.org/public-http-api) (consultado em 2026-12-04): **20 req/min por IP, 75 KB/min, 20 KB/req**.
   - Ignorar categorias puramente estilísticas (já filtradas por `SKIP` em `languagetool.ts`) e topônimos/nomes de NPCs da whitelist; erros reais de gramática, concordância, caso ou ortografia reprovam ou disparam 1 tentativa automática de correção.
   - Nos **11 idiomas fora do LanguageTool** (`ko, no, fi, sr, hu, cs, tr, he, id, vi, th`): Gate 3 aplica validação de escrita + normalização + segunda passada opcional de revisão por modelo distinto (ou marca `grammarCheck: 'manual_required'` na fila editorial).
4. **Gate 4 — Segurança, licenças, ancoragem factual, ficção × fato e tom editorial:**
   - Se `factuality !== 'fiction'`, exige `referenceDate` válida (`YYYY-MM-DD`, não futura), `sources[]` com URL `https://` válida e licença na lista permitida (`CC0`, `CC BY`, `CC BY-SA`, `dl-de/by-2-0`, `ECB-public`, `link-only-summary`) e **filtro de lastro (`#186`)**: todo número, data ou nome próprio factual citado precisa existir nos `usedFactIds[]` do `factPack` de entrada.
   - Rejeita domínios de cópia proibida quando há texto longo verbatim; rejeita padrões de PII/PHI (ex.: CPF, telefone, e-mail real, número de prontuário), padrões de posologia/prescrição (`mg/kg`, `nehmen Sie X Tabletten`, "tome X mg") em quests médicas e padrões de recomendação de investimento ("kaufen Sie die Aktie", "garantierte Rendite") em quests financeiras.
   - Exige `disclaimer` nos temas `medicina` e `mercado_financeiro`.
   - Rejeita linguagem punitiva (D-35 / RPG-26: "você perdeu sua sequência", "seu cão vai ficar doente se você não voltar") e violações do contrato de crianças (`W21-mundo-3d.md`: comércio com criança, romance ou criança sozinha sem responsável).
5. **Gate 5 — Deduplicação e variedade em dois eixos (RPG-25 / `#178`):**
   - Bloqueia repetição exata de `cacheKey` ou reuso do mesmo eixo `(motivação, estrutura mecânica)` / `(templateId, theme)` dentro de uma janela configurável (*cooldown* de 3–5 dias para o mesmo jogador), garantindo rotação entre exploração, vínculos, cotidiano, cultura e temas pessoais.

### 6.2 Fila de revisão editorial e critérios de reprovação

Reaproveitando exatamente o fluxo já existente em W12 (`needsReview: true` em `l-<lang>/scn/drafts/<id>` + `approveDraft`/`deleteDraft` em `src/lib/scenario/store.ts`), estendido para um catálogo compartilhado no servidor quando houver 5 jogadores:

```
[draft] ──▶ Gates 1–5 ──(falha dura)──▶ [auto_failed] (até 1 retry automático; senão descarta + log)
                │
           (passou / aviso)
                ▼
         [needs_review] ──▶ Revisão editorial rápida (Caio ou revisor nativo RPG-13)
                │
       ┌────────┴────────┐
   (aprovar)         (reprovar / editar)
       ▼                 ▼
  [approved] ──▶ [published] ──(TTL vencido)──▶ [expired] (arquivo jogável se em curso)
```

- **Critérios de reprovação automática (Hard Reject — nunca chega ao jogador):**
  1. Falha de schema, HTML injetado, tamanho > teto ou referência a NPC/local/item inexistente.
  2. Grafo com softlock (final inalcançável, sem rota assistida ou sem fallback offline).
  3. Tentativa de mutação de estado/moeda/CEFR fora do contrato do template (violação de D-02).
  4. Cobertura lexical < 90% (ou < 95% no nível A0–A2) após decomposição de compostos e whitelist, ou ausência de glosa `pt` em A0–A2.
  5. ≥ 1 erro gramatical/ortográfico crítico do LanguageTool (caso, gênero, conjugação, ordem verbal) que não foi corrigido no retry.
  6. Ausência de `factuality`/`disclaimer` obrigatório, `sources[]` sem URL/licença válida em item factual, presença de PII/PHI, conselho clínico/posologia ou recomendação financeira.
  7. Duplicata de `cacheKey` já existente.
- **Critérios de reprovação editorial (Soft Reject — reescrever ou descartar na triagem humana; compatível com a rubrica de 7 critérios nota 0–2 em ~10 min da `#186`):**
  1. **"Cara de IA" / artificialidade (RPG-13):** diálogos prolixos, excessivamente entusiasmados, listas mecânicas, metáforas grandiosas ou alemão traduzido literalmente do inglês/português (reprova sozinho na rubrica `#186`).
  2. **Registro inadequado ou quebra de persona:** NPC usando `du` com desconhecido na `Notaufnahme` ou `Sie` rígido onde o contexto cultural pede informalidade, ou esquecendo traço/voz já estabelecidos (RPG-29/30).
  3. **Pedágio disfarçado ou distrator absurdo:** passo linguístico que não altera nada na história (quiz solto sem efeito no mundo, violando RPG-22/RPG-24) ou alternativa absurda tipo *"Ich heiße Karte"* (`docs/rpg-arquiteto-falas.md`).
  4. **Pista insolúvel:** enigma cuja resposta não pode ser inferida pelas informações dadas (violando RPG-17).
  5. **Fonte desatualizada ou fato sem lastro:** notícia de mercado com dado ambíguo, afirmação inventada não apanhada pelo filtro numérico (reprova sozinho na rubrica `#186`) ou contexto insuficiente para a discussão.

---

## 7. Notificações opt-in e meta diária por atributo sem punição

### 7.1 Opções técnicas (cobrindo Site PWA e Artifact)

A base técnica do site **já foi construída e validada no W22** (`origin/main`, D-88, `src/lib/lembrete.ts` e `docs/specs/W22-pwa.md` §9). O diretor criativo deve **estender esse mecanismo em vez de duplicá-lo**, respeitando as diferenças reais entre Site e Artifact:

| Canal / Mecanismo | Funciona no Site (`idiomas.mnrs.com.br`)? | Funciona no Artifact (`claude.ai`)? | Acorda com app fechado? | Custo e credenciais | Limitações reais verificadas (2026-12-04) |
|---|---|---|---|---|---|
| **1. W22 Camada 1 — `periodicsync` + timer local** *(já no `main`)* | Sim (Android/Desktop Chromium; aba aberta em outros) | **Não** (Artifact bloqueia SW, D-01/D-88) | Só Chromium instalado (`minInterval ≥ 1h`, horário aproximado) | $0, sem credencial | Não funciona no iPhone com app fechado (Safari não implementa `periodicsync`). Agendamento local futuro confiável não existe na web: a API **Notification Triggers** foi encerrada ([Chrome Docs](https://developer.chrome.com/docs/web-platform/notification-triggers), verificado em 2026-12-04; `#181`). |
| **2. W22 Camada 2 — Web Push + VAPID (I-179)** | **Sim** (Desktop, Android e **iPhone iOS 16.4+ instalado na Tela Inicial**) | **Não** (iframe sandbox sem SW) | **Sim** | $0 (chaves VAPID próprias no `.env` + migration `004_push.sql`) | No iOS, exige app instalado via "Adicionar à Tela Inicial", manifest `standalone`/`fullscreen` e permissão por toque explícito ([WebKit Web Push iOS 16.4](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), 2026-12-04). Exige sync ligado para o servidor saber se há novidade/pendência. |
| **3. Arquivo `.ics` de calendário** *(já usado em D-52 e W22)* | **Sim** | **Sim** (`downloads: true` já na D-37) | **Sim** (via app Calendário do aparelho) | $0, sem credencial | Estático: não sabe se já houve estudo hoje nem traz o título da quest do dia (o painel deve avisar isso honestamente). |
| **4. Digest por e-mail opt-in (servidor Magalu)** | **Sim** (link direto para o site) | **Sim** (link direto para o Artifact ou site) | **Sim** | $0 até **3.000 e-mails/mês e 100/dia** no [Resend Free](https://resend.com/pricing) (verificado 2026-12-04); exige domínio verificado + `RESEND_API_KEY` (ou SMTP próprio) | Exige opt-in explícito de endereço de e-mail + link de descadastro em 1 clique. Único canal push-like que alcança **tanto usuários de Artifact quanto de iPhone sem PWA instalado**. |
| **5. Mensageiro opt-in (Telegram Bot / ntfy)** | **Sim** | **Sim** | **Sim** | $0 ([Telegram Bot API](https://core.telegram.org/bots/api) ou [ntfy](https://docs.ntfy.sh/) self-hosted); exige token de bot + opt-in manual do `chat_id` | Só útil se o dono/amigos já usarem o mensageiro; adicionar apenas como P2 opcional, nunca padrão. |
| **6. Cartão passivo in-app ("Novidade disponível")** | **Sim** | **Sim** | Não (aparece ao abrir) | $0, sem credencial | Zero interrupção; padrão inicial enquanto o usuário não ligar nenhum aviso externo. |

### 7.2 Política anti-spam, limites de frequência e como desligar (RPG-10 / RPG-26 / RPG-28, alinhado a `#181` e `#182`)

- **Canal principal e orçamento único:** o **quadro de avisos interno do app** é o canal padrão (`#181`/`#182`). Quando o usuário liga avisos externos, o diretor compartilha o **mesmo orçamento único** e a mesma chave de preferências da W22 (`src/lib/lembrete.ts`) — nunca criar duas chaves nem dois tetos independentes no mesmo aparelho.
- **Opt-in estrito:** nasce **desligado** (`enabled: false`), ativado apenas por toque explícito do usuário em configurações de notificações ou ao marcar interesse num evento (nunca no primeiro acesso).
- **Frequência configurável com teto duro e recuo automático:** `off` | `daily_digest` (máx. **1 aviso/dia**) | `3x_week` | `weekly_digest`. **Nunca** mais de 1 notificação em 24 h (consolidando revisões vencidas + nova quest opcional + aviso de evento do mundo em um único resumo), com **recuo automático** (reduz frequência se vários avisos seguidos forem ignorados sem abrir, `#182`).
- **Horário silencioso (`quietHours`):** padrão sugerido `22:00–08:00` no fuso local do jogador + supressão automática em **dia de plantão (`shield`)** se o jogador marcar "sem avisos em plantão".
- **Condição de silêncio inteligente:** se o jogador já completou uma sessão/quest hoje, **não envia** o lembrete do dia.
- **Como desligar:** botão único "Pausar / Desligar avisos" no topo do painel (1 toque), modo férias/pausa ("Pausar até [data]"), e link de cancelamento imediato em qualquer e-mail digest.
- **Regra de texto (D-35 / RPG-26 / RPG-28 / `#182`):** tom informativo e neutro do sistema ("Nova aventura opcional em Freiburg: Münstermarkt · 6 revisões prontas"), **nunca redigido na voz de um NPC/personagem** para evitar manipulação afetiva ([EDPB Guidelines 03/2022](https://www.edpb.europa.eu/documents/guideline/guidelines-032022-on-deceptive-design-patterns-in-social-media-platform_en), verificado em 2026-12-04); **proibido** usar urgência falsa, contagem regressiva de perda, culpa afetiva ou ameaça a NPC/animal.

### 7.3 Meta diária por atributo sem punição por falta

Mapeamento direto sobre os atributos já existentes em `src/lib/game/levels.ts` (nomes provisórios sujeitos à curadoria do RPG-13/RPG-20):

| Atributo atual (`levels.ts`) | Proposta de meta diária leve (opcional, editável) | Modo plantão (`shield`) | O que acontece se o jogador faltar 1, 3 ou 14 dias |
|---|---|---|---|
| **Memória / Vocabulário (`MEM`)** | 10 revisões FSRS no prazo (ou zerar vencidos se < 10) | 3 revisões | **Nada se perde.** Sem reset punitivo, sem perda de nível/stat, sem multa de moeda. |
| **Ouvido (`OUV`)** | 1 escuta com compreensão ou 1 cena com áudio | Opcional | Ao voltar, o diretor oferece um "aquecimento leve" (como `fatigue()` já reduz em `director.ts`). |
| **Leitura (`LEI`)** | 1 texto/documento curto i+1 (ou 1 pista lida em quest) | Opcional | Eventos/quests em andamento permanecem pausados e retomáveis (RPG-26). |
| **Voz / Fala (`VOZ`)** | 1 turno falado em quest ou 1 bloco de shadowing | Opcional | — |
| **Pena / Escrita (`PEN`)** | 1 ditado ou 1 resposta curta com recast | Opcional | — |
| **Retenção (`RET`)** | 1 erro recuperado em outro dia ou lembrança ≥ 21 d | Opcional | — |

- **Apresentação recomendada:** o jogador escolhe **1 a 3 atributos de foco diário** (ou deixa automático pelo diretor) com uma barra suave de "ritmo dos últimos 7 dias" (em vez de sequência frágil que zera para 0 após 1 dia sem abrir). Cumprir a meta dá feedback claro de competência (e no máximo variedade narrativa/desbloqueio de sugestão), sem inflar CEFR nem duplicar XP (D-03, D-62).

---

## 8. Persistência: preferências, quests geradas, histórico e idempotência por idioma

### 8.1 Arquitetura de 3 camadas reaproveitando o que já existe (W19 D-75 + W20 D-78)

O repositório já possui a espinha dorsal de persistência em três camadas — basta respeitar seus limites reais:

1. **Camada local do cliente (`src/lib/store.ts`):**
   - **Artifact:** `claude.use('db')` sob `data/users/<uid>/l-<lang>/…` (limites documentados em `src/lib/events.ts`: **máximo 25.000 documentos** e **256 KiB por documento**).
   - **Site:** `localStorage` (`id:local/l-<lang>/…`, cota típica ~5–10 MB por origem; se quests + histórico crescerem com áudios/textos, manter payload enxuto ≤ 15 KB/quest ou migrar cache pesado do site para IndexedDB como o W22 já faz para o SW).
2. **Camada de sincronização pessoal (Postgres Magalu `sync_doc`, migration `002_sync.sql`, W19 + PR #215):**
   - Recebe push/pull idempotente via `POST /api/sync` (Site) e `POST /mcp/<token>` `idiomas_sync` (Artifact).
   - Limites atuais em `server/sync.mjs` e `server/syncMerge.mjs`: `MAX_PUSH = 200` docs/rodada, `MAX_DOC = 260 KB`/doc e validação de caminho por `pathOk()` (`PATH_RE = /^[A-Za-z0-9][A-Za-z0-9_.~-]*(\/[A-Za-z0-9_.~-]+)*$/`, máx. 300 caracteres, **sem `:`**, sem `.`/`..` e fora de `sync/`). Como `checkBody()` em `server/sync.mjs` recusa o lote inteiro de `push` se qualquer item falhar em `pathOk()`, todo identificador embutido em caminho (`questId`, `doc_id`, `runId`) precisa usar exclusivamente caracteres aceitos.
   - **Login Google já ativo + lacuna multiusuário para 5 jogadores (`PR #215` + `#172`):** em 2026-12-04 o site ganhou login Google no Cloudflare Access (`idiomas-login`, hoje liberado para o e-mail do Caio). Porém, `sync_doc` ainda tem `PRIMARY KEY (path)` **sem coluna `user_id`** e `server/static.mjs` usa um único `IDIOMAS_TOKEN` (D-75). Para 1 jogador isso basta; para **5 jogadores independentes**, a evolução da W19/W24 precisará adicionar `user_id` na PK de `sync_doc`, derivar o usuário do JWT/cabeçalho verificado do Cloudflare Access no site e usar tokens distintos por jogador no `/mcp/<token>` do Artifact!
   - **Atenção crítica de semeadura no cliente (`#181` + `#185`):** na primeira sincronização do site, `SyncEngine.run` (`src/lib/sync.ts`) só sobe caminhos que casam com `MERGEABLE` ou `CHOICE`; além disso, `rpg/*` (fora de `l-<lang>/`, D-91) ainda não está na lista de semeadura. Qualquer novo caminho de preferências, histórico ou save do RPG precisa entrar explicitamente no contrato de semeadura e fusão da W19.
3. **Camada de catálogo compartilhado e revisão editorial (Postgres Magalu, padrão `003_corpus.sql` do W20):**
   - Quests geradas em lote para o pool compartilhado (1–5 jogadores) **não** devem ser duplicadas em 5 bancos pessoais nem em `sync_doc`: ficam em tabelas dedicadas por idioma no Postgres (proposta para a arquitetura `r2t3`/`r8t1` avaliar):
     - `quest_catalog` (`id`, `lang`, `region`, `cefr`, `theme`, `template_id`, `seed`, `cache_key UNIQUE`, `factuality`, `reference_date`, `valid_until`, `status` [`draft|auto_failed|needs_review|approved|published|expired`], `payload jsonb`, `validation_report jsonb`, `provider_meta jsonb`, `created_at`, `approved_at`);
     - `quest_cost_ledger` (controle de tokens, modelo, custo estimado em USD e teto diário/mensal — análogo ao `ledger.json` de `server/tts.mjs`);
     - `push_sub` (já prevista na W22 I-179 como `004_push.sql`, extensível para digest de quest/horário silencioso).
   - O cliente (Site via `GET /api/quests/catalog?lang=&cefr=`; Artifact via nova ferramenta read-only no MCP `idiomas` ou entrega em lote via `l-<lang>/inbox`) baixa apenas o subconjunto aprovado para o idioma atual.

### 8.2 Layout proposto reconciliado com D-91 (`rpg/*` multi-região × `l-<lang>/*` isolado por idioma)

> **Reconciliação importante com `origin/main` (D-91, `src/lib/rpg/save.ts`, PR #205):** o núcleo RPG já separou o que pertence ao **personagem viajante** (inventário/carteira `euro` em `rpg/inv` e progresso de quests que cruzam fronteiras em `rpg/quest-<id>`, **fora** de `l-<lang>/`) do que pertence à **aprendizagem e configuração de cada idioma** (preferências pedagógicas, rascunhos, caixa de entrada e eventos de evidência, **estritamente dentro** de `l-<lang>/`). Para portabilidade multiplayer futura (`#179`), todos os registros devem carregar `playerId` / `characterId` e comandos idempotentes sem implementar netcode agora.

| Dado | Caminho no espaço do usuário | Tamanho típico | Sincroniza (`sync.ts`)? | Regra de fusão (`syncMerge.mjs`) |
|---|---|---|---|---|
| **Preferências do diretor por idioma** (temas ativos, pesos, nível de ajuda, metas diárias por atributo, pausa/horário silencioso) | `l-<lang>/director/prefs` | ~1–2 KB | Sim (adicionar `'director'` em `LANG_COLS` e classe de semeadura `CHOICE` em `sync.ts`) | LWW por `t` (igual a `l-<lang>/voice`) |
| **Preferência de notificação do aparelho** (permissão push/local, orçamento único W22) | `localStorage` `idiomas:lembrete` (W22) + `push_sub` no Postgres | < 1 KB | Não (é por aparelho, decisão da W22) | Por `device` / `endpoint` |
| **Quests pessoais em rascunho / fila de revisão** | `l-<lang>/scn/drafts/<questId>` *(já existe!)* ou `l-<lang>/quests/drafts/<questId>` | 6–15 KB | Sim (`scn/drafts` já está em `LANG_COLS`!) | LWW por `t` (ou estado monotônico `pending → approved/rejected`) |
| **Inventário e carteira do personagem (`euro` + itens)** | `rpg/inv` *(já em `src/lib/rpg/save.ts`, D-91)* | 2–20 KB | **Exige inclusão em `sync.ts`** (hoje `rpg/*` não entra no `seedAll`, `#185`) | **Fusão por união do log de operações `ops[]`** (nunca LWW puro, senão dois aparelhos perdem compras/recompensas, `#172`/`#185`) |
| **Quest ativa / checkpoint de execução** | `rpg/quest-<id>` *(já em `src/lib/rpg/save.ts` para quests multi-região)* ou `l-<lang>/quests/runs/<runId>` *(quests locais de um idioma)* | 8–30 KB | **Exige inclusão em `sync.ts`** | LWW por `t` com união de `flags`/`evidencias` ou maior progresso/checkpoint |
| **Histórico compacto e deduplicação por idioma** (quais quests/templates/rotas foram concluídos, cooldown de eixos RPG-25, `rewardGrantIds`) | `l-<lang>/quests/history` (ou lotes por dispositivo `<yyyy>~<disp>~<parte>`, padrão `events.ts` e `#181`) | 10–60 KB | Sim (adicionar classe de semeadura em `sync.ts`) | **Fusão por união de chave (`questId` / `rewardGrantId`)** ou lotes append-only por dispositivo (evita perda em LWW e dispensa mudar `syncMerge.mjs` no slice) |
| **Evidência de aprendizagem** (`roleplay_turn` com `src: 'rpg'`, `meta.unidades`, `meta.tipo`; `encounter`; `read_done`; `listen`; `output_recast`) | `l-<lang>/events/<yyyy-mm>~<disp>~<parte>` *(W01 existente, intocado — sempre na língua do desafio!)* | ≤ 180 KB/lote | Sim (`events` já funde por união de `id`) | União append-only por `event.id` (D-04, D-32, D-91 — **nunca alterar schema do `ReviewLog`**) |
| **Pedidos vindos de agentes externos** | `l-<lang>/inbox/<doc_id>` *(W12 existente)* | 5–20 KB | Sim | `doc_id` é chave de idempotência |

### 8.3 Idempotência ponta a ponta (nenhuma duplicação em retry, reload ou multiaparelho)

1. **Geração (ID seguro para `pathOk()`):** `questId = "q-" + lang + "-" + templateSlug + "-" + sha256(cacheKey).slice(0, 12)` — com `templateSlug` normalizado para `[a-z0-9_-]` e comprimento controlado para que todo caminho derivado fique bem abaixo de 300 caracteres. Reexecutar o lote semanal para a mesma semente/fonte retorna o mesmo `questId` (`ON CONFLICT (cache_key) DO NOTHING`). Usar `-` (nunca `:`) é obrigatório porque `questId` entra em `l-<lang>/scn/drafts/<questId>`, `l-<lang>/quests/drafts/<questId>`, `l-<lang>/inbox/<doc_id>` e `rpg/quest-<id>` (`src/lib/rpg/save.ts`): `pathOk()` em `server/syncMerge.mjs` aceita apenas `[A-Za-z0-9_.~-]` por segmento, e `checkBody()` em `server/sync.mjs` rejeita o lote inteiro de `push` se um único caminho contiver `:`, bloqueando tanto a entrega Artifact → Site quanto outros documentos da mesma rodada. O mesmo requisito vale para `<runId>` em `l-<lang>/quests/runs/<runId>`.
2. **Entrega pela caixa de entrada:** `doc_id = "quest-" + questId` em `l-<lang>/inbox/<doc_id>` (ex.: `quest-q-de-tpl_triage_anamnese_handover_v1-7f3b92e1c4a0`, aceito por `pathOk()` em `server/syncMerge.mjs`; se o contrato congelado de `r2t3` preferir apenas `[a-z0-9-]` conforme o exemplo de `docs/agent-api.md`, basta normalizar `_` para `-` em `templateSlug`) — `agentInbox.ts` processa cada `doc_id` uma única vez.
3. **Turnos e checkpoints:** `lastKey = hash(turnText)` (já implementado em `src/lib/scenario/engine.ts` linha 85) + `stepKey` por escolha impede duplo processamento em clique duplo ou reconexão.
4. **Recompensas de economia/inventário/reputação:** compatível diretamente com `opIdOf(def, edge)` já implementado em `src/lib/rpg/quest.ts` (`quest:<id>@<version>:<op>`), compartilhando o mesmo `op` entre rotas convergentes e gravando em `Inventory.ops[]` (`applyOp` em `src/lib/rpg/items.ts`, D-91) — como `opId` fica dentro do JSON de `rpg/inv` (não em caminho de documento) e `questId` já não contém `:` nem `@`, não há violação de `pathOk()` nem ambiguidade de delimitador; repetir o fim, mudar de rota ou recarregar **não paga duas vezes**.
5. **Evidência pedagógica:** cada evento leva `id` estável (`questId + "-" + step + "-" + kind`), gravado na língua da interação (`l-<lingua>/events`) e unido por `id` no `events.ts` e no `syncMerge.mjs` (D-36, D-91).

---

## 9. Dois exemplos esboçados (entrada do diretor e saída esperada)

> Ambos os exemplos respeitam o mundo de Freiburg já presente em `src/lib/world/worlds.ts` (`Klinikum · Notaufnahme` com `Dr. Weber` e `Wochenmarkt` com `Frau Yilmaz`), o núcleo `src/lib/rpg/{quest,curriculum,pilotLines}.ts` + `docs/rpg-arquiteto-falas.md` (`nextUnits`, 5 degraus de ajuda com `ASSISTED_FROM = 4`, distratores plausíveis + `porque` por opção, campo `cena` para voz `eleven_v4`, D-91), o formato extensível de `src/lib/scenario/types.ts` + requisitos de `docs/rpg-visao-backlog.md` (RPG-10, RPG-17, RPG-21, RPG-22, RPG-24) e os dados reais conferidos em `src/data/lang/packs/de.json` e `src/data/lang/lex/de.json`. Os nomes de campos abaixo são um esboço conceitual de pesquisa — o contrato definitivo congelado pertence à etapa de arquitetura (`r2t3`/`r8t1`).

### 9.1 Exemplo 1 — Medicina de emergência fictícia em B1 (`de`, Freiburg · `Klinikum · Notaufnahme`)

#### Entrada enviada ao diretor (`DirectorQuestRequest`)

```json
{
  "requestId": "req-de-2026w49-med-01",
  "lang": "de",
  "region": "de-freiburg",
  "cefrTarget": "B1",
  "narrativeDifficulty": "standard",
  "theme": "medicina",
  "subtheme": "notaufnahme_kommunikation",
  "templateId": "tpl_triage_anamnese_handover_v1",
  "seed": 3189402217,
  "worldContext": {
    "locationId": "klinikum",
    "locationLabel": "Klinikum · Notaufnahme",
    "timeSlot": "evening_shift",
    "availableNpcs": [
      { "id": "dr_weber", "name": "Dr. Weber", "role": "Oberarzt Notaufnahme", "rapport": 1, "recentMemory": ["Hat dich letzte Woche in der Notaufnahme eingearbeitet."] }
    ]
  },
  "learnerProfile": {
    "cefr": "B1",
    "beginnerGlossRequired": false,
    "lexMapSize": 2450,
    "targetCoverage": 0.98,
    "nextCurriculumUnits": [
      { "id": "de.B1.anamnese_zeit", "band": "B1", "canDoPt": "Perguntar e relatar há quanto tempo um sintoma começou (seit + Dativ)" },
      { "id": "de.B1.begruenden", "band": "B1", "canDoPt": "Explicar motivo e próximo passo com linguagem clara (weil / deshalb)" }
    ],
    "dueAndLeechLemmas": ["die Aufnahme", "abklären", "die Untersuchung", "das Medikament", "der Schmerz"],
    "unlockedGrammarTargets": [
      { "id": "time", "cats": ["Preposição/Partícula", "Tempo/Aspecto"], "why": "5 erros recentes em seit + Dativ" },
      { "id": "cause", "cats": ["Conectivo", "Ordem das palavras"], "why": "4 erros recentes em oração com weil/dass" }
    ],
    "modalityDeficit": ["listen", "speak"],
    "recentQuestIds": ["q-de-tpl_market_budget_v1-a19c02f4b810"]
  },
  "constraints": {
    "factuality": "fiction",
    "requireClinicalDisclaimer": true,
    "forbidDosingOrRealAdvice": true,
    "forbidRealPatientData": true,
    "offlineFallbackRequired": true,
    "maxTokensOut": 2200
  }
}
```

#### Saída esperada validada pelo motor (`QuestDraft`, schema conceitual)

```json
{
  "schemaVersion": 1,
  "id": "q-de-tpl_triage_anamnese_handover_v1-7f3b92e1c4a0",
  "templateId": "tpl_triage_anamnese_handover_v1",
  "seed": 3189402217,
  "lang": "de",
  "region": "de-freiburg",
  "cefrTarget": "B1",
  "narrativeDifficulty": "standard",
  "theme": "medicina",
  "factuality": "fiction",
  "referenceDate": "2026-12-04",
  "validUntil": null,
  "needsReview": true,
  "disclaimer": "Cenário inteiramente fictício para treino comunicativo em alemão. Não representa paciente real nem recomendação clínica.",
  "sources": [
    {
      "role": "terminology_check",
      "publisher": "Pacote lexical local lang/de.json + lang/de.lex.json (W10/W18)",
      "url": "https://github.com/UniversalDependencies/UD_German-GSD",
      "license": "CC BY-SA 4.0",
      "accessedAt": "2026-12-04"
    }
  ],
  "title": { "de": "Abenddienst in Kabine drei", "pt": "Plantão da noite na cabine três" },
  "premisePt": "Dr. Weber pede que você acolha um paciente fictício com queixa respiratória leve na triagem, esclareça o básico em linguagem clara e passe o resumo do caso.",
  "preconditions": { "locationId": "klinikum", "minBaseLv": 1 },
  "cast": [
    { "char": "colega", "npcId": "dr_weber", "name": "Dr. Weber", "persistent": true },
    { "char": "paciente", "npcId": null, "name": "Herr Kästner", "persistent": false, "fictional": true }
  ],
  "pedagogy": {
    "targetCoverage": 0.98,
    "taughtUnits": ["de.B1.anamnese_zeit", "de.B1.begruenden"],
    "recycledFsrsLemmas": ["die Aufnahme", "abklären", "die Untersuchung", "das Medikament", "der Schmerz"],
    "grammarTargets": ["time", "cause"],
    "primaryModalities": ["listen", "speak", "read"],
    "feedbackMode": "recast"
  },
  "worldSlots": {
    "queixa": "Schmerzen in der Brust beim Husten und leichte Atemnot auf der Treppe",
    "inicio": "seit zwei Tagen",
    "remedios": "ein Blutdruckmedikament jeden Morgen",
    "alergia": "Allergie gegen Penicillin",
    "exame_ficticio": "kurze Untersuchung und ein EKG zur Abklärung"
  },
  "routes": [
    {
      "id": "rota_entrevista_direta",
      "labelPt": "Entrevista oral/escrita com Herr Kästner + passagem a Dr. Weber",
      "modalities": ["listen", "speak"],
      "evidenceType": "independent",
      "steps": [
        {
          "id": "acolher_e_ouvir",
          "objectivePt": "Apresentar-se com registro formal (Sie) e descobrir a queixa e há quanto tempo começou",
          "npcLine": {
            "speaker": "paciente",
            "cena": "preocupado mas calmo, respirando um pouco curto ao falar na triagem",
            "de": "Guten Abend. Seit zwei Tagen habe ich beim Husten Schmerzen in der Brust, und auf der Treppe bekomme ich schlecht Luft. Deshalb bin ich in die Notaufnahme gekommen.",
            "audioMode": "tts_cached_or_system"
          },
          "offlineFallbackChoices": [
            { "de": "Guten Abend, Herr Kästner. Nehmen Sie regelmäßig Medikamente ein und haben Sie Allergien?", "advances": true, "quality": "natural", "porquePt": "Correto: mantém registro formal (Sie) e investiga medicação habitual e alergias antes de prosseguir." },
            { "de": "Hallo! Wie lange tut es schon weh?", "advances": true, "quality": "informal_recast", "recastNotePt": "Na triagem com adulto desconhecido em alemão, prefira o tratamento formal (Sie), e ele já informou 'seit zwei Tagen'." },
            { "de": "Guten Abend, Herr Kästner. Wann möchten Sie heute wieder nach Hause gehen?", "advances": false, "quality": "distractor_situacao", "porquePt": "Inadequado para este passo: ele acabou de relatar dor no peito e falta de ar; primeiro esclareça medicamentos e alergias." }
          ]
        },
        {
          "id": "explicar_e_consentir",
          "objectivePt": "Explicar em linguagem simples por que farão a investigação (weil/dass) e pedir consentimento",
          "npcLine": {
            "speaker": "paciente",
            "cena": "atento, perguntando com leve receio se precisará ficar internado",
            "de": "Ich nehme morgens ein Blutdruckmedikament, und gegen Penicillin habe ich eine Allergie. Muss ich heute zur Aufnahme bleiben?",
            "audioMode": "tts_cached_or_system"
          },
          "offlineFallbackChoices": [
            { "de": "Wir machen zuerst eine kurze Untersuchung und ein EKG, weil wir die Ursache genau abklären möchten. Sind Sie damit einverstanden?", "advances": true, "quality": "natural", "porquePt": "Correto: usa 'weil' com o verbo no final ('abklären möchten') e pede consentimento sem prometer alta ou internação precipitada." },
            { "de": "Ja, Sie bleiben heute zur Aufnahme, weil wir keine Zeit für eine Untersuchung haben.", "advances": false, "quality": "distractor_inversao", "porquePt": "Inverte o fluxo: primeiro explica-se a investigação inicial para esclarecer a causa, não uma internação sem exame." },
            { "de": "Mach zuerst das EKG, dann sehen wir weiter.", "advances": false, "quality": "distractor_registro", "porquePt": "Erro de registro: 'Mach' (imperativo informal 'du') é inadequado com um paciente adulto desconhecido." }
          ]
        },
        {
          "id": "passagem_weber",
          "objectivePt": "Passar os 4 pontos essenciais do caso a Dr. Weber em 2–3 frases",
          "npcLine": {
            "speaker": "colega",
            "cena": "objetivo e cordial, ouvindo a passagem de caso no corredor da triagem",
            "de": "Kurz und knapp, bitte: Was hat Herr Kästner, seit wann, welche Allergie liegt vor und was ist der nächste Schritt?",
            "audioMode": "tts_cached_or_system"
          }
        }
      ]
    },
    {
      "id": "rota_ficha_assistida",
      "labelPt": "Ler a ficha de triagem simplificada e confirmar o resumo com apoio (funciona 100% offline)",
      "modalities": ["read"],
      "evidenceType": "assisted",
      "steps": [
        {
          "id": "ler_ficha",
          "objectivePt": "Identificar na ficha de triagem: início dos sintomas, medicação e alergia",
          "documentDe": "Triagenotiz (Fiktiv): Herr Kästner · Beschwerden: Brustschmerzen beim Husten, leichte Atemnot · Beginn: seit 2 Tagen · Medikament: Blutdrucktablette (morgens) · Allergie: Penicillin.",
          "checkQuestionPt": "Qual alergia precisa ser destacada na passagem de caso?",
          "acceptedAnswers": ["Penicillin"]
        }
      ]
    }
  ],
  "hintsGraduated": [
    { "level": 1, "marksAssisted": false, "pt": "Objetivo: acolha Herr Kästner, descubra medicações/alergias, explique o exame inicial e passe o resumo a Dr. Weber." },
    { "level": 2, "marksAssisted": false, "pt": "Fale primeiro com Herr Kästner na cabine três e depois volte ao Dr. Weber na bancada da Notaufnahme." },
    { "level": 3, "marksAssisted": false, "pt": "Pista: use 'seit + Dativ' (seit zwei Tagen) e 'weil' com o verbo no final da oração." },
    { "level": 4, "marksAssisted": true, "pt": "Glosa (marca evidência assistida, ASSISTED_FROM = 4): die Aufnahme (admissão/internação), abklären (esclarecer/investigar), die Untersuchung (exame), die Allergie (alergia)." },
    { "level": 5, "marksAssisted": true, "pt": "Modelo pronto / solução guiada: 'Wir machen zuerst eine kurze Untersuchung, weil wir die Ursache abklären möchten. Sind Sie einverstanden?' (ou siga pela rota da ficha de triagem)." }
  ],
  "recoverableFailures": [
    {
      "trigger": "rapport_low_or_jargon",
      "recoveryPt": "Dr. Weber entra com calma, traduz o termo técnico para o paciente e dá uma segunda chance de reformular a explicação sem perder a missão nem prejudicar o paciente fictício."
    },
    {
      "trigger": "offline_or_ai_unavailable",
      "recoveryPt": "Alterna automaticamente para as falas e escolhas estruturadas locais ou para a rota da ficha de triagem."
    }
  ],
  "glossary": [
    { "w": "Notaufnahme", "lemma": "die Notaufnahme", "pt": "pronto-socorro", "packRank": 16159 },
    { "w": "Atemnot", "lemma": "die Atemnot", "pt": "falta de ar", "note": "composto Atem + Not (fora do top-20k de de.json)" },
    { "w": "abklären", "lemma": "abklären", "pt": "investigar, esclarecer" },
    { "w": "Aufnahme", "lemma": "die Aufnahme", "pt": "admissão, internação" }
  ],
  "rewardsTemplateBound": {
    "opId": "quest:q-de-tpl_triage_anamnese_handover_v1-7f3b92e1c4a0@1:done",
    "currencyDelta": 0,
    "reputationDelta": { "dr_weber": 1 },
    "note": "Motor decide moeda/reputação conforme tabela do template e D-91 (opIdOf); LLM não concede valores livres nem CEFR. Nenhum atendimento fictício paga moeda por urgência."
  },
  "evidenceMapping": {
    "independentRouteEvents": [{ "kind": "roleplay_turn", "src": "rpg", "meta": { "unidades": "de.B1.anamnese_zeit,de.B1.begruenden", "tipo": "independente" } }, { "kind": "encounter" }],
    "assistedRouteEvents": [{ "kind": "roleplay_turn", "src": "rpg", "meta": { "unidades": "de.B1.anamnese_zeit", "tipo": "assistida" } }, { "kind": "encounter" }],
    "xpNote": "D-91: roleplay_turn com src:'rpg' atualiza unitStates/domínio em l-de/events e rende zero XP automático (sem inflar W08).",
    "maxPostQuestCards": 3
  },
  "validationReportSample": {
    "schemaOk": true,
    "antiSoftlockOk": true,
    "scriptRatio": 0.99,
    "estimatedCoverageWithCompounds": 0.978,
    "cefrLocalEstimate": "B1",
    "languageToolErrors": 0,
    "safetyAndDisclaimerOk": true
  }
}
```

---

### 9.2 Exemplo 2 — Cotidiano em A2 (`de`, Freiburg · `Münstermarkt / Wochenmarkt`)

#### Entrada enviada ao diretor (`DirectorQuestRequest`)

```json
{
  "requestId": "req-de-2026w49-cot-02",
  "lang": "de",
  "region": "de-freiburg",
  "cefrTarget": "A2",
  "narrativeDifficulty": "light",
  "theme": "cotidiano",
  "subtheme": "muenstermarkt_einkauf",
  "templateId": "tpl_market_budget_multiroute_v1",
  "seed": 947120551,
  "worldContext": {
    "locationId": "wochenmarkt",
    "locationLabel": "Münstermarkt (Münsterplatz)",
    "timeSlot": "saturday_morning",
    "availableNpcs": [
      { "id": "frau_yilmaz", "name": "Frau Yilmaz", "role": "Markthändlerin", "rapport": 0, "recentMemory": [] }
    ],
    "engineBudgetEuro": 15
  },
  "learnerProfile": {
    "cefr": "A2",
    "beginnerGlossRequired": true,
    "lexMapSize": 620,
    "targetCoverage": 0.98,
    "nextCurriculumUnits": [
      { "id": "de.A2.preise_fragen", "band": "A2", "canDoPt": "Perguntar preços e conferir o total numa feira" },
      { "id": "de.A2.hoeflich_bestellen", "band": "A2", "canDoPt": "Pedir quantidades com cortesia (Ich hätte gern… + Akkusativ)" }
    ],
    "dueAndLeechLemmas": ["der Preis", "frisch", "das Brötchen", "die Tüte", "das Kilo"],
    "unlockedGrammarTargets": [
      { "id": "objects", "cats": ["Caso/Declinação", "Gênero/Artigo"], "why": "6 erros recentes em Akkusativ (einen/ein/eine)" },
      { "id": "polite", "cats": ["Registro"], "why": "ainda não praticado em missão" }
    ],
    "modalityDeficit": ["listen", "read"],
    "recentQuestIds": []
  },
  "constraints": {
    "factuality": "fiction",
    "requirePtGlosses": true,
    "offlineFallbackRequired": true,
    "maxTokensOut": 1800
  }
}
```

#### Saída esperada validada pelo motor (`QuestDraft`, schema conceitual)

```json
{
  "schemaVersion": 1,
  "id": "q-de-tpl_market_budget_multiroute_v1-3c81d904b2e5",
  "templateId": "tpl_market_budget_multiroute_v1",
  "seed": 947120551,
  "lang": "de",
  "region": "de-freiburg",
  "cefrTarget": "A2",
  "narrativeDifficulty": "light",
  "theme": "cotidiano",
  "factuality": "fiction",
  "referenceDate": "2026-12-04",
  "validUntil": null,
  "needsReview": true,
  "disclaimer": null,
  "sources": [
    {
      "role": "lexicon_and_collocations",
      "publisher": "lang/de.json + lang/de.lex.json (W10/W18: colocações 'günstig Preis', 'gut Preis')",
      "url": "https://github.com/rspeer/wordfreq",
      "license": "CC BY-SA 4.0",
      "accessedAt": "2026-12-04"
    }
  ],
  "title": { "de": "Samstag auf dem Münstermarkt", "pt": "Sábado na feira da Münsterplatz" },
  "premisePt": "Você tem 15 euros para comprar maçãs, queijo sem nozes e pãezinhos na barraca de Frau Yilmaz para um lanche com o vizinho.",
  "preconditions": { "locationId": "wochenmarkt", "minBaseLv": 1 },
  "cast": [
    { "char": "feirante", "npcId": "frau_yilmaz", "name": "Frau Yilmaz", "persistent": true }
  ],
  "pedagogy": {
    "targetCoverage": 0.98,
    "taughtUnits": ["de.A2.preise_fragen", "de.A2.hoeflich_bestellen"],
    "recycledFsrsLemmas": ["der Preis", "frisch", "das Brötchen", "die Tüte", "das Kilo"],
    "grammarTargets": ["objects", "polite"],
    "primaryModalities": ["listen", "read", "speak"],
    "feedbackMode": "recast"
  },
  "engineVars": {
    "budgetEuro": 15,
    "pricesEuro": { "apfel_kg": 3.5, "kaese_natur": 5.5, "kaese_walnuss": 6.0, "broetchen_4": 3.2, "tuete": 0.3 }
  },
  "routes": [
    {
      "id": "rota_compra_direta",
      "labelPt": "Ouvir os preços, checar o queijo sem nozes e pedir quantidades exatas dentro dos 15 €",
      "modalities": ["listen", "speak"],
      "evidenceType": "independent",
      "steps": [
        {
          "id": "chegada_e_precos",
          "objectivePt": "Cumprimentar Frau Yilmaz e perguntar o preço das maçãs e do queijo",
          "npcLine": {
            "speaker": "feirante",
            "cena": "animada e acolhedora na barraca cheia de manhã cedo",
            "de": "Guten Morgen! Ich habe frische Äpfel, Käse und warme Brötchen. Was darf es sein?",
            "pt": "Bom dia! Tenho maçãs frescas, queijo e pãezinhos quentes. O que deseja?",
            "audioMode": "tts_cached_or_system"
          },
          "offlineFallbackChoices": [
            { "de": "Guten Morgen! Was kostet ein Kilo Äpfel, und wie ist der Preis für den Käse?", "pt": "Bom dia! Quanto custa um quilo de maçãs e qual é o preço do queijo?", "advances": true, "porquePt": "Correto: pergunta o preço por quilo das maçãs e do queijo com naturalidade." },
            { "de": "Hallo, ich möchte Äpfel und Käse kaufen. Wie viel kostet das?", "pt": "Olá, eu quero comprar maçãs e queijo. Quanto custa isso?", "advances": true, "porquePt": "Aceito: mais simples, mas cumpre o objetivo de perguntar o preço antes de escolher." },
            { "de": "Gib mir Käse und Brötchen, schnell!", "pt": "Me dá queijo e pãezinhos, rápido!", "advances": false, "porquePt": "Erro de registro: 'Gib mir…, schnell!' soa grosseiro com uma feirante; use 'Ich hätte gern…' ou 'Was kostet…?'." }
          ]
        },
        {
          "id": "checar_queijo_e_pedir",
          "objectivePt": "Confirmar qual queijo não tem nozes e fazer o pedido educado (Ich hätte gern einen / ein…)",
          "npcLine": {
            "speaker": "feirante",
            "cena": "apontando os dois tipos de queijo no balcão, falando claro",
            "de": "Ein Kilo Äpfel kostet drei Euro fünfzig. Ich habe zwei Sorten Käse: Bergkäse ohne Nüsse für fünf Euro fünfzig und Walnusskäse für sechs Euro.",
            "pt": "Um quilo de maçãs custa três euros e cinquenta. Tenho dois tipos de queijo: queijo da montanha sem nozes por cinco e cinquenta e queijo com nozes por seis euros.",
            "audioMode": "tts_cached_or_system"
          },
          "offlineFallbackChoices": [
            { "de": "Ich hätte gern ein Kilo Äpfel, den Bergkäse ohne Nüsse und vier Brötchen, bitte.", "pt": "Eu gostaria de um quilo de maçãs, o queijo da montanha sem nozes e quatro pãezinhos, por favor.", "advances": true, "porquePt": "Correto: usa 'Ich hätte gern…' + acusativo ('den Bergkäse') e escolhe explicitamente a opção 'ohne Nüsse' (sem nozes)." },
            { "de": "Ich hätte gern den Walnusskäse für sechs Euro, bitte.", "pt": "Eu gostaria do queijo com nozes por seis euros, por favor.", "advances": false, "porquePt": "Atenção à restrição: 'Walnusskäse' leva nozes; o vizinho precisa do 'Bergkäse ohne Nüsse'." },
            { "de": "Haben Sie heute auch frische Blumen?", "pt": "A senhora tem flores frescas hoje também?", "advances": false, "porquePt": "Foge da lista de compras: você veio buscar maçãs, queijo sem nozes e pãezinhos dentro de 15 €." }
          ]
        },
        {
          "id": "pagar_e_conferir",
          "objectivePt": "Confirmar o total (12,20 € ou 12,50 € com sacola) e conferir o troco",
          "npcLine": {
            "speaker": "feirante",
            "cena": "somando as compras com simpatia e oferecendo uma sacola",
            "de": "Das macht zusammen zwölf Euro zwanzig. Möchten Sie eine Tüte für dreißig Cent?",
            "pt": "Dá doze euros e vinte ao todo. Quer uma sacola por trinta centavos?",
            "audioMode": "tts_cached_or_system"
          },
          "offlineFallbackChoices": [
            { "de": "Ja, gern eine Tüte. Hier sind fünfzehn Euro — stimmt das Wechselgeld?", "pt": "Sim, uma sacola por favor. Aqui estão quinze euros — o troco está certo?", "advances": true, "porquePt": "Correto: aceita a sacola (12,50 €) dentro dos 15 € e confere o troco ('das Wechselgeld')." },
            { "de": "Nein danke, ich habe meine eigene Tasche. Hier sind fünfzehn Euro.", "pt": "Não, obrigado, eu tenho minha própria bolsa. Aqui estão quinze euros.", "advances": true, "porquePt": "Correto: recusa educadamente ('Nein danke') e paga 12,20 € dentro do orçamento." },
            { "de": "Zwanzig Euro zwölf? Das ist mir zu teuer!", "pt": "Vinte euros e doze? Está caro demais para mim!", "advances": false, "porquePt": "Número trocado: 'zwölf Euro zwanzig' é 12,20 € (não 20,12 €) — cabe com folga nos 15 €." }
          ]
        }
      ]
    },
    {
      "id": "rota_favor_etiqueta",
      "labelPt": "Rota alternativa (leitura + favor): ler as plaquinhas da barraca e apontar uma etiqueta trocada em troca de desconto",
      "modalities": ["read"],
      "evidenceType": "independent",
      "steps": [
        {
          "id": "ler_etiquetas",
          "objectivePt": "Ler as 3 plaquinhas da barraca e identificar qual queijo contém nozes",
          "documentDe": "Schild 1: Äpfel aus der Region — 3,50 € / Kilo · Schild 2: Bergkäse (ohne Nüsse) — 5,50 € · Schild 3: Walnusskäse (mit Nüssen) — 6,00 € · 4 Brötchen — 3,20 €.",
          "documentPt": "Placa 1: Maçãs da região — 3,50 €/quilo · Placa 2: Queijo da montanha (sem nozes) — 5,50 € · Placa 3: Queijo com nozes — 6,00 € · 4 pãezinhos — 3,20 €.",
          "acceptedAnswers": ["Bergkäse"]
        }
      ]
    }
  ],
  "hintsGraduated": [
    { "level": 1, "marksAssisted": false, "pt": "Objetivo: compre maçãs, um queijo SEM nozes e pãezinhos na barraca de Frau Yilmaz gastando até 15 €." },
    { "level": 2, "marksAssisted": false, "pt": "Procure Frau Yilmaz na barraca do Wochenmarkt na Münsterplatz (ou olhe as plaquinhas da bancada)." },
    { "level": 3, "marksAssisted": false, "pt": "Pista: para pedir com educação em alemão use 'Ich hätte gern…'; 'ohne' significa 'sem'." },
    { "level": 4, "marksAssisted": true, "pt": "Glosa e preços (marca evidência assistida, ASSISTED_FROM = 4): Bergkäse ohne Nüsse = queijo da montanha sem nozes (5,50 €); 1 kg Äpfel = 3,50 €; 4 Brötchen = 3,20 €." },
    { "level": 5, "marksAssisted": true, "pt": "Frase pronta / solução guiada: 'Ich hätte gern ein Kilo Äpfel, den Bergkäse und vier Brötchen, bitte.' (ou conclua pela rota das plaquinhas)." }
  ],
  "recoverableFailures": [
    {
      "trigger": "budget_exceeded",
      "recoveryPt": "Frau Yilmaz avisa com simpatia: 'Kein Problem, wir können auch zwei Brötchen weniger nehmen, dann passt es genau.' O jogador ajusta o carrinho sem perder a missão."
    }
  ],
  "glossary": [
    { "w": "Preis", "lemma": "der Preis", "pt": "preço", "packRank": 594, "lexColloc": ["günstig Preis", "gut Preis"] },
    { "w": "frisch", "lemma": "frisch", "pt": "fresco", "packRank": 2189 },
    { "w": "Brötchen", "lemma": "das Brötchen", "pt": "pãozinho", "packRank": 6876 },
    { "w": "Tüte", "lemma": "die Tüte", "pt": "sacola", "packRank": 9435 },
    { "w": "Wechselgeld", "lemma": "das Wechselgeld", "pt": "troco", "note": "composto Wechsel + Geld (fora do top-20k de de.json)" }
  ],
  "rewardsTemplateBound": {
    "opId": "quest:q-de-tpl_market_budget_multiroute_v1-3c81d904b2e5@1:done",
    "itemsGranted": ["item_lanche_muenstermarkt"],
    "reputationDelta": { "frau_yilmaz": 1 },
    "note": "Motor debita o valor exato em euro via applyOp (D-91, rpg/inv) e entrega o item de lanche; rota alternativa de leitura/favor evita softlock caso saldo < 12,20 €; nenhuma compra de proficiência."
  },
  "evidenceMapping": {
    "independentRouteEvents": [{ "kind": "roleplay_turn", "src": "rpg", "meta": { "unidades": "de.A2.preise_fragen,de.A2.hoeflich_bestellen", "tipo": "independente" } }, { "kind": "encounter" }],
    "assistedRouteEvents": [{ "kind": "roleplay_turn", "src": "rpg", "meta": { "unidades": "de.A2.preise_fragen", "tipo": "assistida" } }, { "kind": "encounter" }],
    "xpNote": "D-91: gravado em l-de/events com zero XP automático; inventário euro fica em rpg/inv.",
    "maxPostQuestCards": 2
  },
  "validationReportSample": {
    "schemaOk": true,
    "antiSoftlockOk": true,
    "ptGlossesCompleteForA2": true,
    "scriptRatio": 1.0,
    "estimatedCoverageWithCompounds": 0.985,
    "cefrLocalEstimate": "A2",
    "languageToolErrors": 0,
    "safetyAndDisclaimerOk": true
  }
}
```

---

## 10. Perguntas factuais ainda abertas (com método de medição ou confirmação)

| # | Pergunta aberta | Por que importa | Como medir ou confirmar | Responsável sugerido |
|---|---|---|---|---|
| 1 | **Qual é a capacidade real da VPS no Magalu (vCPUs, RAM livre, disco, GPU)?** | Define se Docker do LanguageTool (centenas de MB–2 GB RAM) e/ou Ollama local cabem ao lado de Node + Postgres sem degradar o site. | Rodar no servidor: `lscpu; free -h; df -h; nvidia-smi` (verificar se há GPU). | Dono / infra |
| 2 | **Quais chaves de API e teto mensal em USD o dono já possui ou aprova contratar (OpenAI, Anthropic, Google)?** | Define se a geração no servidor começa com API paga em Batch (~$0,10–$1/mês) ou apenas com templates + Artifact `sample` / tarefa `claude.ai` ($0). | Confirmação direta do dono no checklist de revisão da W24. | Dono |
| 3 | **Algum dos até 5 jogadores acessará da UE, Suíça ou Reino Unido?** | Nos termos oficiais do Google ([aistudio.google.com/docs/terms](https://aistudio.google.com/docs/terms)), o Free Tier do Gemini API **não** pode atender usuários em EEA/CH/UK. | Perguntar aos convidados do playtest (RPG-14); se sim, usar somente Paid Tier (ou outro provedor). | Dono |
| 4 | **Qual é o consumo real de tokens (e taxa de reprovação nos 5 gates) ao gerar 20 quests piloto em alemão A2 e B1?** | Valida o orçamento estimado (3.000 in / 2.400 out × 1,2) e compara qualidade de alemão entre modelos econômicos (`gpt-6-luna`, `Haiku 5.5`, `Gemini 3.1/3.5 Flash-Lite`) e modelos médios (`gpt-5-mini`, `Sonnet 5.5`). | Experimento offline de 20 gerações (10 A2, 10 B1) medindo tokens exatos, taxa de passagem nos 5 gates e avaliação cega de naturalidade. | Pesquisa / C1 |
| 5 | **Qual é o custo real (com saldo/franquia e taxa de cache hit) da voz ElevenLabs por quest adaptativa quando integrada à D-90?** | `#170` estimou US$ 0,020–0,040/sessão na Arquitetura C e `#185` descobriu que tags `eleven_v4` aumentam o volume de caracteres em **+38%**, podendo pressionar o teto `ELEVENLABS_MONTHLY_CHARS = 200.000` se cada quest gerar falas exclusivas. | Ler saldo/plano na conta ElevenLabs atual e medir caracteres efetivos (com tags `cena`/`say`) e taxa `x-tts-cache` (`hit` / `miss`) em `/api/tts/status` durante 5 sessões piloto. | Arquitetura (`r2t4`) + `#170` |
| 6 | **Qual é o limite prático diário de `claude.use('sample')` no Artifact para gerar lotes de quests?** | A Anthropic não publica cota fixa de chamadas `sample` por hora/dia no Artifact. | Teste manual medindo quantas chamadas `askJSON` (~2.000 tokens saída) passam em sequência antes de retornar `rate_limited`. | Dono / C3 |
| 7 | **Como será o isolamento de dados para 5 jogadores no Postgres do Magalu (`sync_doc`) e o sync de `rpg/*` (D-91)?** | O site já tem login Google no Cloudflare Access (`PR #215`), mas `sync_doc` ainda tem `PRIMARY KEY (path)` sem `user_id`, `IDIOMAS_TOKEN` é único (D-75), e `rpg/inv` / `rpg/quest-*` ainda não têm regra de semeadura nem fusão por união de `ops[]` (`#172`/`#185`). | Decisão de arquitetura em C0/W24/W19: adicionar `user_id` em `sync_doc` derivado do JWT/cabeçalho verificado do Cloudflare Access (e tokens por usuário no `/mcp`), mais fusão por união para `rpg/inv` e `quests/history`. | Arquitetura (`r2t3`/`r8t1`/`r2t4`) |
| 8 | **Qual é a taxa de falsos positivos do LanguageTool em diálogos coloquiais alemães e nomes locais de Freiburg?** | Evita que Gate 3 reprove falas naturais corretas (`Münstermarkt`, `Bächle`, elipses orais como `"Was darf's sein?"`). | Rodar `scripts/lt/check.ts` contra um corpus piloto de 20 diálogos revisados e ajustar lista de exceções (`SKIP` + dicionário de entidades da região). | Implementação C1 |
| 9 | **O dono e os amigos usam o app mais no Site (PWA iPhone/Android) ou no Artifact?** | Define prioridade entre Web Push VAPID (W22 I-179, só Site) vs. Digest por e-mail opt-in (Site + Artifact) vs. `.ics`. | Conferir no início do playtest RPG-14 (telemetria local de origem `artifact` vs `web`). | Dono / C3 |
| 10 | **Quando o Kaikki rodará no Mac (W18) para popular o campo `rg` (registro) em `lang/<c>.lex.json`?** | Hoje `rg = 0` em todos os 25 idiomas (`docs/data/lex.md`); sem ele, checagem de registro no Gate 2 depende de lista manual/LLM. | Rodar `python3 scripts/data/build_lex.py all` no Mac do Caio (pendência já listada em `ROADMAP.md` linha 74). | Dono |

---

## 11. Priorização sugerida para a arquitetura (P0 / P1 / P2 — nenhuma ideia eliminada)

> Conforme `docs/rpg-visao-backlog.md`, prioridade ordena execução e **não cancela** requisitos; todo adiamento explicita motivo, gatilho de retomada e responsável.

- **P0 (fundação e slice jogável sem chave nova):**
  - Contratos versionados de `QuestTemplate`, `QuestDraft`, `DirectorQuestRequest`, `Factuality`, `SourceRef` e `DirectorPrefs` ancorados no núcleo `src/lib/rpg/{quest,items,curriculum,validate,save}.ts` e em `docs/rpg-arquiteto-falas.md` (`r2t3`/`r8t1`).
  - Motor de templates determinísticos + fallback offline completo (Opção 5 — $0, zero chave) + Gate 1 sobre o validador exaustivo `src/lib/rpg/validate.ts` + testes de fala (`hasChunk`, `bandIx`, `porque`, distratores plausíveis) + Gate 2 (cobertura com decomposição de compostos DE e whitelist regional).
  - Preferências por idioma (`l-<lang>/director/prefs`) com temas configuráveis, sem hardcode do perfil do dono (`LEARNER` em `prompts.ts`), e meta diária leve por atributo sem punição (compartilhando o orçamento único de avisos da W22).
- **P1 (diretor adaptativo completo — RPG-10):**
  - Geração em lote com revisão editorial (`needsReview: true`) via **caminho zero-chave** (Artifact `sample` / tarefa agendada `claude.ai` para 1 jogador) **e** interface `QuestProvider` plugável para **API paga em Batch** (`gpt-6-luna` / `Claude Haiku 5.5` / `Gemini 3.1 Flash-Lite`, < $0,50/mês para 5 jogadores) assim que o dono confirmar chave e teto no `.env`.
  - Gate 3 (LanguageTool em lote, D-53) + Gate 4 (segurança/licenças/ficção × fato) + coletores de fontes abertas datadas (Eurostat CC BY 4.0, Destatis `dl-de/by-2-0`, BCE, FR.ITZ Freiburg, Netzpolitik CC BY-NC-SA para uso pessoal).
  - Notificações opt-in sobre a W22 (Camada 1 + `.ics` + aviso passivo in-app) e, mediante gatilho do iPhone/Artifact, Camada 2 (Web Push VAPID I-179 ou digest por e-mail Resend Free).
- **P2 (escala e alternativas avançadas — preservadas com gatilho):**
  - **Modelo local (Ollama / `llama.cpp`) em lote:** adiado de P0/P1 por depender de especificação de hardware (RAM/GPU) ainda não confirmada no Magalu; *gatilho de retomada:* confirmação de ≥ 16 GB RAM ou GPU dedicada no servidor (ou desejo do dono de gerar lotes offline no Mac); *responsável:* infra/dono.
  - **Isolamento multiusuário completo em `sync_doc` + catálogo compartilhado no Postgres para > 5 jogadores:** adiado de P0 por não bloquear o slice de 1 jogador; *gatilho de retomada:* entrada dos primeiros amigos no playtest RPG-14; *responsável:* arquitetura W24/W19.
  - **Notificação via Telegram/ntfy:** adiado de P0/P1 por adicionar canal extra antes de validar W22 Web Push / e-mail digest; *gatilho de retomada:* pedido explícito dos jogadores no playtest RPG-14; *responsável:* produto/dono.
  - **Replicação do diretor para os 25 idiomas (incluindo os 11 idiomas fora do LanguageTool):** adiado de P0/P1 até validação da cidade-piloto alemã (RPG-15 / C4); *gatilho de retomada:* aprovação do checkpoint C3 em Freiburg + segundo destino de prova (RPG-18/19); *responsável:* equipe W24.
