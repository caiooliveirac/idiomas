# Evidências — issue 325 / missão 318 t2

Capturas **reais** do app no Chromium/Playwright, viewport de celular 390 × 844 px, DPR 1, relógio simulado em sábado, 05/12/2026 às 11h30 do relógio local do mundo (fuso Europe/Berlin). A semente é temporária no localStorage de cada contexto do navegador, sem tocar em saves pessoais ou produção. Usada a vista existente Cidade 2.5D (sem GPU, sem medição de FPS). Rede externa bloqueada; a voz do host/sistema indisponível no container confirma a importância do fallback textual. Nenhum LLM ou voz ElevenLabs ao vivo foi necessário.

| Captura | Verificado |
|---|---|
| [01-convite.png](01-convite.png) | Frau Hug no mercado oferece pedido de uma cliente; card de tema não afim fica direto. |
| [02-cena.png](02-cena.png) | Cena de encomenda, pergunta e campo de resposta; **Brot não aparece**. |
| [03-acerto.png](03-acerto.png) | Brot → Bom/Good, Recuperado, pequena consequência. |
| [04-erro.png](04-erro.png) | Kuchen → De novo/Again, forma correta das Brot, sentido e reparo. |
| [05-pista.png](05-pista.png) | 1/3 de contexto, sem gabarito alemão. |
| [06-revisao-direta.png](06-revisao-direta.png) | Depois do acerto/reload só 1 na revisão direta; memória do pedido na aba Pessoas. |
| [07-cards.png](07-cards.png) | Botão Revisar direto abre a tela existente, com 1 agora, hoje 1. |
| [08-dificil.png](08-dificil.png) | Após recarregar a cena com pista, Brot → Difícil/Hard, Compreendido. |
| [09-revelada.png](09-revelada.png) | Terceira pista, aviso que sair não muda o agendamento. |
| [10-procedencia.png](10-procedencia.png) | Toni recorda a caneca real da bolsa, do Weihnachtsmarkt; **Tasse não aparece** no pedido. |
| [11-cena-b1.png](11-cena-b1.png) | Pedido B1, sem glosa da fala em português. |

## Reproduzir

Em um terminal:
```sh
npm run dev -- --host 127.0.0.1 --port 41735 --strictPort
```
Em outro, com Playwright disponível (no container, global):
```sh
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-325/fluxo.cjs
```

O script navega na interface real, abre Aventura → Pessoas, faz as tentativas e verifica os documentos/eventos W01 do storage usado pelo app, incluindo reload após o acerto e após a primeira pista, retorno à aba Cards, erro, Hard, revelação sem concluir e evocação do item. No acerto da semente, o due passou de 04/12/2026 10h30 UTC para 24/12/2026 03h00 UTC, reps de 3 para 4, com exatamente um review. As mesmas notas foram comparadas com `rateCard` direto em Vitest.
