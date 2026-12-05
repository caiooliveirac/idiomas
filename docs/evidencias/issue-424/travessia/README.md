# #427 / #424 t3 — A encomenda das mirabelas

Evidências de jogo real do Mundo (beta), partindo de saves locais limpos com o caderno alemão ativo, em Chromium headless/WebGL SwiftShader. Não foi preciso abrir Aventura. Sem API/IA/servidor de produção. As capturas são JPGs da página nas dimensões de teste; em software, o script congela temporariamente o quadro real do canvas para obter a captura do compositor, preservando câmera, UI, avatar e estado.

## Jornadas

| Perfil | Ida | Ato francês | Volta | Evidência |
|---|---|---|---|---|
| Celular A1, 390×844 | Estrada | Odile, cinco degraus de ajuda e tradução | Atlas | [JSON](celular-jornada.json) |
| Desktop B1, 1280×800 | Trem (inclui reload no vagão) | Etiqueta antiga → quiosque → armário de Marcel, resposta independente | Estrada | [JSON](desktop-jornada.json) |

As jornadas checam o Run e a bolsa antes/depois de cada transporte (não avançam a história), a localização na recarga, o fecho sem duplicação nem perda dos itens, o favor de Odile na segunda visita, eventos de fala separados por língua e a inexistência de um Run do relógio no save limpo. O contrato puro simula ainda todas as nove combinações de ida/volta e interrupções entre gravações.

## Sequência de capturas

[Sequência móvel (9 quadros)](sequencia-celular.jpg) · [sequência desktop (9 quadros)](sequencia-desktop.jpg). Cada quadro vem da captura individual, na ordem do trajeto.

| Momento | Celular | Desktop |
|---|---|---|
| Gancho discreto em Freiburg | [praça](celular-01-gancho.jpg) · [banca](celular-01-banca.jpg) | [praça](desktop-01-gancho.jpg) · [banca](desktop-01-banca.jpg) |
| Caixote na bolsa | [celular](celular-02-caixote-na-bolsa.jpg) · [motivo da ida no atlas](celular-02-motivo-atlas.jpg) | [desktop](desktop-02-caixote-na-bolsa.jpg) |
| Fronteira | [ida a pé](celular-03-ida-pe-fronteira.jpg) · [chegada a pé](celular-03-ida-pe-chegada.jpg) | [volta a pé](desktop-06-volta-pe-fronteira.jpg) · [chegada a Freiburg](desktop-06-volta-pe-chegada.jpg) |
| Trem | — | [vagão](desktop-03-trem.jpg) · [gare](desktop-03-chegada-gare.jpg) |
| Entrega e pistas | [Odile](celular-05-odile.jpg) · [ajuda 5/5](celular-05-ajuda-5.jpg) · [recebe o pote](celular-05-entrega-pot-de-mirabelles.jpg) | [contratempo](desktop-04-contratempo.jpg) · [Marcel](desktop-05-marcel.jpg) · [B1](desktop-05-desafio-b1.jpg) · [recebe o pote](desktop-05-entrega-pot-de-mirabelles.jpg) |
| Volta motivada pelo atlas | [motivo](celular-06-volta-atlas-atlas.jpg) · [Freiburg](celular-06-volta-atlas.jpg) | — |
| Fecho em Freiburg | [celular](celular-07-fecho-freiburg.jpg) | [desktop](desktop-07-fecho-freiburg.jpg) |
| Nova visita, favor lembrado | [chegada pelo atlas](celular-08-chegada-atlas.jpg) · [Odile](celular-08-odile-lembra.jpg) | [chegada pelo atlas](desktop-08-chegada-atlas.jpg) · [Odile](desktop-08-odile-lembra.jpg) |

## Reproduzir

```sh
npm run dev -- --host 127.0.0.1 --port 5427
# Em outro terminal, Playwright Core e Chromium instalados localmente:
NODE_PATH=/tmp/427-playwright/node_modules PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers \
  PROFILE=celular node scripts/world/travessia-424-e2e.mjs http://127.0.0.1:5427 docs/evidencias/issue-427
# Repetir com PROFILE=desktop; PROFILE=atlas cobre a ida pelo atlas e a volta de trem.
# SHOTS=0 executa os mesmos asserts, sem as capturas.
```

## Verificação

- Testes focados das bases #317/#385 e do atlas: 75 verdes; travessia e #391: 126 verdes; compatibilidade com a #426: 175 testes focados verdes e 23 testes de contrato da nova travessia verdes.
- `npm run check && npm run build`: **verde**, 176 arquivos, 2.236 testes aprovados e 3 ignorados. [Log e tamanhos do build](check-build.txt), incluindo o ajuste de limite de tempo da suíte geométrica de portas (nenhuma asserção removida).

## Limites

A #425 não estava disponível nas refs remotas durante a preparação do palco e a primeira jornada desktop. A banca de Odile e o armário de Marcel são pontos físicos do palco, não fichas/npcs substitutos; usam as referências estáveis `sc-odile`, `sc-marcel`, a consulta canônica de presença/rotina quando o elenco existir e a memória por idioma. O contrato cobre Odile presente/ausente e a recuperação com uma fixture de rotina. A última revisão #424 deve jogar também os corpos efetivos do elenco francês integrado.

Os JSONs registram draw calls e triângulos. Na jornada móvel final, sempre no Leve, os checkpoints em Saint-Claire usam 35–50 draw calls e 26.632–39.176 triângulos; Freiburg, 64–78 calls e 55.529–63.098 triângulos. Amostra parada ao fim, 6,005 s: delta de `renderer.info.render.frame` = 375, média de 62,45 renders/s, intervalo p50 16 ms / p95 23 ms. A prova desktop foi realizada antes da base final da #426 e da atualização do medidor: começou em Alta e passou a Leve, inclui cadência de `requestAnimationFrame`, que **não** equivale aos quadros visíveis do renderizador. Há períodos de navegação bem mais lentos no compositor software. O ambiente não tem GPU física; nenhum número constitui certificação de FPS de aparelho real.
