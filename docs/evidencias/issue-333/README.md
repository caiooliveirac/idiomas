# #333 — Diário jogado de ponta a ponta

Capturas da janela **Jogar → Aventura → Diário**, no app real servido pelo Vite local. Sem página de demonstração, mock de componente, injeção de Run/Inventory ou API de produção. A vista escolhida é a 2.5D que abre a mesma janela da Aventura (a integração com Mundo beta é t4/t5); Chromium headless, 1380×1050, sem GPU e sem medições de FPS. A única configuração prévia é o nível dos idiomas, alemão como caderno atual e vista 2.5D. Requisições externas bloqueadas, voz do sistema indisponível neste ambiente: escutas feitas com texto e/ou tradução, portanto assistidas. Nenhuma gravação de voz real é reivindicada.

## Reprodução

```sh
npm run dev -- --host 127.0.0.1 --port 4333 --strictPort
# outro terminal (Playwright instalado no ambiente da missão):
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-333/roteiro.cjs
```

O [roteiro](roteiro.cjs) usa duas partidas novas, começando sem relógio, canhoto, carta ou euros. Clica as ações reais, lê a fala, seleciona a resposta e continua. Confere as condições do calendário, a escolha sem gabarito, estados persistidos, inventário sem duplicatas, procedência em ambas as regiões, evidências separadas por idioma, memórias e reabertura. O relógio de jogo é fixado em **5/12/2026**:

- **A1 (falas A0), 22h:** ambas as entradas de feira fechadas. Lê a cópia no escaninho externo, sem esperar; volta com a peça emprestada, que fica na vitrine. Abre Pessoas e recarrega a página para confirmar a consequência.
- **B1, 11h:** ambas as entradas disponíveis. Passa pelo Weihnachtsmarkt, entra na sala de leitura, segue o registro e explora o álbum da biblioteca. Devolve a peça a Lucie; a vitrine em Freiburg recebe a foto de Hanna. Avança por dois dias **jogados** abrindo o app em novas datas; no primeiro não há convite, no segundo chega o postal, obtido pelo vínculo sem criar item fora do catálogo.

O log [execucao.txt](execucao.txt) registra os desfechos, flags, objetos, tipos de evidência e capítulo do postal. O percurso automatizado mede funcionamento e não tempo de leitura/reflexão de uma pessoa; a estimativa de 10–20 minutos é para a aventura conversada, com escuta, traduções e exploração opcionais, a aferir no playtest humano de direção (t6).

## Capturas da execução

- Chegada: [01 · gancho](01-chegada-a0.png), [02 · anúncio com glosa](02-anuncio-a0.png), [03 · história na oficina](03-sommer-a0.png).
- Porta: [04 · fechada e rota externa](04-porta-fechada.png), [11 · aberta](11-porta-aberta-b1.png), [11b · dentro da sala](11b-sala-de-leitura-b1.png).
- Viajar e conversar: [05 · painel de ida](05-ida-a0.png), [06 · pedir licença em francês](06-pedir-licenca-fr-a0.png), [07 · carta A0](07-carta-a0.png), [12 · segredo do álbum B1](12-segredo-b1.png), [13 · carta B1](13-carta-b1.png).
- Escolha e reencontro: [08 · escolha A0](08-escolha-final-a0.png), [09 · final vitrine](09-final-vitrine.png), [10 · memória do empréstimo](10-memoria-vitrine.png); [14 · escolha B1](14-escolha-final-b1.png), [15 · reencontro familiar](15-reencontro-familia.png), [16 · final família](16-final-familia.png), [17 · memória da devolução](17-memoria-familia.png).
- Voltar por afeto: [18 · convite do postal](18-postal-convite.png), [19 · postal em francês](19-postal-b1.png), [20 · coda concluída](20-postal-final.png).

Todos os PNGs são capturas originais do navegador, sem edição de imagem; cada um abaixo de 500 KB. Avisos transitórios de áudio indisponível foram deixados expirar antes da captura, sem modificar a UI.

## Verificação final

`npm run check && npm run build` terminou com código 0: TypeScript e oxlint verdes, **122 arquivos de testes**, **1.463 testes passaram, 3 pulados**, e build local do Vite, vendor, service worker e Artifact concluído. [Saída da verificação](verificacao.txt). Nenhum deploy, publish ou merge.
