# #324 · Inventário vivo (missão #318, t1)

## Como reproduzir

A implementação usa a **Aventura real** do app, em modo Jogar → Aventura → Bolsa. Não há página de demonstração, mock de componentes ou servidor de produção envolvido.

```sh
npm run dev -- --host 127.0.0.1 --port 4174 --strictPort
# Em outro terminal (Chromium instalado no ambiente):
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-324/roteiro.cjs
```

O roteiro abre um perfil local isolado, fixa a data de jogo em 05/12/2026, escolhe alemão A1 e a vista 2.5D existente para que a janela da Aventura seja reproduzível sem GPU. Usa a mesma janela de inventário do 3D. Requisições externas são bloqueadas; o único servidor é o Vite local. Não testa latência/qualidade de voz ElevenLabs ou FPS do 3D. O fallback sem voz é testado pelo clique no botão de áudio da ficha. No desktop usa B1. As capturas são PNGs originais de viewport (390×844 e 1440×960).

A partida inicia **sem euro nem objetos pré-carregados**. O roteiro joga o pedido da Frau Yilmaz, ajuda a desmontar a banca (8 €), encontra e devolve as chaves à Frau Pfaff (5 €), e obtém o saco da investigação do pão. Compra Kinderpunsch e fica com a caneca (6 €, incluindo 3 € de caução); compra brezel (2 €) e lupa (4 €). Sobra 1 €. Recebe três recibos. Inspeciona, consulta ajuda, guarda `Pfand` na revisão e repete a confirmação. No recibo seleciona o mesmo lema em outra frase. O card continua único, novo e sem agendamento. Expõe a caneca na estante, descobre a inscrição com a lupa e entrega a brezel à Frau Keller. Verifica a memória do vínculo e a saída da brezel no save. Recarrega a página e volta ao inventário e à Casa, comparando inventário, ledger e procedências gravados. Continua com a mesma partida no desktop; a captura de compra desktop ramifica a partida anterior à compra, com os euros ganhos no jogo.

## Capturas da execução local

| Cena | Celular | Desktop |
|---|---|---|
| Compra + recibo | [01](01-compra-mobile.png) | [16](16-compra-desktop.png) |
| Grade e itens | [02](02-grade-mobile.png) · [02b](02b-grade-itens-mobile.png) | [11](11-grade-desktop.png) |
| Busca e filtros | [03](03-filtro-mobile.png) | [14](14-filtro-desktop.png) |
| Inspeção sem tradução | [04 · A1](04-ficha-a1-mobile.png) | [12 · B1](12-ficha-b1-desktop.png) |
| Tradução, ajuda, procedência e fallback de voz | [05](05-traducao-mobile.png) | — |
| Termo salvo | [06](06-termo-guardado-mobile.png) | [15](15-termo-reload-desktop.png) |
| Origem de quest | [07](07-origem-quest-mobile.png) | — |
| História de posse | [08](08-minha-historia-mobile.png) · [18 · compra no ledger](18-ledger-compra-mobile.png) | [13](13-historia-desktop.png) |
| Após recarga | [09](09-reload-mobile.png) | [15](15-termo-reload-desktop.png) |
| Exposição na Casa | [10](10-casa-mobile.png) | — |
| Recibos com valores reais da partida | [17](17-recibos-mobile.png) | — |

O [roteiro.cjs](roteiro.cjs) contém as asserções da jornada. [Log da execução](execucao.txt).

## Integração e manutenção

- RPG-06: um único inventário físico `rpg/inv`, euro do jogo e operações atômicas por `applyOp`. O comércio antigo de postais continua com sua regra diária. O overload mínimo em `economia.comprar` usa ofertas fixas de `packs/objetos-freiburg.ts` (objeto e recibo na mesma operação).
- RPG-16: 9 fichas curadas, 5 categorias, A0–A2/B1+; os IDs `tasse`, `festival-plakette`, `astro-mondfoto` e objetos da investigação continuam os mesmos. Fallback usa o catálogo existente e não inventa termos.
- A Casa mantém posições em `rpg/casa/estado` e a primeira origem em `rpg/prov`. Guardar/expor e recolher são operações sem delta de posse.
- O ledger fica em `rpg/inv-hist`: 300 últimos IDs de `Inventory.ops`, uma linha por ID. A Bolsa e a Casa registram deltas reais e contexto ao executar as operações. Para operações feitas anteriormente ou fora das abas desta fatia, a abertura reconcilia IDs e recupera, quando identificável, a rota do pack e a procedência já salva. Marca explicitamente esses registros como recuperados; não inventa data, NPC, quantidade efetiva ou escolha de rota que não foi persistida. O log não é fonte de posse.
- Interface de leitura para #317: `objetosDoLugar(lugarId)` e `fichaDoItem(itemId)`, exportadas por `src/lib/rpg/inventario/index.ts`. IDs estáveis: `baeckerei` (Bäckerei Pfaff, Münsterplatz), `rathausplatz` (Weihnachtsmarkt), `antiquariat` (Brandt); aliases de lugar/NPC no catálogo. As ofertas são cópias para consulta, sem efeito colateral. Disponibilidade e saldo são verificados na compra. Nenhuma fachada, casa 3D ou transição foi alterada.
- Interface linguística para #318: `adicionarTermo(lang, termo, fonte)` e `adicionarTermos` em `src/lib/rpg/inventario/revisao.ts`, com o idioma já carregado. Usam `addCards` e `encounterEvent` no namespace do idioma. Um card por lema normalizado (contrato de `state.tsx`); contextos distintos guardam sentido, fonte, frase e data em `ctx.itemContexts`, e ficam legíveis no verso por `ctx.why`. `contextosDoCard(card)` em `termos.ts` para consultas de leitura. Não alteram front, fonte primária nem estado FSRS de card existente. Não chamam agendador/nota.
- Arte: SVGs originais em `src/views/rpg/inventario/FiguraItem.tsx`, autoria dos contribuidores do projeto Idiomas, licença ISC do repositório (`package.json`); ícones genéricos reaproveitam o HUD. Sem assets externos. Referências culturais vinculadas às fontes já curadas nos packs, calendário e backlog; personagens, inscrições e preços são da ficção do jogo.
- Limites: não há novo sistema de fome, mercado, crafting ou equipamento. As ações são as consequências reais existentes (consumir/entregar, vínculo, descobrir inscrição, exposição, venda). A reprise de Natal segue a janela diária do calendário, não uma simulação de abertura por minuto. A persistência usa os mesmos documentos e fila do app; não cria transação de banco distribuída entre dispositivos. Nova curadoria além do alemão e revisão de recuperação ativa por NPC são fatias posteriores.

A operação de compra, exposição ou leitura jamais marca um termo como aprendido, paga XP ou promove nível linguístico.

## Verificação de integração

`npm run check && npm run build` executado após a implementação: TypeScript e oxlint verdes; 122 arquivos de teste, 1.446 testes aprovados e 3 pulados, incluindo os 14 novos testes desta fatia. Build local do Vite, vendor, SW e Artifact concluído (nenhum deploy ou publicação).
