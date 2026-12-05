# Evidências de QA e revisão adversarial — issue #380 (r2t6 da missão #318)

Script reproduzível: [qa-380.mjs](qa-380.mjs).
Ambiente: Chromium headless via Playwright (`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`), sem GPU (WebGL por software), sem microfone físico, sem serviço ElevenLabs/LLM externo e sem vozes de sistema instaladas.

## Como reproduzir

Com o servidor Vite local rodando (por exemplo em `http://127.0.0.1:41740`):

```bash
npm run dev -- --host 127.0.0.1 --port 41740 --strictPort
APP_URL=http://127.0.0.1:41740 PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-380/qa-380.mjs
APP_URL=http://127.0.0.1:41740 PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers PLAYTEST_368=1 node scripts/rpg/lanterna-e2e.mjs
```

## Cenários executados em `qa-380.mjs`

| Cenário | O que valida na interface real | Captura |
| --- | --- | --- |
| **C1 — Duas abas simultâneas na Lanterna + auditoria DOM/TTS** | Abre o reencontro `lanterna-2/pergunta` em duas abas reais do mesmo perfil; pede a foto, dispara os botões de áudio e audita `innerText`, `outerHTML`, todos os atributos HTML, `speechSynthesis.speak` e chamadas `/api/tts` garantindo zero vazamento de `"Ein Platz ist frei"` antes da tentativa. Depois submete simultaneamente nas duas abas (Aba 1 errando com `"Guten Abend"`, Aba 2 acertando com `"Ein Platz ist frei"`), confirmando exatamente **1** evento `review` (`src: 'rpg-npc'`), `reps: 2` e `day.reviews: 1`. | [01-lanterna-auditoria-sem-vazamento.png](01-lanterna-auditoria-sem-vazamento.png) · [02-duas-abas-nota-unica.png](02-duas-abas-nota-unica.png) |
| **C2 — Fluxo completo Bolsa -> Cards -> Toni Wehrle (`Pfand`) + consulta à ficha** | Jogador ganha € 8 em tarefas da Cidade, compra a caneca única `tasse` no Weihnachtsmarkt, inspeciona a ficha, salva o termo `Pfand` para revisão, faz a primeira revisão voluntária em Cards, vence o card para o dia seguinte e abre o encontro com Toni Wehrle em `Pessoas`. Valida que a fala `<p lang="de">` está em alemão puro (sem a glosa PT que vazava antes de `b871230`), visita a Bolsa para consultar `die Glühweintasse` durante a tentativa e confirma que responder `"Pfand"` registra **De novo · Again (1)** com `consultouFonte: true` e cabeçalho **Fonte consultada**. | [03-toni-pfand-alemao-puro.png](03-toni-pfand-alemao-puro.png) · [04-pfand-consultou-fonte-again.png](04-pfand-consultou-fonte-again.png) |
| **C3 — Corrida `Cards × Pessoas` em duas abas + isolamento `de`/`fr`** | Abre o mesmo card vencido (`Brot`) em `Pessoas` (Aba A, Frau Hug) e em `Cards` (Aba B), mantendo um homógrafo de controle em `l-fr/cards`. Aba B conclui em `Cards` enquanto Aba A tenta responder em seguida: o runtime bloqueia a segunda nota via recibo/log (`jaRevisadoNoLog`), emite exatamente **1** evento de revisão em `de` (`src: 'cards'`), deixa o card francês e `l-fr/events` intocados e evidencia o ponto menor aberto do contador `"1 na revisão direta"` até recarregar a aba. | [05-corrida-cards-npc-sem-duplicar.png](05-corrida-cards-npc-sem-duplicar.png) |

## Comparação com capturas anteriores da missão #318

Confrontando o fluxo jogado com `docs/evidencias/issue-318/r2t5/`, `docs/evidencias/issue-318/t2/`, `docs/evidencias/issue-324/`, `docs/evidencias/issue-325/`, `docs/evidencias/issue-357/` e `docs/evidencias/issue-368/`:

- O visual e o ritmo narrativo da *Lanterna da segunda cadeira* (especialmente `RespostaSommer` e o reencontro no Diário) correspondem às capturas de `r2t5` / `issue-368/depois`.
- As capturas anteriores não haviam exercitado o percurso de um **termo novo salvo pela ficha da Bolsa** até um encontro genérico em `Pessoas` (como `Pfand` com Toni Wehrle), motivo pelo qual o bug de glosa em português dentro de `card.de` e a ausência de `consultouFonte` em encontros genéricos não tinham aparecido antes.
- As capturas `02` e `04` também tornam visível o comportamento de toast repetitivo `"A voz do sistema falhou (synthesis-failed)."` quando `Encontro.tsx` dispara síntese de fala em ambiente sem vozes locais.

## Capturas

![Auditoria da Lanterna sem vazamento no DOM ou TTS](01-lanterna-auditoria-sem-vazamento.png)

![Duas abas simultâneas na Lanterna com nota única](02-duas-abas-nota-unica.png)

![Toni Wehrle pedindo Pfand em alemão puro](03-toni-pfand-alemao-puro.png)

![Consulta à ficha durante o encontro gera Fonte consultada e Again](04-pfand-consultou-fonte-again.png)

![Corrida Cards x Pessoas em duas abas sem duplicar nota](05-corrida-cards-npc-sem-duplicar.png)
