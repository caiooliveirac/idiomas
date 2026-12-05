# Fio criativo · A lanterna da segunda cadeira

**Freiburg é um lugar para onde se volta.** A recompensa é ter uma história com alguém, não adquirir todas as peças. Esta é uma aventura fictícia da missão #318, irmã da missão #317: a porta conhecida ganha um significado novo depois de uma visita.

### Premissa e elenco

Frau Sommer, a relojoeira de poucas palavras, recebeu do Herr Brandt uma lanterna antiga de vidro vermelho, vinda de uma caixa de pertences do antigo mestre, Emil Berger. Ela a oferece ao jogador: quer saber o que aquela peça fazia ali. No fundo, a gravação **Ein Platz ist frei.** (Há um lugar livre.); no recibo, dezembro de 1998 e **Abholung nach Ladenschluss** (retirada depois do fechamento). Brandt identifica o comprador pelo registro. Dr. Lenz consulta uma fotografia de família cedida ao arquivo: a mesma lanterna na janela da oficina, duas cadeiras e uma segunda xícara. A historiadora pede à filha de Emil o contexto. Toni Wehrle, o entalhador visitante, participa apenas do epílogo de Natal. Emil e a filha só existem em vestígios e lembranças: não precisamos de mais corpos, vozes ou NPCs.

### A história em dois tempos

- **I — O vidro vermelho.** Entrar pela porta da oficina e ter curiosidade por algo que não é uma máquina do tempo. Pegar, virar, ler, cruzar recibo e registro, pensar diante da foto. A Lenz aceita hipóteses sem fingir certeza. A escolha é espacial e afetiva: levar a lanterna para casa e deixar a foto na janela da Sommer; ou devolver a luz à oficina e ficar com a fotografia emoldurada, com a inscrição no verso. Nenhuma escolha compra afeto ou vale mais pontos. A **Casa** guarda coisas diferentes; **Pessoas** guarda falas diferentes. O Diário já deixa o fio da carta à vista.
- **II — Depois do expediente.** Após dois novos dias **jogados**, o bule espera na mesma bancada. Sommer nota o destino da peça; uma vizinha chegou a bater à porta se a lanterna voltou à janela. Antes de ler a carta, Sommer quer escrever um cartão e pede a frase que estava gravada embaixo da lanterna. A foto sugere a resposta sem entregá-la; se não vier, consultam a anotação. **Segredo:** Emil acendia a lanterna para a própria aprendiz, que voltava sozinha para casa e não ousava pedir para ficar para jantar. Ela achava que ele esperava a filha. Agora entende o gesto e mantém a segunda cadeira livre para outros visitantes. Não há cobrança por voltar nem por lembrar. O jogador pode ficar para o chá, despedir-se ou receber de Toni uma estrela comemorativa no Weihnachtsmarkt (também em reprise).

### As mesmas portas, a mesma cidade

A geografia é a Freiburg condensada do jogo. Reaproveitar `de-altstadt`, `LUGARES.werkstatt` (Konviktstraße: porta, bancada e janela), `antiquariat` (balcão), `archiv` (sala de leitura; prédio `arquivo` no mapa 3D), `rathausplatz` (banca sazonal). A branch `origin/mission/317` ainda está no ancestral 358edb1; os commits de portas #326/#330/#335 de `origin/main` já tratam os IDs `werkstatt` e `antiquariat` com fachadas HD e abertura de Aventura/Ofício. `Interior.tsx` abre atividades sobre a cidade. Nesta parte as transições são cenas no Diário; não impor edifício HD nem mudar a geometria, o destino da porta ou a rotina. A visita ao arquivo é ficcional e combinada, não uma afirmação de que o prédio real fica no centro ou abre nos mesmos horários.

Fatos conferidos: [Konviktstraße e comércio na Altstadt](https://visit.freiburg.de/entdecken/shopping/shopping-highlights/shopping-in-der-konviktstrasse), [consulta/reprodução autorizada de fotografias no Stadtarchiv](https://www.freiburg.de/pb/%2CLde_CH/2540143.html), [artesanato e Rathausplatz no Weihnachtsmarkt](https://weihnachtsmarkt.freiburg.de/). As pessoas, datas, recibo e fotos são ficção; `calendar.ts` é o calendário do jogo.

### Norte para as partes seguintes

`packs/lanterna.ts`: inscrição, recibo e fala são fontes de `LANTERNA_TERMOS`; o único momento de recuperação está em `LANTERNA_REENCONTROS` (nó `pergunta`, Frau Sommer, workshop `werkstatt`, língua de, alternativas e consequência). A seleção semântica atual é reconhecimento voluntário, nunca produção nem nota FSRS; a costura r2t4 usa as fichas de #324 e a revisão de #325, sem mudar o segredo ou exigir acerto. Preservar as duas variantes A1 (chave A0) e B1 e as traduções. Não revelar a gravação na pergunta/pista; mostrar o resultado só em `lembrou` ou `anotacao`.

Ficaram de fora: outro relógio para restaurar, novo NPC com corpo/voz, inventário paralelo, agenda nova, simulação de fome/solidão, prazo punitivo, novas malhas ou interiores 3D. Este fio contribui para RPG-03/08/13/16/18/23/25/28/29/31 sem fechar todo o backlog; r2t4 integra RPG-09, r2t5 lapida ao jogar, r2t6 revisa a pedagogia.
