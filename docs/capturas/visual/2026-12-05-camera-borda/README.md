# Câmera: pessoa cortada na borda de baixo (vitrine 5)

Na vitrine 5 (site, 1120x700, sem HUD) a "cabeça loira cortada na borda" não era a jogadora: era a Lena
(Gründerzentrum, x 0,5 z 10,8), parada entre a câmera e o ponto de partida (z 7,5). Medido no vite dev a 1120x700:
o jogador tem caixa de 0 a 1,8 m (origem nos pés, como o boneco antigo; player_m 1,8 e player_f 1,7 em build.ts),
pés em NDC −0,80 e cabeça em −0,48, inteiro no terço de baixo.

Regra nova (`cutAtBottom` em camera.ts): no diorama, morador ou figurante mais perto da câmera que o jogador e com o
corpo atravessando a borda de baixo some, com nome e marcador, como o prédio do primeiro plano. Volta ao sair da borda
ou na conversa.

Capturas depois (vite dev, assets do repositório, sem o pacote HD): `desktop-cena-depois.jpg` (1440x900, sem HUD,
de `scripts/world/arte_vitrine.cjs`), `1120x700-jogo-depois.jpg` (com HUD), `celular-cena-depois.jpg`.
A prova com o pacote HD continua sendo a captura do site.
