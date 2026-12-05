# Evidências — Vida dos moradores na Aventura (#385 / #389 / revisão #413)

Capturas geradas por [scripts/rpg/shot_385_aventura.mjs](../../../../scripts/rpg/shot_385_aventura.mjs) com Playwright (Chromium 159) nos perfis desktop (`1280×720`) e celular (`390×760`), mais validação automática em [verificacao.json](verificacao.json).

## Desktop (`1280×720`)
- [Aba Cidade de manhã (09h00, 9 pessoas na Münsterplatz)](desktop-cidade-manha.jpg)
- [Aba Cidade à noite (20h30, 3 pessoas diferentes na Münsterplatz)](desktop-cidade-noite.jpg)
- [Ficha do morador (Frau Yilmaz: profissão, objetivos, relações, agenda)](desktop-ficha.jpg)
- [Ficha após recarregar a página mostrando a memória (nome, favor e item)](desktop-ficha-memoria.jpg)
- [Conversa antes de se apresentar (saudação pergunta o nome)](desktop-conversa-antes.jpg)
- [Conversa depois de recarregar a página (usa o nome e comenta o item)](desktop-conversa-depois-reload.jpg)

## Celular (`390×760`)
- [Aba Cidade de manhã](celular-cidade-manha.jpg)
- [Aba Cidade à noite](celular-cidade-noite.jpg)
- [Ficha do morador](celular-ficha.jpg)
- [Ficha após recarregar com memória](celular-ficha-memoria.jpg)
- [Conversa antes](celular-conversa-antes.jpg)
- [Conversa depois de recarregar](celular-conversa-depois-reload.jpg)

## Revisão #413 — teste adicional no mesmo save

O relógio do aparelho é fixado pelo Playwright em um sábado para reproduzir feira e ronda noturna, mas o avanço vem dos controles reais da UI. Após esperar até 20h30, o jogador fala com Herr Ruf, apresenta-se, conversa, ajuda, entrega o último item da bolsa e recarrega sem espera de debounce. A ficha e a saudação lembram os fatos; no Mundo beta do mesmo perfil o morador também reconhece Helena. Ver [verificação automatizada e texto real do balão do Mundo](verificacao.json) e capturas da revisão:

- [Desktop: ficha à noite após reload](../../issue-413/desktop-noite-ficha-reload.jpg).
- [Celular: ficha à noite após reload](../../issue-413/celular-noite-ficha-reload.jpg).
- [Praça no Mundo manhã/noite e medição Leve](../mundo/medicao.json).

### Regressão de idiomas sem elenco

O roteiro `SHOT_ONLY=gates` verifica em francês e japonês a reentrada com uma visita salva na semana anterior: o resumo "Desde a sua última visita" aparece, a data real (05/12/2026) e os avisos são gravados e o relógio simulado não aparece. O teste também mantém a verificação de carga lenta/retentativa dos saves alemães. Os resultados estão no mesmo [JSON](verificacao.json).
