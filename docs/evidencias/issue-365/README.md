# #365 — narrador, cache e SRS: evidências

## Smoke no Diário real (modo 2.5D)

Dois saves independentes com a mesma semente (`captura-365-0`), 05/12/2026 às 10h UTC, alemão A0, um card vencido `zusammen`. O núcleo decidiu a disputa pela sacola no café; o script não alterou roteiro/recompensa nem avançou o grafo por API. O jogador aceitou, abriu a fala, mostrou a tradução, escolheu a proposta de aviso discreto e concluiu pelo botão Continuar.

- **Com sample simulado:** pregeração das 2 ofertas; aceitação usa o cache aprovado. A fala retém a pergunta original, recebe o vencido `zusammen` pelo plano e ganha o foco no objeto, *Ah, die Tasche!* pelo narrador. Glosa PT em ajuda.
- **Sem sample:** zero chamada; mesma cena, `zusammen` presente pelo mecanismo procedural de recuperação, mesmas opções e desfecho.
- Nos dois saves: um turno normal + **um** evento de termo `dir:dir-gl2uwt-2026-12-05-0:termo:zusammen` assistido, `l-de/events`, item do card e nenhum reagendamento. Bolsa €1 + cartão. Reload mantém narrativa/modo/resultado, bolsa e eventos; nenhum erro JS.
- Áudio não avaliado acusticamente: a síntese do sistema foi simulada e recebeu a fala inteira com `lang: 'de-DE'`. Nenhuma chamada externa (inclusive IA); Chromium headless, viewport 1120×950, sem GPU, sem medição de FPS. O indicador visual do modo fica para t7; estas imagens mostram a diferença real do texto na UI preexistente.

| Narrador (simulado) | Bolso (sem IA) |
| --- | --- |
| ![fala com narrador](01-narrador.png) | ![fala procedural](02-bolso.png) |

![desfecho canônico com adorno narrativo e prêmio autoral](03-desfecho.png)

Asserções e eventos: [resultado.json](resultado.json).

### Reproduzir localmente

```bash
npm run dev -- --host 127.0.0.1 --port 5195 --strictPort
# Em outro terminal:
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-365/captura.py
```

O script usa apenas o servidor local. O mock substitui a capacidade `sample`, não `askJSON`, o gate ou a persistência; simula também a entrega ao sintetizador do navegador. As duas execuções deram `PASS narrador captura-365-0` e `PASS bolso captura-365-0`. Capturas com ~103–122 KiB.

## Testes automatizados

```bash
npx vitest run src/lib/rpg/diretor --reporter=verbose --maxWorkers=1
```

**45 testes em 3 arquivos, verdes** (17 preexistentes + 28 novos). O teste novo usa stub de `askJSON` e o store/log W01 reais com localStorage em memória. Além da diferença em 2 sementes mantendo grafo/fatos/prêmios, verifica 15 adulterações rejeitadas, recuperação exata de IDs da origem, limite/contexto CEFR, respeito à agenda de vencidos, recarga sem IA, cota concorrente e virada de dia, fallback por indisponibilidade, resposta tardia, evidência assistida/independente e dedup entre dois passos/replay. Proteções estruturais e semânticas (molduras fechadas), não aferição de qualidade linguística de modelo real.

Spec: [W24-narrador-diretor.md](../../specs/W24-narrador-diretor.md).

## Verificação completa final

```bash
VITEST_MAX_WORKERS=1 npm run check -- --testTimeout=30000 && npm run build
```

**Exit 0** — TypeScript, lint, 136 arquivos de teste, **1581 testes aprovados e 3 ignorados preexistentes**, build singlefile, SW e Artifact. `dist/artifact.html` = 9.466.189 bytes (abaixo de 16 MB). [Saída da verificação](verificacao.txt). Não houve publicação.

A primeira rodada de `npm run check && npm run build` com 1 worker atingiu timeout preexistente de 5 s em `relogio.test.ts` e apontou a marcação dos ciclos da nova spec. Corrigi a marcação, `specs.test.ts` passou 28/28; `relogio.test.ts` isolado passou 10/10. A repetição com 5 s atingiu o teste pesado preexistente de `stories.test.ts` (6,7 s); a mesma validação voltou a exceder o limite no grupo focal sob carga. A verificação final aumentou **apenas** o timeout na CLI para 30 s, sem mudar configuração, testes preexistentes ou pular asserts. O orquestrador ainda roda o check padrão na integração.
