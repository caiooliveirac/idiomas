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
- [ ] Caio adiciona `https://idiomas.mnrs.com.br/mcp` como conector personalizado e o Artifact chama `idiomas_ping` (espera deploy e a publicação, que é da thread "Trazer textos reais da web")
- [x] Caio aprova a fonte única no Postgres (D-75)
- [ ] Caio escolhe o login do site (mnrs-portal ou Cloudflare Access); até lá, `/api` e as ferramentas de progresso exigem um token do `.env`
- [ ] Migration `002` (revisões, perfil, cursores) e `/api` com login
- [ ] Ferramentas de progresso no `/mcp`, com o mesmo login
- [ ] Fila offline e envio de eventos no Artifact e no site; semear com um "Baixar tudo"
- [ ] `voices.ts` com as vozes escolhidas pelo Caio (3 prévias por idioma, começando pelo alemão)
- [ ] TTS com cache no servidor e teto de créditos
- [ ] Agente de conversa do alemão (pronto-socorro) com webhook que grava eventos
- [ ] Scribe no site para ditado corrigido

## Ciclos de crítica

**Ciclo 1 (a ponte D-73 como sync, contra o uso real).** A primeira ideia era só agendar a ponte. Falha: a ponte lê um "Baixar tudo" que só o Caio gera, o servidor não alcança o claude.ai (D-73), e o site grava em `localStorage`, que a ponte nem vê. Agendar não fecha o ciclo; é preciso que as duas portas falem com o mesmo banco. Daí o `/mcp` como saída de rede do Artifact.

**Ciclo 2 (último que grava vence, contra estudo offline nos dois lados).** Com o estado do card copiado inteiro, estudar o mesmo card no celular pelo site e no Artifact no mesmo dia perde uma das revisões. A regra "mais `reps` vence" escolhe um lado, não soma. Corrigido: a unidade que viaja é o evento de revisão (id idempotente, W01) e o agendamento é recalculado do log no servidor. O schema do ReviewLog não muda (D-35).

**Ciclo 3 (voz, contra o custo e a consistência).** Gerar áudio no navegador exporia a chave e pagaria a mesma frase a cada toque. Voz escolhida "por cena" muda de timbre entre card e conversa. Corrigido: um registro de vozes por idioma, geração só no servidor, cache por hash e um agente por idioma em vez de um por cenário.

## Marcas

- [INSPIRADO EM: Anki sync, https://github.com/ankitects/anki, AGPL-3.0, só o desenho: revisões como log que se une e o agendamento derivado dele]
- [INSPIRADO EM: Model Context Protocol, https://github.com/modelcontextprotocol/modelcontextprotocol, MIT, transporte Streamable HTTP sem SSE na sonda]
- [INSPIRADO EM: ElevenLabs agents examples, https://github.com/elevenlabs/elevenlabs-examples, MIT, variáveis dinâmicas e webhook de fim de conversa]
- [INSPIRADO EM: simulador-emergencias do Caio (pasta AgenteIvan no Mac), voz em todos os turnos e ditado mãos-livres, para reaproveitar no cenário de pronto-socorro]

## Handoff

- **Arquivos:** `server/mcp.mjs`, `server/static.mjs` (rota `/mcp`), `src/lib/mcpServer.test.ts`, esta spec, D-75.
- **Testes:** `npm run check`.
- **5 formas de falhar:** (1) conector personalizado não responder dentro do Artifact; (2) Cloudflare bloquear POST do claude.ai como bot; (3) login do conector exigir OAuth que o servidor ainda não tem; (4) dois aparelhos offline por dias divergirem além do que o merge por evento cobre (card apagado num lado e revisado no outro); (5) crédito do ElevenLabs acabar no meio de um lote.
- **3 pontos fracos e mitigação:** (a) sonda aberta na internet → só ping, sem dado; tudo de progresso nasce com login; (b) dependência do magalu no ar → o `db` do Artifact continua cache e a fila sobe depois; (c) custo de voz → cache por hash e teto no servidor.
