# Jogador inteiro no quadro (05/12, revisão da vitrine 4)

A câmera mira pelos pés do jogador: eles ficam logo acima da barra do HUD (NDC -0,8 no computador, -0,66 em pé), calculado da posição real da câmera, então valem também com o braço encurtado. Inclinação 20°, lente 40°, jogador ~16%. Telhados e céu continuam no quadro. Captura local (vite dev, sem pacote HD).

Münster: a torre do horizonte (`hdSkyline.tower`) tem ~28 m na ponta e fica a ~80 m da câmera, ~16° acima do horizonte; o quadro chega a ~10° sem cortar o jogador. Para ela aparecer, a torre precisa ser maior ou mais perto (cenário), não a câmera.
