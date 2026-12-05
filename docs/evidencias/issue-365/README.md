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

## Verificação completa anterior (rodada de correção de timeouts)

A verificação anterior havia passado com `--testTimeout=30000` via CLI, mas o comando padrão voltou a falhar no teste agregado de `stories.test.ts`. A reprodução focal com o timeout padrão confirmou o problema: 8,497 s para validar todos os grafos/níveis, acima de 5 s. O teste de `relogio.test.ts` também já havia excedido esse limite em uma rodada anterior.

O commit `2054d07` concede 30 s **somente aos dois testes exaustivos**, mantendo todos os grafos, níveis, cenários e asserções. Sem mudança no validador, na configuração global, no script de check ou nos arquivos protegidos.

```bash
npx vitest run src/lib/rpg/stories.test.ts src/lib/rpg/relogio.test.ts --reporter=verbose --maxWorkers=1
npm run check && npm run build
```

- Focal após a correção: 2 arquivos, **16/16 testes aprovados**. As validações exaustivas duraram 9,653 s e 3,817 s, respectivamente.
- Verificação padrão, sem flags de timeout ou de workers: **exit 0** — TypeScript, lint, 136 arquivos de teste, **1581 testes aprovados e 3 ignorados preexistentes**, zero falhas. Vitest em 112,88 s; build singlefile, SW e Artifact concluídos. `dist/artifact.html` = 9.466.189 bytes (abaixo de 16 MB). [Saída da verificação](verificacao.txt). Não houve publicação.

Histórico: nas tentativas da entrega inicial, a carga compartilhada provocou timeouts nos mesmos testes pesados. A primeira também apontou a marcação dos ciclos na nova spec; corrigida, `specs.test.ts` passou 28/28. Nesta rodada não foi preciso ampliar o timeout de toda a suíte.


## Verificação após o merge local da missão (t5 + t6)

O merge de `mission/342` na branch da t6 trouxe a entrega de mistérios históricos e Almanaque (commit `cd7b68e`). O único conflito textual era `stories.test.ts`: preservados o particionamento por história/faixa da t5 e a tolerância local de 30 s da t6, sem eliminar grafos ou asserções. Os contratos aditivos de origem dinâmica, escrita guiada e dias jogados foram preservados junto do narrador, cache e eventos contextuais.

O gate narrativo e a recuperação situada de vocabulário agora mantêm literais também as fontes classificadas ouvidas (fato, tradição, lenda, hipótese) e a escrita guiada, além dos documentos lidos. Quatro testes novos, usando as famílias reais da t5 com `askJSON` simulado, verificam IDs da origem, integridade de fala/glosa e gabarito, recusa de adornos sobre fontes e escrita, aplicação de resposta válida e recarga do snapshot.

- Focal após a resolução do conflito: `npx vitest run src/lib/rpg/diretor src/lib/rpg/stories.test.ts src/lib/rpg/relogio.test.ts --reporter=dot --maxWorkers=1` — 7 arquivos, 144 testes aprovados.
- Focal do narrador com os quatro casos de integração: `npx vitest run src/lib/rpg/diretor/narrador.test.ts --reporter=verbose --maxWorkers=1` — 32 testes aprovados.
- **Verificação final integrada:** `npm run check && npm run build` — exit 0, TypeScript e lint verdes, **138 arquivos, 1669 testes aprovados, 3 ignorados preexistentes**; Vitest em 152,24 s; build local singlefile, vendor, SW e Artifact concluídos. `dist/artifact.html` = 9.528.440 bytes, abaixo de 16 MB. [Log do merge](verificacao-merge.txt).

As capturas e o relatório JSON acima são do playtest anterior à integração da t5; esta rodada acrescenta a evidência automatizada na árvore integrada e não refaz o playtest de navegador. As telas e famílias da t5 foram incorporadas pelo merge, sem reedição nesta parte; o diff em relação ao pai da missão não toca as áreas protegidas. Nada publicado, nenhum push, PR ou merge em main.
