# W19 · Um progresso e uma voz entre o Artifact e o site (2026-12-03)

Pedido do Caio: o progresso tem de ficar igual no Artifact e em idiomas.mnrs.com.br, e o ElevenLabs tem de servir de vários jeitos (TTS, conversa, ditado) com uma voz reconhecível por idioma. Plano para ele: [Idiomas: um progresso, uma voz](https://claude.ai/artifact/9UzPuxz6T4pBUhtVUQRf3J). Decisão: D-75, aprovada pelo Caio em 2026-12-03.

## Onde está hoje (main em ee05c1e)

O site sai do mesmo repositório e da mesma `main` (D-74); não há código separado. A divergência é de dados:

| Porta | Progresso | Postgres |
|---|---|---|
| Artifact | `db` do Artifact | só pela ponte D-73, à mão |
| Site | `localStorage` do navegador | não |

## Arquitetura recomendada

1. Postgres do magalu é a autoridade de cards, revisões, eventos e perfil, com `lang` em toda tabela.
2. `/api/*` no `server/static.mjs`, com login, para o site.
3. `/mcp` no mesmo servidor, adicionado em claude.ai como conector personalizado; o Artifact o chama pela capacidade `mcp` (a única rede que a página tem).
4. Fila offline de eventos idempotentes nas duas portas (`db` do Artifact e `localStorage`), merge por união.
5. FSRS recalculado do log de revisões no servidor; a regra "mais `reps` vence" da ponte fica só para a semeadura.
6. Voz: `src/lib/voices.ts` com um `voice_id` nativo por idioma, modelo e ajustes; TTS no servidor com cache por hash (texto + voz + modelo) em `bridge_audio`; um agente ElevenLabs por idioma com cenário e CEFR como variáveis; Scribe no site. A chave fica só no `.env` do magalu, com teto de gasto.

## Checklist

- [x] Descobrir a origem do site em prod (mesmo repo, `main`, labctl)
- [x] Plano com recomendação e decisões do Caio
- [x] Sonda `/mcp` com `idiomas_ping` (sem dado do aluno), testada local
- [ ] Caio adiciona `https://idiomas.mnrs.com.br/mcp` como conector personalizado e o Artifact chama `idiomas_ping` (espera deploy e a publicação, que é da thread "Trazer textos reais da web"). **Atualização #371:** a sonda pelo conector consta no item Access abaixo ([#92 / 1e8953b](https://github.com/caiooliveirac/idiomas/commit/1e8953b)), mas não prova chamada de dentro do Artifact real por versão. Conferir junto ao conector autenticado D-37/M2; não refazer login.
- [x] Caio aprova a fonte única no Postgres (D-75)
- [x] Caio escolheu Cloudflare Access (Google) em 2026-12-03. Ligado: app "Idiomas" só com o e-mail dele (código por e-mail até existir o cliente OAuth do Google), `/mcp` e `/health` em bypass; `idiomas_ping` pelo conector e a tela de login do site conferidos
- [x] Caio cria o cliente OAuth no Google Cloud (redirect `https://<equipe>.cloudflareaccess.com/cdn-cgi/access/callback`) e o provedor Google entra no app "Idiomas" (feito em 2026-12-04: projeto `idiomas-login`, Access só com Google e redirecionamento automático)
- [x] Migration `002_sync.sql`: tabela `sync_doc` (um documento do app por caminho, `rev` como cursor)
- [x] `POST /api/sync` com `Authorization: Bearer <IDIOMAS_TOKEN>` e `idiomas_sync` em `/mcp/<token>`; sem token ou sem banco respondem 401/404/503
- [x] Fusão por tipo no servidor (`server/syncMerge.mjs`): card por revisões (apagar vence), dia pelo maior contador, eventos por união, resto pelo mais recente
- [x] Cliente (`src/lib/sync.ts`): toda gravação do `store` marca o caminho; rodada puxa antes de mandar num aparelho novo, semeia uma vez, manda e puxa; recarrega o idioma que mudou
- [x] Painel "Sincronização" em Progresso (status, "Sincronizar agora", token no site)
- [x] Testado ponta a ponta com Postgres 16 local: dois aparelhos, card fundido por reps, 401 sem token, 413 acima de 2 MB, navegador conectando pelo painel
- [x] No magalu: `002_sync.sql` rodada, `IDIOMAS_TOKEN` e PG* no `.env` do app, pm2 reiniciado; `/api/sync` e `/mcp/<token>` respondem (2026-12-03)
- [ ] Caio adiciona o conector personalizado "idiomas" com `https://idiomas.mnrs.com.br/mcp/<token>`; a D-37 já tem `{"server": "idiomas", "tools": ["idiomas_ping", "idiomas_sync"]}`; falta a thread publicadora republicar
- [ ] Primeira semeadura: abrir o Artifact com o conector ligado (ele manda tudo); depois abrir o site e colar o token
- [x] Catálogo de vozes por idioma (`src/data/voices.json`, 3–4 nativas por idioma com prévia grátis) e painel "Voz do <idioma>" em Progresso; escolha em `l-<lang>/voice`, sincronizada (D-79)
- [ ] Caio escolhe a voz de cada idioma que estuda ouvindo as prévias no site (o alemão já vem da D-76)
- [ ] `scripts/audio/generate.mjs` lê a escolha do idioma (pela `/api/sync` com o token do Mac) em vez da voz escrita à mão no manifesto
- [x] TTS com cache no servidor e teto de créditos (D-90, `server/tts.mjs`, `/api/tts`, `src/lib/speech/eleven.ts`; elenco de NPCs do alemão em `voices.json`)
- [ ] Caio grava `ELEVENLABS_API_KEY` no `.env` do magalu (no terminal, nunca no chat) e confere `IDIOMAS_MEDIA_DIR`; `pm2 restart idiomas --update-env`; `/api/tts/status` diz `on: true`
- [ ] Primeira frase ouvida no site com a voz do Alexander e uma fala de morador no mundo 3D
- [ ] Agente de conversa do alemão (pronto-socorro) com webhook que grava eventos
- [ ] Scribe no site para ditado corrigido

## Ciclos de crítica

**Ciclo 1 (a ponte D-73 como sync, contra o uso real).** A primeira ideia era só agendar a ponte. Falha: a ponte lê um "Baixar tudo" que só o Caio gera, o servidor não alcança o claude.ai (D-73), e o site grava em `localStorage`, que a ponte nem vê. Agendar não fecha o ciclo; é preciso que as duas portas falem com o mesmo banco. Daí o `/mcp` como saída de rede do Artifact.

**Ciclo 2 (último que grava vence, contra estudo offline nos dois lados).** Com o estado do card copiado inteiro, estudar o mesmo card no celular pelo site e no Artifact no mesmo dia perde uma das revisões. A regra "mais `reps` vence" escolhe um lado, não soma. Corrigido: a unidade que viaja é o evento de revisão (id idempotente, W01) e o agendamento é recalculado do log no servidor. O schema do ReviewLog não muda (D-35).

**Ciclo 3 (fonte única, contra um aparelho novo).** A primeira versão do cliente mandava o que estava sujo e depois puxava. Num navegador novo, `loadLang` grava o perfil padrão (A0) antes de qualquer rodada, e esse perfil, mais recente, passaria por cima do B2 de verdade no servidor. Corrigido: a rodada de abertura só puxa e roda antes de carregar os idiomas; a semeadura de documentos antigos vai com `t=0`, que perde para o servidor onde não há soma. O teste "aparelho novo puxa antes de mandar" prende isso.

**Ciclo 4 (fusão, contra estudo nos dois lados).** Recalcular o FSRS do log no servidor (ciclo 2) pediria o agendador em dois lugares. Ficou mais simples e sem perda: card fica com quem revisou mais e o outro lado só preenche campo vazio (a revisão perdida continua no log de eventos, que une por id); o dia soma o melhor de cada aparelho. Recalcular do log fica como gatilho se aparecer card com agendamento divergente.

**Ciclo 5 (voz, contra o custo e a consistência).** Gerar áudio no navegador exporia a chave e pagaria a mesma frase a cada toque. Voz escolhida "por cena" muda de timbre entre card e conversa. Corrigido: um registro de vozes por idioma, geração só no servidor, cache por hash e um agente por idioma em vez de um por cenário.

## Marcas

- [INSPIRADO EM: Anki sync, https://github.com/ankitects/anki, AGPL-3.0, só o desenho: revisões como log que se une e o agendamento derivado dele]
- [INSPIRADO EM: Model Context Protocol, https://github.com/modelcontextprotocol/modelcontextprotocol, MIT, transporte Streamable HTTP sem SSE na sonda]
- [INSPIRADO EM: ElevenLabs agents examples, https://github.com/elevenlabs/elevenlabs-examples, MIT, variáveis dinâmicas e webhook de fim de conversa]
- [INSPIRADO EM: simulador-emergencias do Caio (pasta AgenteIvan no Mac), voz em todos os turnos e ditado mãos-livres, para reaproveitar no cenário de pronto-socorro]

## Handoff

- **Arquivos:** `server/mcp.mjs`, `server/sync.mjs`, `server/syncMerge.mjs`, `server/static.mjs`, `db/migrations/002_sync.sql`, `src/lib/sync.ts`, `src/lib/store.ts` (gancho de gravação, `rawSet`/`rawDel`/`idle`), `src/state.tsx` (`startSync` no `boot`, `reloadFrom`), `src/views/SyncPanel.tsx`, `src/lib/voices.ts`, `src/data/voices.json`, `src/views/VoicePicker.tsx`, testes `src/lib/{sync,syncMerge,mcpServer}.test.ts`, esta spec, D-75.
- **Ligar no magalu:** `psql -f db/migrations/002_sync.sql` no banco `idiomas`; no `.env` da raiz do app (fora do git) `IDIOMAS_TOKEN=<32+ caracteres aleatórios>` e `DATABASE_URL=postgres://idiomas@127.0.0.1/idiomas` (ou PGHOST/PGUSER/PGDATABASE, senha no `~/.pgpass`); `pm2 restart idiomas --update-env`.
- **Limite herdado:** `store.list` lê até 1.000 documentos por coleção; a semeadura de um idioma com mais de 1.000 cards manda só os primeiros (os outros sobem quando forem gravados de novo).
- **Testes:** `npm run check`.
- **5 formas de falhar:** (1) conector personalizado não responder dentro do Artifact; (2) Cloudflare bloquear POST do claude.ai como bot; (3) login do conector exigir OAuth que o servidor ainda não tem; (4) dois aparelhos offline por dias divergirem além do que o merge por evento cobre (card apagado num lado e revisado no outro); (5) crédito do ElevenLabs acabar no meio de um lote.
- **3 pontos fracos e mitigação:** (a) sonda aberta na internet → só ping, sem dado; site atrás do Cloudflare Access e progresso só com token; (b) dependência do magalu no ar → o `db` do Artifact continua cache e a fila sobe depois; (c) custo de voz → cache por hash e teto no servidor.
