# Evidências — #347, cultura de Freiburg

Capturas do aplicativo real em Chromium headless, modo Cidade 2.5D (sem GPU necessária), 1100×950, perfil alemão A2, relógio local simulado em UTC. A mesma sessão de armazenamento local é usada nos dois dias, com reabertura das abas.

## 05/12/2026, 10h30 — Advento

![Cidade no Advento](advento-2026-12-05.png)

- `fato-fr-advento-madeira` — Tradição.
- `fato-fr-advento-biscoitos` — Fato documentado.
- Os links apontam ao organizador do Weihnachtsmarkt. O perfil A2 mostra a glosa imediatamente.

## 08/02/2027, 10h30 — Fasnet

![Cidade na Fasnet](fasnet-2027-02-08.png)

- `fato-fr-fasnet-associacao` — Fato documentado, pertinente à Fasnet pela janela móvel do calendário.
- `fato-fr-markt-semana` — Fato documentado, pertinente às pessoas na feira da Münsterplatz.
- Nenhum ID repetido do Advento. Ao reabrir, os IDs permanecem os mesmos. As quatro entradas ficam em `rpg/cultura/vistos`.
- Reabertura da manhã da Fasnet para a janela mostrar os dois cartões completos (as novidades da primeira visita já foram vistas).

Dados de verificação: [resultado.json](resultado.json). O teste clicou numa palavra alemã e abriu o WordSheet; clicou em Ouvir e verificou que a frase chegou ao mecanismo de síntese de fala com idioma de-DE (síntese simulada, sem depender de voz instalada no Chromium ou de provedor externo). Não houve erros JS. Não foi aferida qualidade de áudio real.

## Reprodução

Em dois terminais, com Playwright e Chromium disponíveis:

```sh
npm run dev -- --host 127.0.0.1 --port 4175 --strictPort
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/rpg/capturas-cultura.mjs
```

A prova usa a navegação existente (Jogar → Aventura → Cidade), e não um mock da tela. O script usa `PLAYWRIGHT_ROOT` (padrão `/usr/lib/node_modules/playwright`) para a instalação externa ao repo; apenas URLs do dev server local são permitidas. Nenhum serviço de produção foi acessado.
