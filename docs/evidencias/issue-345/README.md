# #345 / #342 t1 — playtest do Diário de Aventuras

Playwright Chromium local, 1440×1080 e 390×844. Contextos independentes, seed e CEFR definidos apenas no início; nenhuma instância, item ou desfecho foi fabricado pelo teste. A data de navegador é 05/12/2026, depois 06/12/2026; o reload lê o mesmo localStorage. O playtest completo usa Cidade 2.5D para poupar o servidor. O smoke adicional abre Jogar → Aventura pelo HUD do 3D atual com WebGL por software (SwiftShader), sem medir FPS.

- `01-ofertas.png`: 2 ofertas; natureza, lugar, pessoa, objetivo, ações e recompensa.
- `02-em-andamento.png`: oferta aceita, Jogar/Arquivar/Abandonar. Teste arquiva, retoma, confirma abandono e retoma novamente.
- `03-encerradas.png`: rota da descrição concluída (B1), €2; outra oferta recusada sem custo.
- `04-dia-seguinte.png`: mesma consequência após reload no dia seguinte, carteira €2 (sem duplicar).
- `05-gancho-amadurecido.png`: outro save, A0, aviso + €1 + cartão; caderno coautoria + folha; ambos os ganchos aparecem em 06/12.
- `06-celular.png`: janela com largura de 390 px e abas roláveis, sem overflow horizontal.
- `07-jogar-3d.png`: entrada real pelo botão Aventura do HUD 3D.
- `08-rota-acesso.png`: acesso ganho na família Achados abre a rota de mural no novo Caderno; teste joga a rota e confirma que os €1 permanecem €1.

Os testes conferem as chaves de operação e os eventos de alemão no localStorage (um evento assistido para o save B1, dois eventos no outro; zero eventos duplicados/XP extra). As capturas principais também estão em `docs/evidencias/issue-342/t1-*.png` para o PR integrado.

## Repetir localmente

1. `npm run dev -- --host 127.0.0.1 --port 5176`
2. Com Playwright Python instalado e Chromium disponível, `python3 docs/evidencias/issue-345/captura.py` (opcionais `IDIOMAS_TEST_URL` e `CHROMIUM_PATH`).
3. `python3 docs/evidencias/issue-345/captura3d.py` (Chrome/Chromium completo, SwiftShader).
4. `npx vitest run src/lib/rpg/diretor --reporter=verbose` — 17 testes, 376 combinações de conteúdo validadas; 5/5 sequências distintas em 7 dias.

Verificação final local: `npm run check && npm run build` (exit 0; 132 arquivos, 1530 testes passaram, 3 skips; typecheck e lint verdes; `dist/artifact.html` 8991 KB, sem publicação).
