# Evidências · #357 / missão #318 r2t4

Capturas **do app real**, Chromium/Playwright, Cidade 2.5D existente, perfis A1 (390 × 844) e B1 (1000 × 850), relógio simulado em Europe/Berlin. Sem pré-carregar a quest, a peça, a carta alemã, seu vencimento ou a estante. Apenas o perfil inicial, modo 2D e uma carta francesa de controle (mesmos id e lema para verificar o isolamento) são fixtures. Todas as chamadas externas foram bloqueadas e as APIs locais simuladas indisponíveis, sem serviços pagos, dados pessoais, publicação ou acesso ao servidor real. Sem GPU e sem alegação de FPS.

## Reproduzir

```sh
npm run dev -- --host 127.0.0.1 --port 41737 --strictPort
# Em outro terminal:
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/rpg/lanterna-e2e.mjs
npx vitest run src/lib/rpg/revisao/lanterna-e2e.test.ts
```

O roteiro [lanterna-e2e.mjs](../../../scripts/rpg/lanterna-e2e.mjs) também aceita um caso isolado (`good`, `again`, `hard`, `recognition`, `passive`, `future`, `new`, `direct`) e `APP_URL` loopback / `EVIDENCIAS` opcional. [Saída da execução](execucao.txt) e [check/build](check-build.txt).

As datas são simuladas: o card nasce `new` sem due/S/D, toma uma primeira nota explícita no baralho e vence na data que **o FSRS real retorna**, sem edição de save. Um dia jogado em 06/12 e outro na data efetiva do vencimento ou 07/12 (casos futuro/novo). O fluxo concluído recarrega a página e compara os documentos do card, item, procedência, histórico e estante. Há cliques duplos reais no DOM na aquisição, opt-in e resposta.

## Resultados de agenda observados

Nos casos vencidos, primeira revisão explícita em 05/12/2026; card com `due=2026-12-12T03:00:00Z`, `S=8.2956`, `reps=1`. Cada contexto de navegador é independente.

| Cena | Nota NPC | due depois (UTC) | S depois | reps antes → depois |
|---|---:|---|---:|---|
| Produção sem pista (variante aceita) | Good 3 | 2027-01-17 03:00 | 36.05646792 | 1 → 2 |
| Erro | Again 1 | 2026-12-12 11:10 | 1.36871808 | 1 → 2 |
| Pista da fotografia | Hard 2 | 2027-01-04 03:00 | 24.99098597 | 1 → 2 |
| Reconhecimento do sentido (não produção) | Hard 2 | 2027-01-04 03:00 | 24.99098597 | 1 → 2 |
| Só acompanhar a conversa | nenhuma | intacto | intacto | 1 → 1 |
| Card ainda futuro | nenhuma | intacto | intacto | 1 → 1 |
| Card novo, sem nota inicial | nenhuma | ausente | ausente | 0 → 0 |
| Revisar direto durante a conversa | nenhuma | calculado por Cards | calculado por Cards | 1 → 2 (direta) |

O teste Vitest compara o estado efetivo com `schedule` real e `schedOpts` nas mesmas condições e restaura o recibo pelo log W01; o navegador compara o `rv.before/after` do único evento com os documentos salvos e verifica que o reload não altera nada. A anotação e o segredo existem para todas as rotas. O id de nota é `npc-review:de:cmxa9tw000:1797044400000` nos quatro contextos independentes; nenhum dup dentro de cada contexto.

## Capturas

| Arquivo | O que mostra |
|---|---|
| [01-ficha-lanterna-a1.png](01-ficha-lanterna-a1.png) | Ficha, nome/descrição A1, botão de áudio, posse protegida, procedência |
| [02-termo-adicionado.png](02-termo-adicionado.png) | Glosas sob demanda, fonte da gravação, card guardado, dedupe |
| [03-reencontro-antes.png](03-reencontro-antes.png) | Fala escrita, sem gabarito, campo aberto e saídas |
| [04-reencontro-acerto.png](04-reencontro-acerto.png) | Variante aceita, Good, referência só depois da tentativa e consequência |
| [05-estante.png](05-estante.png) | Lanterna + estrela, datas, oficina, quest e evento, após reload |
| [06-cards-agenda.png](06-cards-agenda.png) | Mesmo card, próxima revisão no baralho |
| [07-cards-estabilidade.png](07-cards-estabilidade.png) | Em seu próximo due, estabilidade do card após Good, sem nova nota |
| [08-ficha-foto-b1.png](08-ficha-foto-b1.png) | Outra escolha, ficha B1 e origem |
| [09-pista.png](09-pista.png) | Pista escrita da fotografia, sem resposta |
| [10-reencontro-erro.png](10-reencontro-erro.png) | Again e consulta à anotação, sem travar |
| [11-reencontro-hard.png](11-reencontro-hard.png) | Pista persistida após reload, Hard |
| [12-exposicao-passiva.png](12-exposicao-passiva.png) | Saída sem avaliação, mantendo a carta vencida |
| [13-fallback-sem-vencimento.png](13-fallback-sem-vencimento.png) | Conversa do pack quando não cabe revisão |
| [14-reconhecimento.png](14-reconhecimento.png) | Hard sem atribuir produção ao reconhecimento semântico |

As seis principais (incluindo o estado em Cards) também estão em [issue-318/r2t4](../issue-318/r2t4/README.md). Todos os PNGs têm menos de 500 KB.
