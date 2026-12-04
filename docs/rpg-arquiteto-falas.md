# Arquiteto das falas do RPG

Pedido do Caio em 04/12/2026: as falas dos NPCs não podem ser soltas ou bobas. Elas precisam ser úteis e encadeadas, crescendo em complexidade como num Duolingo ou Busuu, e qualquer palavra precisa poder ser tocada para mostrar a tradução e a explicação por IA. Este documento traz as regras para escrever fala de quest. Vale para a missão-piloto (`src/lib/rpg/pilotLines.ts`), para as quests que a #168 propuser e para o que o diretor criativo gerar (RPG-10/21/24). O currículo fica em `src/lib/rpg/curriculum.ts`. Os testes em `src/lib/rpg/pilotLines.test.ts` cobram as regras marcadas com (teste).

## Unidade "eu consigo…"

O currículo é uma lista de unidades por língua. Cada unidade é uma função comunicativa que serve fora do jogo, por exemplo "propor uma troca com cortesia" ou "entender um recado curto". Cada uma tem:

- **faixa** (A0, A1, A2, B1), coerente com o CEFR;
- **chunks**: as expressões-alvo, na forma em que aparecem nas falas, com a tradução;
- **um ponto de gramática**, explicado em uma frase e só quando a fala depende dele (dativo de lugar, Perfekt com sein, imperativo com pronome);
- **pré-requisitos** na mesma língua e de faixa igual ou menor, sem ciclo (teste).

A unidade é o que o jogador leva da cena: "Eu consigo seguir instruções de trabalho". A tela mostra isso ao acertar e lista tudo na aba "O que aprendi".

## Regras de uma fala

1. **Serve a uma ação da quest.** A fala existe porque o jogador precisa da informação ou da frase para agir: achar a peça, pagar, combinar a troca. Fala decorativa não leva desafio.
2. **Ensina de 1 a 2 unidades da própria língua, e o texto contém pelo menos um chunk de cada uma** (teste). Fala francesa ensina francês, mesmo com o jogo aberto em alemão.
3. **i+1.** A versão A0 só ensina unidades até A1. A versão B1 ensina até B1 e sobe de faixa ou de função em relação à A0 (teste). O resto do texto deve ser conhecido ou transparente: cognatos, números, nomes e o que o contexto mostra. A meta continua sendo cerca de 98% de cobertura.
4. **Mesma situação, duas faixas.** A0 traz frase curta com o essencial, apoiada no contexto. B1 traz fala natural, com subordinada, passado e opinião. O objetivo da cena não muda (backlog: dificuldade narrativa separada da linguística).
5. **Distratores plausíveis, nunca absurdos.** Cada opção errada é um erro que um aprendiz cometeria de verdade:
   - número parecido (acht/achtzehn/achtzig, sechs/sechzig);
   - registro errado ("Gib mir…" com desconhecido, "Salut" na loja);
   - inversão de papéis (procurar morangos em vez de oferecer);
   - palavra parecida (près/dans, jusqu'à/depuis);
   - resposta certa para outra situação (pedir baguete quando você veio pelo mapa).

   Frases como "Ich heiße Karte" estão proibidas.
6. **Cada opção tem o porquê** (teste). O porquê da certa cita o trecho que resolve. O porquê da errada aponta a palavra que desmente a opção, como o feedback do Busuu. Errar não tira nada e mostra o porquê.
7. **Ouvir esconde o texto, ler mostra, falar é escolher o que dizer na língua-alvo.** Ver o texto numa escuta, pedir tradução ou chegar à ajuda 4 marca a evidência como assistida.
8. **Espiral.** Uma unidade introduzida numa quest volta em outra situação mais adiante, na mesma quest ou na próxima. Os números voltam no pagamento e na compra, e "onde está" volta no aviso da porta e na feira francesa. Toda unidade do currículo precisa aparecer em alguma fala (teste).
9. **Cena para a voz.** `cena` diz a intenção (aflita, pechinchando com humor, com pressa). A thread de vozes escreve o `say` com as tags do eleven_v4 a partir disso. O id estável é `piloto-mapa/<passagem>/<faixa>`.
10. **Factual e cultural.** Nada de caricatura nem dado inventado sobre lugar real. Ficção fica marcada como ficção. Revisão de falante nativo antes de sair do piloto (RPG-13).

## Domínio e crescimento

- O log W01 recebe um `roleplay_turn` `done` por desafio, na língua do desafio, com `meta.unidades` e `meta.tipo` (independente ou assistida). Isso rende zero XP (D-91).
- O estado de cada unidade é calculado assim: **vista com ajuda** quando só foi resolvida com ajuda; **usada sem ajuda** depois de um acerto independente; **dominada** com acertos independentes em dois dias diferentes (recuperação espaçada, não repetição no mesmo minuto).
- **O jogo cresce:** quando todas as unidades da versão A0 de uma fala estão dominadas, o mesmo morador passa a falar a versão B1, mesmo com o perfil ainda em A0/A1. Com o perfil em A2 ou acima, a fala já começa em B1.
- `nextUnits(lingua, estados)` devolve as unidades prontas para entrar, com pré-requisito ao menos usado. É a entrada do diretor criativo para escolher a próxima quest.

## Tocar na palavra

Quando a língua da fala é a língua atual do app, o texto usa o `TapText` do Ler. O painel abre com a tradução pronta da expressão-alvo (`glossForLine`) e o botão "Explicar rápido" por IA, o raio-X e a voz. Numa fala de outra língua, por exemplo francês com o app em alemão, o texto não fica tocável para não gravar a palavra no léxico errado. A ajuda mostra a tradução. Liberar isso exige que o `WordSheet` aceite o código da língua.

## Pendências

- [ ] Revisão de nativo das 22 falas do piloto (de e fr).
- [ ] Faixas A1 e A2 intermediárias por fala, quando houver mais de uma quest por região.
- [ ] Fala livre por voz como alternativa a escolher a opção (RPG-05), avaliada pelo W06.
- [ ] `WordSheet` com código de língua próprio, para tocar em fala de outra língua sem misturar léxico.
- [ ] Chunk dominado vira card FSRS opcional ("guardar no baralho"), sem duplicar card existente.
