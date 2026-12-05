# #368 — Jogar a aventura inteira e lapidar o reencontro

Missão #318 · r2t5. **Capturas do app real**, não protótipos. Antes: base `7fbde71` (#367, r2t4); depois: implementação `3d55d47`. Chromium/Playwright local, Cidade 2.5D, A1 em 390 × 844 (toque/emulação) e B1 em 1000 × 850, DPR 1, Europe/Berlin. Perfis limpos; só configuração inicial, relógio simulado e a carta francesa de controle do roteiro #357. Sem seeding de quest, item, Casa, carta DE ou vencimento; aquisição, inspeção, primeira revisão, espera e reencontro feitos nas telas. Rede externa bloqueada e API local indisponível; o texto funciona mesmo sem voz/LLM. Sem GPU física, sem teste de FPS.

## O que mudou ao jogar

Antes, Sommer perguntava genericamente pela visita e fazia o jogador escolher uma frase sobre a posse da peça (inclusive uma opção desabilitada para a peça que não tinha). A cena seguinte duplicava a pergunta; o erro aparecia como uma tela vermelha de avaliação. A Casa podia terminar a história com um teste de múltipla escolha sobre a origem da lembrança. Depois, a própria saudação sabe a escolha, o tempo **desde aquele gesto registrado** e a rota da foto ou da lanterna. Há uma ação simples para puxar a cadeira. Sommer fala a correção em alemão; os dados de revisão seguem acessíveis em `Registro da revisão`, recolhido por padrão. A foto é a pista visual, a resposta não aparece antes da tentativa. A origem tem prosa e data, não apenas uma ficha de catálogo. O bilhete fica na mesa de casa, e as visitas de Sommer ou Toni comentam a peça que efetivamente está à vista.

## Comparações

| Cena | Antes | Depois |
|---|---|---|
| A1 · primeira porta | [PNG](antes/good-porta.png) | [PNG](depois/good-porta.png) |
| A1 · escolha da luz | [PNG](antes/good-escolha.png) | [PNG](depois/good-escolha.png) |
| A1 · ficha da lanterna | [PNG](antes/01-ficha-lanterna-a1.png) | [PNG](depois/01-ficha-lanterna-a1.png) |
| A1 · guardar termo opt-in | [PNG](antes/02-termo-adicionado.png) | [PNG](depois/02-termo-adicionado.png) |
| A1 · chegada após sete dias | [PNG](antes/good-chegada.png) | [PNG](depois/good-chegada.png) |
| A1 · pergunta antes da tentativa | [PNG](antes/03-reencontro-antes.png) | [PNG](depois/03-reencontro-antes.png) |
| A1 · produção correta (Good) | [PNG](antes/04-reencontro-acerto.png) | [PNG](depois/04-reencontro-acerto.png) |
| A1 · erro recuperável (Again) | [PNG](antes/10-reencontro-erro.png) | [PNG](depois/10-reencontro-erro.png) |
| A1 · reconhecimento (Hard) | [PNG](antes/14-reconhecimento.png) | [PNG](depois/14-reconhecimento.png) |
| A1 · só acompanhar | [PNG](antes/12-exposicao-passiva.png) | [PNG](depois/12-exposicao-passiva.png) |
| A1 · sem vencimento | [PNG](antes/13-fallback-sem-vencimento.png) | [PNG](depois/13-fallback-sem-vencimento.png) |
| A1 · segredo | [PNG](antes/good-segredo.png) | [PNG](depois/good-segredo.png) |
| A1 · Casa (após estrela) | [PNG](antes/good-casa.png) | [PNG](depois/good-casa.png) |
| A1 · estante e origem | [PNG](antes/05-estante.png) | [PNG](depois/05-estante.png) |
| B1 · primeira porta | [PNG](antes/hard-porta.png) | [PNG](depois/hard-porta.png) |
| B1 · escolha da foto | [PNG](antes/hard-escolha.png) | [PNG](depois/hard-escolha.png) |
| B1 · ficha da foto | [PNG](antes/08-ficha-foto-b1.png) | [PNG](depois/08-ficha-foto-b1.png) |
| B1 · chegada (depois: 32 dias reais, dois jogados) | [PNG](antes/hard-chegada.png) | [PNG](depois/hard-chegada.png) |
| B1 · pista da foto | [PNG](antes/09-pista.png) | [PNG](depois/09-pista.png) |
| B1 · resposta com pista (Hard) | [PNG](antes/11-reencontro-hard.png) | [PNG](depois/11-reencontro-hard.png) |
| B1 · carta e escolha de continuar | [PNG](antes/hard-segredo.png) | [PNG](depois/hard-segredo.png) |
| B1 · memória de Sommer em Pessoas | [PNG](antes/hard-pessoas.png) | [PNG](depois/hard-pessoas.png) |
| B1 · Casa (após estrela em reprise) | [PNG](antes/hard-casa.png) | [PNG](depois/hard-casa.png) |

A comparação B1 muda deliberadamente o relógio da chegada: antes a espera segue o primeiro vencimento (sete dias), depois o jogador volta após um mês e **ainda** precisa de mais um dia jogado. A diferença de intervalo afeta o agendamento normal de Hard; não é mudança na avaliação.

**Erro A1: antes → depois** (a nota continua no mesmo FSRS, mas a ação que importa é ouvir Sommer e seguir a carta).

![Antes, recibo de avaliação](antes/10-reencontro-erro.png)
![Depois, Sommer confere a anotação com você](depois/10-reencontro-erro.png)

**Consequências novas, A1 e B1:**

- [Bilhete na Casa A1](depois/good-bilhete.png), [Sommer diante da lanterna](depois/good-visita.png), [memória em Pessoas](depois/good-pessoas.png).
- [Bilhete e visita B1](depois/hard-bilhete.png), [foto à vista](depois/hard-visita.png).
- [História sem estudo, após reload](depois/quiet-sem-estudo.png): não seleciona termos, não dá nota, não propõe hipótese, não precisa ficar para o chá ou passar no Mercado de Natal; leva o mesmo bilhete.

**Mesmo card:** [Cards depois da nota A1](depois/06-cards-agenda.png), [estabilidade no próximo vencimento](depois/07-cards-estabilidade.png).

## Reprodução e verificação

```sh
npm run dev -- --host 127.0.0.1 --port 41737 --strictPort
PLAYTEST_368=1 EVIDENCIAS=docs/evidencias/issue-368/depois \
  PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/rpg/lanterna-e2e.mjs
# Para executar apenas um caso, acrescente good, again, hard, recognition,
# passive, future, new, direct ou quiet ao comando.
```

O roteiro #357 foi preservado e adaptado aos rótulos novos; as asserções do card, evento, FSRS, fonte, modalidade, isolamento, dedupe e reload permanecem. `PLAYTEST_368=1` adiciona cenas de comparação, ausência longa B1, visita/bilhete sem avaliação e rota `quiet`. Para repetir o antes, executar a versão da aplicação em `7fbde71` e o roteiro desta issue com `ANTES_368=1` e diretório de evidência separado.

- [Log antes](antes.txt): oito cenários da #357 aprovados.
- [Log depois](depois.txt): oito cenários da #357 + rota sem estudo.
- [Check e build](check-build.txt): verificação final da rodada de correção com `npm run check && npm run build`, sem limitar workers: 126 arquivos, **1.547 testes aprovados**, 3 pulados; build local concluído (Artifact 8.844 KB).
- [Diagnóstico por história](check-stories.txt): 53 testes aprovados. O antigo caso único somava 48 explorações completas do grafo no mesmo timeout de 5 s; a quest `feira-relogio` consumiu 2,99 s (A0) e 3,28 s (B1) isoladamente, enquanto cada caso da lanterna levou 1–8 ms. O teste de contrato em `stories.test.ts` passou a ter um caso por quest/nível, com limite de 15 s apenas para essas explorações. São as mesmas 48 validações e asserções, agora separadas (+47 casos no total); nenhuma mudança no validador, grafo, regra pedagógica, configuração global ou testes da t4.
- Histórico: [primeiro timeout](check-timeout.txt) e [check/build anterior com um worker](check-build-serial.txt), ambos da rodada de implementação. O orquestrador voltou a encontrar o timeout no comando padrão, agora corrigido. As capturas e jogadas anteriores continuam válidas: esta correção só altera o teste de contrato.
- [Fio criativo](../../missoes/issue-318/fio-criativo.md).

## Correção da revisão — gravação pendente da carta

O achado 4809686485 procede: `flushDelayed()` enfileira o progresso, mas não espera a confirmação da escrita. A Casa podia ler o nó `anotacao` anterior e ocultar o bilhete e a fala de Sommer até a próxima visita. A Aventura agora passa o run do capítulo II que já mantém em memória, mesmo se o jogador tiver aberto outra história. Sem esse cache (janela reaberta, reload), a Casa espera `idle()` depois do flush e só desenha o bilhete/visitas quando tem o estado lido.

```sh
npm run dev -- --host 127.0.0.1 --port 41738 --strictPort
DB_LENTO_368=1 PLAYTEST_368=1 EVIDENCIAS=docs/evidencias/issue-368/revisao-db \
  APP_URL=http://127.0.0.1:41738 PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers \
  node scripts/rpg/lanterna-e2e.mjs quiet
```

O teste joga os capítulos sem semear progresso. Em `anotacao`, simula apenas o transporte assíncrono do banco: a escrita do nó `segredo` fica suspensa, as leituras seguem funcionando e ainda retornam o nó anterior. O roteiro falhava na espera pelo bilhete antes da correção e passou depois dela. Confere que bilhete e comentário aparecem com o save antigo ainda no armazenamento, permanecem ao trocar de história e, ao fechar/reabrir a Aventura, aparecem após a confirmação da escrita sem trocar de aba. Termina a história e verifica o bilhete também após reload, sem reviews.

![Bilhete e visita enquanto a escrita ainda está pendente](revisao-db/bilhete-db-pendente.png)

- [Falha reproduzida](revisao-db/antes.txt) · [regressão aprovada](revisao-db/depois.txt) · [reload](revisao-db/quiet-sem-estudo.png).
- [Testes direcionados](revisao-db/testes.txt): 18 aprovados (`lanternaVida.test.ts`, `casa.test.ts`).
- [Repetição A1 Good e B1 Hard](revisao-db/a1-b1.txt): ambos os caminhos concluídos no app, com uma única nota NPC e os mesmos valores de due/S/reps da lapidação. Capturas originais preservadas.
- [Check e build após a correção](revisao-db/check-build.txt): `npm run check && npm run build` verde, sem limitar workers; 126 arquivos de teste, 1.547 testes aprovados, 3 pulados. Artifact local de 8.844 KB, sem publicação.

O teste de latência é local, sem acesso à infraestrutura hospedada, sem simular falhas definitivas de gravação ou mudar o store.

Sem modificação de FSRS, adaptador, avaliação, registro de nota, runtime ou testes da t4. A cena ainda passa pela tentativa existente, com o mesmo fechamento e rotas `lembrou`/`anotacao`. O bilhete deriva do progresso do capítulo, e a visita usa a Casa existente; nenhuma recompensa/nota adicional.
