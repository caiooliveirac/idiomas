# Art Bible · Stylized Diorama RPG (D-105)

Versão 2, 05/12/2026 (tetos subidos). Direção escolhida: **A · diorama pintado** (`docs/arte/conceitos/A-diorama-pintado.jpg`). Alternativas B (livro ilustrado) e C (miniatura de brinquedo) ficam na mesma pasta como registro. Se o Caio trocar de alternativa, só esta página e a paleta mudam; as regras de processo continuam.

A prova é a praça jogável no site (idiomas.mnrs.com.br), não este documento.

## 1. Uma frase

Uma praça de Freiburg ao fim da tarde, pintada à mão, vista de cima como uma maquete viva: sol baixo e quente, sombra macia e azulada, arenito vermelho, reboco ocre e creme, gerânios nas janelas, o Bächle brilhando no chão e moradores de cabeça grande que você reconhece pela silhueta.

## 2. Três regras que valem mais que todo o resto

1. **Uma linguagem por cena.** Na praça nada fotográfico convive com nada pintado. Asset que não segue esta bíblia sai da praça (vai para fallback) em vez de ficar "por enquanto".
2. **Riqueza vem de luz, cor e forma, não de foto.** Textura fotográfica esticada é sempre borrada de perto. Cor chapada com gradiente, pincelada e AO assado fica nítida em qualquer resolução.
3. **Sem medo de geometria.** Desempenho não é a restrição hoje (o jogo roda bem no telefone do Caio, e ele aceita o jogo um pouco mais lento se ficar muito melhor, 05/12). Não decimar modelos do Meshy por precaução; medir no aparelho real e só cortar onde a medição mandar.

### Tetos (v2, 05/12/2026: carta branca do Caio)

| Asset | Triângulos | Textura |
|---|---|---|
| Morador comum | até 30 mil | 2K |
| Jogador e personagens principais | até 60 mil | 4K |
| Fachada comum (kit) | até 20 mil | atlas 2K por kit |
| Prédio-marco (Bäckerei, Gasthaus, Apotheke, Bibliothek, fonte, Münster) | até 80 mil | 4K |
| Objeto de cena | até 3 mil | 1K a 2K |

- Perfil Alto é o padrão no computador: resolução nativa ou supersampling, sombra 4096, AO em tela, bloom, profundidade de campo leve.
- Luz pré-calculada (lightmap/AO assado no Blender) nos prédios e no chão, por cima da luz em tempo real.
- O celular usa o mesmo asset; só o pós-processamento fica mais leve se a medição pedir.
- Texturas em KTX2 e malhas em meshopt para carregar rápido, não para ficarem menores na tela.

## 3. Paleta

| Papel | Hex | Uso |
|---|---|---|
| Arenito de Freiburg | `#A8564A` | térreos, arcos, molduras, fonte |
| Arenito sombra | `#7A3A35` | juntas, base dos muros |
| Reboco ocre | `#E2B36B` | fachadas quentes |
| Reboco creme | `#F1E3C6` | fachadas claras, toalhas, papel |
| Reboco rosa | `#D99A8B` | variação de fachada |
| Sálvia | `#8FA77A` | fachadas frias, folhagem clara |
| Verde veneziana | `#4E6B4F` | venezianas, toldo, letreiros |
| Telha | `#B5523B` | telhados (variar ±8% por telha) |
| Madeira de enxaimel | `#5A3B2B` | vigas, bancos, caixas |
| Paralelepípedo | `#9C8A86` → `#6F6168` | pedras, cada uma com tom próprio |
| Água do Bächle | `#4FA3A5` + brilho `#FFF4D6` | canal, fonte |
| Luz do sol | `#FFD9A0` | luz direcional |
| Sombra | `#5B5277` | sombras tingidas de azul-violeta, nunca preto |
| Acento | `#E04B3A` gerânio, `#F2C94C` sinal dourado | pontos de interesse, flores |

Saturação média, valores claros na luz e frios na sombra. Preto puro e branco puro não existem na cena.

## 4. Luz e render

- Sol de três quartos, elevação 25° a 35°, cor `#FFD9A0`, sombra macia e longa. Hemisfério céu `#BFD8E8`, chão `#8A6A50`.
- Sombra tingida (`#5B5277`), oclusão de ambiente forte nos cantos e sob objetos, sombra de contato em todo personagem.
- Névoa só longe (a partir de ~60 m), quente, para recortar o Münster no fundo. Nunca lavando a praça.
- Brilho leve (bloom) só em janelas acesas, lanternas e água.
- Tone mapping com calor e saturação (PR #400 já reúne isso num lugar só; ajustar para a paleta acima).

## 5. Materiais e texturas

- Nada de foto. Albedo pintado: cor da paleta + gradiente vertical suave (mais escuro embaixo) + ruído de pincel + realce de borda nas quinas.
- Rugosidade alta (0,8 a 1), metal só em lanternas e letreiros de ferro.
- Bordas chanfradas em tudo (nada de quina de navalha): é o chanfro que pega a luz e dá o ar de maquete.
- Paralelepípedo grande e legível (~25 cm), uma cor por pedra, junta escura; repetição quebrada por decalques (folhas, poças, marcas de roda, o Bächle).
- Texturas de 2K nos personagens e nas peças principais. Atlas por kit para as fachadas.

## 6. Arquitetura (Altstadt de Freiburg)

- Térreo de arenito vermelho com arcos; andares de reboco (ocre, creme, rosa, sálvia), alguns com enxaimel aparente.
- Empenas escalonadas e telhados íngremes (50° a 55°) com trapeiras; beirais grossos.
- Venezianas verdes, floreiras com gerânios, letreiros de ferro pendurados (pretzel da Bäckerei, cacho de uva do Gasthaus, cruz verde da Apotheke).
- Proporção de diorama: 3 andares, molduras e peitoris 30% mais grossos que o real, portas e vitrines generosas para o jogador querer entrar.
- Kit modular: térreo, andar, empena, telhado, trapeira, janela, porta, vitrine, floreira, letreiro. Bairros nascem da combinação com semente.
- O Münster aparece no fundo como silhueta de arenito, sempre visível de algum ponto da praça.

## 7. Personagens

- 4,5 a 5 cabeças de altura (padrão do piloto aprovado em 05/12: Frau Yilmaz e Frau Hug). Cabeça e mãos grandes, olhos expressivos, formas simples e macias.
- Objeto de mão que conta quem é a pessoa (cesta, pretzel, livro) é gerado à parte e preso no osso da mão.
- Silhueta diz a profissão: avental e touca do padeiro, chapéu e cesta da feirante, bengala e cachorro do senhor.
- Roupa com 2 ou 3 cores da paleta. Nada de pele com poro nem fio de cabelo.
- Um esqueleto base compartilhado (rig do Meshy) e uma biblioteca de animações compartilhada.
- Orçamento: ver os tetos da §2. Não reduzir textura a 1K.
- Modelo de prompt do Meshy (substitui o fotorrealista de `meshy-npcs.json`):
  - `prompt`: "stylized 3D game character for a cozy diorama RPG, hand-painted look, chunky proportions about 4 heads tall, big expressive eyes, soft simple shapes, {papel e roupa}, colors {2 ou 3 hex da paleta}, A-pose, full body"
  - `texture_prompt`: "hand-painted stylized texture, flat colors with soft gradients and light brush strokes, no pores, no photographic detail"
  - Gerar antes a imagem conceitual do personagem (Codex/ChatGPT, sem custo) e usar image-to-3D com ela. Crédito do Meshy só depois do conceito aprovado.

## 8. Vegetação e detalhes

- Árvores de copa redonda em cachos (não cone, não esfera única), verde-amarelado quente na luz, sálvia na sombra.
- Detalhes narrativos por canto da praça: mesas com cerveja no Gasthaus, pães na vitrine, caixotes de fruta na banca, barquinho no Bächle, bicicleta encostada, gato no peitoril.
- Cada estabelecimento tem um sinal visível de longe e um detalhe que só se vê de perto.

## 9. Câmera

- Manda o conceito A (escolhido pelo Caio em 05/12): câmera baixa, quase na altura de um segundo andar, inclinação 22° a 26°, olhando para a fileira de fachadas, com telhados, céu e o Münster no quadro. Nada de vista de cima.
- Campo de visão 35° a 40°; jogador com 16% a 18% da altura da tela, no terço de baixo, de costas, como no conceito.
- No celular em pé a inclinação sobe no máximo a 30° para caber a largura.
- Prédio ou árvore entre a câmera e o jogador some ou fica transparente; nunca uma parede em primeiro plano.
- Desfoque leve nas bordas (tilt-shift) só no computador, opcional.
- Enquadramento de conversa (PR #396) mantém a mesma luz e o mesmo estilo; nada de fundo cinza.
- Captura de 05/12 (`docs/capturas/visual/2026-12-05-vitrine-1/desktop-vs-conceito.jpg`) mostra o erro a evitar: câmera alta e longe, Turnhalle em primeiro plano, fachadas fora do quadro.

## 10. Animação

- Ninguém parado em pose de A ou T. Idle com respiração e troca de peso.
- Caminhada com leve quique; moradores com ações de ambiente (varrer, carregar cesta, conversar gesticulando).
- Reaproveitar a biblioteca de animação do Meshy em todos os moradores do mesmo esqueleto.

## 11. Origem dos assets (o que é prova e o que não é)

| Tipo | Onde mora | Vale como prova de qualidade? |
|---|---|---|
| Produção | `/dados/world` (servido pelo site via `IDIOMAS_WORLD_DIR`) | Sim, quando capturado no jogo rodando no site |
| Fallback | kit leve do repo (`src/lib/world/kit.json`, Quaternius/Kenney) | Não; só garante que o jogo abre |
| Teste / sintético | bonecos gerados em CI ou em container sem `/dados/world` | Nunca |
| Artifact | versão reduzida embutida no HTML | Não; segue a produção, nunca a lidera |

## 12. Como provar que ficou bonito

- Só valem capturas do jogo rodando no site, no computador (1440 px) e no celular (390 px), lado a lado com o conceito A.
- Render do Blender, modelo isolado, CI verde e boneco sintético não provam qualidade gráfica.
- Revisor independente olha as capturas e responde: a cena parece uma única pintura? Dá vontade de entrar em algum estabelecimento? Algo destoa da paleta ou da linguagem? Alguém está duro ou flutuando?
- Capturas ficam em `docs/capturas/visual/` com data, e a comparação com o conceito acompanha o PR.

## 13. Fatia vertical (antes de qualquer outra cidade)

Uma praça: Bäckerei, Gasthaus, Apotheke, Bibliothek, banca de feira, fonte de arenito, o Bächle, 4 a 6 árvores, dez moradores, Münster ao fundo. Mecânicas atuais preservadas (missões, NPCs, HUD, conversas).
