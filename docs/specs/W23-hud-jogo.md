# W23 · Interface de jogo sobre o mundo 3D (2026-12-04)

Pedido do Caio: "ainda precisamos melhorar balão de conversa, entrada em missão, entrada em casas, mapa, stats, skills, ícones do jogo. Essa parte em torno de todo MMORPG que no nosso o cara percorre scrollando a tela para ir lá ver." Decisão: D-89. Ideias: I-182 a I-187. Chão, cenário, prédios e NPCs continuam no W21 (thread "Criar mundos 3D por idioma com NPCs").

## Desenho

- **Entrada do jogo.** Abrir a URL ou `/#jogar` mostra a cidade no viewport do idioma atual. O menu reúne mapa, aventura, bolsa, ofícios, árvore e níveis. Esc fecha a janela aberta ou abre o menu na praça. A opção Tela cheia solicita o modo nativo do navegador por gesto. Sair para a Campanha abre `/#campanha` e Meu caderno abre `/#hoje`. O atalho de estudo continua respeitando a fila de revisão.
- **HUD em vidro escuro, janelas em papel.** O que fica sobre a cena é vidro escuro fino com a cor do idioma como acento. As janelas (ficha, skills, fera, mapa, diário, ajustes) abrem como a página do caderno, com a faixa da cor do idioma.
- **Canto superior esquerdo:** retrato com Base Lv, Job Lv, classe, foco, barra de XP de maestria até o próximo nível e os 7 dias da semana (meta e cumpridos).
- **Canto superior direito:** minimapa preso ao jogador (norte para cima, seta do jogador, cone da câmera, prédios da Campanha na cor do idioma, ! desafio, ◆ missão, ✓ feito; marcas fora do alcance ficam na borda). Embaixo, o rastreador: HP da fera, missões do dia com o progresso e os moradores com desafio. Toque numa linha e o boneco anda até lá.
- **Barra de skills:** uma por trilha (1 a 5: Vocabulário, Ouvir, Ler, Falar, Escrever) com o ícone, a tecla e o número de cards vencidos. Cada uma abre a atividade dentro do mundo. No desktop, Ficha (C), Skills (K), Diário (J) e Mapa (M) ficam ao lado; B abre a fera.
- **Balão de fala preso à cabeça.** Perto de alguém, um balão mostra o nome e o botão Falar/Entrar. Na conversa, a fala no idioma-alvo aparece no balão, letra a letra (toque completa; sem animação com redução de movimento). O balão não sai da tela e a ponta continua apontando para a cabeça. As opções (Aceitar, Ouvir, Até logo) e o desafio em português ficam num painel embaixo. Em tela estreita, a fala vai para o painel.
- **Entrar numa casa.** Porta ou skill → a tela escurece com a placa da casa ("Stadtarchiv · Cards") e a atividade abre dentro do mundo, com "Voltar à praça". O canvas some enquanto você está dentro (o motor pausa pelo IntersectionObserver). Missão do morador abre o motor de cenário (W06) do mesmo jeito; o chefe da semana também.
- **Mapa grande.** A cidade inteira com lotes, praça e todas as marcas; toque numa marca ou no chão e o boneco anda até lá (colisão respeitada). Rótulos não cobrem outras marcas; marcas coladas se afastam até dar para tocar.
- **Celular:** joystick à esquerda, botão de ação grande à direita (Falar/Entrar, apagado sem ninguém perto), rolar, ficha e diário ao lado; skills em coluna na direita (em paisagem, em linha embaixo).
- **Atualização.** Ao sair de uma casa, a Campanha relê o histórico sem desmontar a cena, e o HUD mostra o XP novo.

## Arquivos

```
src/views/World3D.tsx               a tela: vitrine, modo Jogar, conversa, portas, teclado, joystick
src/views/world3d/hud/Hud.tsx       ficha, minimapa, rastreador, barra de skills, janelas, mapa grande, diário
src/views/world3d/hud/marks.ts      puro e testado: marcas, área do mapa, escala, seta, toque no mapa
src/views/world3d/hud/icons.tsx     ícones do jogo em SVG (traço único, sem emoji)
src/views/world3d/hud/Interior.tsx  atividade dentro da casa (import dinâmico das abas)
src/views/world3d/engine.ts         só três métodos novos: pose(), walkTo(), project()
src/views/CampaignRpg.tsx           passa ficha, fera, missões, semana e equipamento para o HUD
src/views/Campaign.tsx              relê o histórico ao sair de uma casa
```

## Ciclos (implementar → criticar → refinar)

### Ciclo 1
- Implementar: HUD, minimapa, mapa grande, janelas, balão e interiores; visto no Chromium a 1280×800.
- Criticar: no mapa grande os rótulos se cobriam (Bühne, Frau Kranz, Trainer Okafor) e o teste não conseguia tocar no morador; missão e desafio tinham a mesma cor no alemão (amarelo); o painel da conversa ficava embaixo da barra de skills.
- Refinar: rótulos por prioridade (prédios, desafios, o resto) e só onde cabem; missão em azul; a barra some durante a conversa.

### Ciclo 2
- Implementar: a mesma rodada a 390×844 com toque.
- Criticar: rótulo cobria o ícone de outra marca; dois moradores a 1 m viravam um ícone só; o balão saía pela esquerda da tela; o nome no retrato era cortado.
- Refinar: o rótulo também evita os ícones; marcas coladas se afastam até 24 px; o balão fica dentro da tela com a ponta apontando para a cabeça; em tela estreita a fala vai para o painel; o retrato mostra só "Você".

### Ciclo 3 (pedido do Caio: "o card abrir em tela de jogo, o áudio também", e "NPCs falando frases reais")
- Implementar: duelo de cards e rádio como encontros sobre a cena (a carta e as teclas em relevo, notas 1–4, voz ao virar), em vez de abrir a aba inteira; a nota passa por `reviewCore.ts` e a escuta por `listenCore.ts`, os mesmos da aba (Cards e Ouvir foram refatorados para usar os dois). O morador abre a conversa falando uma frase real gravada por uma pessoa.
- Criticar: Espaço virava o card e também fazia o boneco rolar; 1–4 davam nota e abriam a skill; a frase humana aparecia escrita antes de ser ouvida; o texto "sente o XP" na barra da fera não dizia nada.
- Refinar: `engine.setInput(false)` com janela ou encontro aberto; o HUD ignora o teclado durante o encontro; a frase real toca primeiro e o texto só aparece depois do áudio ou no toque; a barra mostra o HP.

Repos extras: nenhum repositório externo foi lido neste ciclo. O HUD só reorganiza dados que o app já calcula (D-81, D-84) sobre o motor do W21, e as convenções usadas (retrato no canto, minimapa preso ao jogador, barra de skills com teclas, ! e ◆ sobre a cabeça) são as de qualquer MMORPG; o que decidiu cada ajuste foram as capturas a 1280 e 390 px.

## Checklist

- [x] Modo Jogar em tela cheia, sem rolagem, com saída por Esc e pelo botão
- [x] Retrato com Base Lv, Job Lv, classe, foco, barra de XP e semana (I-182)
- [x] Minimapa preso ao jogador e mapa grande com toque para andar (I-183)
- [x] Rastreador com fera, missões do dia e desafios dos moradores
- [x] Barra de skills por trilha com teclas 1–5 e ícones próprios (I-184)
- [x] Balão de fala preso à cabeça, com texto letra a letra e opções embaixo (I-185)
- [x] Entrar em casa e em missão sem sair do mundo, com transição de porta (I-186)
- [x] Janelas de ficha, skills, fera, diário e ajustes
- [x] Visto no Chromium a 1280×800 e 390×844 (toque): HUD, mapa, conversa, ficha, interior
- [x] Teste das marcas do mapa (`marks.test.ts`)
- [x] Duelo de cards no Arquivo (skill 1 e a porta): carta em relevo, virar, notas 1–4, formatos do W05, voz ao virar, gravação humana do Tatoeba quando a frase do card é dela, combo de acertos de primeira (I-188)
- [x] Rádio no Funkhaus (skill 2 e a porta): tocar, perguntas depois do áudio, nota de compreensão, transcrição por fala (I-189)
- [x] Mesma evidência que as abas: `reviewCore.ts` e `listenCore.ts`, com `meta.where = 'mundo'`; visto no evento de revisão gravado no teste
- [x] Morador fala uma frase real com voz humana (Tatoeba do repositório; no site, também o Corpus Engine por `/api/corpus/sentences?audio=1`), preferindo a que tem palavra em revisão; ouvir antes de ler (I-190)
- [x] Moradores reagem com fala pronta da ElevenLabs (D-90): arquivista no duelo (richtig/falsch), radialista na nota do rádio, despedida (tschuess) ao fechar o balão
- [x] Ler como encontro: mesa de leitura da Stadtbibliothek (`hud/Reading.tsx`) lê o texto atual da aba, toque marca e explica, "Terminei" fecha pelo `readCore` com where 'mundo'; sem texto, pede um à IA
- [x] Falar e escrever como encontro (`hud/Speak.tsx`, palco da praça): situação contada por um morador (`taskPrompt`), resposta falada ou escrita e recast pela mesma `RecastBox` (com `where: 'mundo'`); missões com papel e 4/3/2 ficam na aba
- [x] Treinar como encontro (`hud/Gym.tsx`, Turnhalle): ciclo, ditado e shadowing exportados da `Train.tsx`, mesmas frases e eventos; o medidor de vocabulário fica na aba
- [x] Câmera e movimento (2026-12-05, pedido do Caio: "a câmera precisa acompanhar melhor o jogador"): regras puras em `world3d/camera.ts` (testadas). Volta sozinha para trás de quem anda para a frente ou de lado (não de costas, nem logo depois de girar à mão), olha à frente de quem corre, campo de visão aberto no celular em pé (50° → até 68°: antes só ~25° na horizontal), zoom de pinça/roda suave (3,2–16 m) e câmera mais baixa de perto, braço que encolhe na parede e volta devagar (sem pulo), Q/E giram suave, enquadramento por cima do ombro na conversa com o jogador virado para o morador (`engine.focus`), joystick flutuante com zona morta no canto inferior esquerdo. Antes/depois em vídeo de 390 px no PR
- [x] Câmera de diorama (2026-12-05, Art Bible §9 / conceito A): padrão semi-isométrico 32° no computador e 36° no celular em pé (±4,5° pelo dedo; a direção de arte trocou os 45° iniciais para a fachada aparecer), lente 38° (46° no celular em pé) e jogador ~12% da altura (~10% no celular); a pinça/roda leva continuamente à câmera de ombro, que volta para trás do jogador; no diorama a direção não gira sozinha e o prédio entre a câmera e o jogador é cortado (`camera.ts` `lens`, `segmentHitsBox`). Capturas locais em `docs/evidencias/camera/diorama-*`; falta a captura no site
- [x] Câmera do conceito A (2026-12-05, Art Bible §9 revisada no PR #447, substitui os 32°/36°): 23° (28° em pé), lente 38°/40°, jogador ~17% no terço de baixo (`aimDepression`), prédio do primeiro plano some (`inForeground`). Capturas locais em `docs/capturas/visual/2026-12-05-camera-conceito-a/`; falta a do site
- [x] Pessoa cortada na borda de baixo (2026-12-05, vitrine 5): a cabeça cortada era a Lena entre a câmera e o ponto de partida, não a jogadora (caixa 0–1,8 m, pés em NDC −0,80, inteira). No diorama quem fica na frente do jogador com o corpo atravessando a borda de baixo some com nome e marcador (`cutAtBottom`). Capturas em `docs/capturas/visual/2026-12-05-camera-borda/`
- [ ] O Caio jogar no celular e dizer o que atrapalha (tamanho dos botões, o que falta na tela)
- [ ] Republicar o Artifact (thread publicadora)
- [ ] I-187 Atalho do PWA "Mundo" abrir direto no modo Jogar (depois do W22)

## Relação com a frente RPG (#168, `docs/rpg-visao-backlog.md`)

Lido em 2026-12-04, depois dos commits de visão do Caio (RPG-01..RPG-26). O backlog pede "UI 2D contextual sobre o mundo 3D para tabuleiros, inventário, mapas, caderno de pistas e crafting", que é a camada deste workstream. A implementação dessas mecânicas espera a revisão do design da #168 e os contratos do C0 (Item, Inventory, Recipe, Collection, QuestGraph, Hint, Travel); até lá o W23 não cria regra de jogo, só a interface que os contratos vão alimentar.

| Peça do HUD hoje | Uso previsto na frente RPG | ID |
|---|---|---|
| Diário (janela) e rastreador | Diário persistente com objetivo, último fato, pistas e próximo passo acionável | RPG-17, RPG-18 |
| Balão e painel de conversa | Ajuda escalonada sob demanda (lembrar → indicar → glosar → exemplo → solução guiada), com evidência assistida separada | RPG-17, RPG-21 |
| Mapa grande e minimapa | Marcas de pista, rota de viagem e retorno garantido | RPG-18, RPG-19 |
| Janela de ficha | Inventário, coleções e álbum com proveniência e lacunas | RPG-16, RPG-17 |
| Encontros (duelo de cards, rádio) | Desafios contextualizados com efeito no mundo, não pedágio | RPG-09, RPG-24 |
| Janela de skills | Skills que nascem de ações, com nomes provisórios até a curadoria | RPG-07, RPG-20 |
| Janela da fera | Combate deixa de ser o centro; a fera vira uma opção entre outras | RPG-20 |

Fronteira combinada: a thread do mundo 3D fica com NPCs (inclusive cães e crianças), cidade e cena; o W23 fica com as janelas, o balão, o mapa e os encontros sobre ela.

- [x] Aventura (missão-piloto, PR #205) montada no modo Jogar: botão e tecla U, linha no rastreador, "Aventura nova" no balão da Frau Yilmaz, marcador laranja no mapa e no minimapa (`withQuest`)
- [x] Tocar numa palavra no balão, no painel de conversa (frase real e fala), no card virado do duelo e na transcrição do rádio abre o WordSheet (tradução, "Explicar rápido", raio-X, estado no léxico); só quando a fala é do idioma aberto, para não misturar léxicos
- [x] Lugares da praça abrem a parte certa da Aventura pela porta (`hud/places.ts`): Bäckerei → mistério do pão no Diário, Litfaßsäule → mural e rotina da cidade, Apotheke → Bolsa; com marca no mapa, aproximação e Enter. Com o pacote HD do site (casas de fundo do PR #330, `placeDoor`): Antiquariat Brandt e Uhrmacherin Sommer → Ofício, Weinstube → Pessoas; no Artifact essas portas não existem e ficam de fora
- [x] HUD limpo para a direção de arte (ART-BIBLE, captura vitrine-1): marcador só a até 8 m, nome só do morador mais próximo, um ponto discreto de longe; nome e marcador ancorados na tela para não se sobreporem; rastreador recolhido por padrão; modo foto sem HUD (tecla P, Ajustes)
- [ ] Ligar diário, ajuda escalonada, inventário e coleções aos contratos do C0 quando a #168 aprovar o design (RPG-16, RPG-17, RPG-18)
