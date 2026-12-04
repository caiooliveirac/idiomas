# W24 · Complemento da cadeia-piloto: iniciante absoluto, alternativa local, enigmas, coleções e negócios

**Missão:** #168 (Freiburg viva) · **Parte:** `r4t2` (issue #177) · **Requisitos:** RPG-16 a RPG-21 na numeração da seção "Direção de produto aprovada pelo dono" de `docs/rpg-visao-backlog.md` (inventário, coleções e fabricação, motor resiliente, aventura entre idiomas, curadoria de enigmas/coleções/comércio, diretor), mais RPG-13.
**Natureza:** só documento. Nada aqui é código, contrato fechado, nome final ou balanço. Tudo o que tem nome próprio é provisório e está listado na [seção 7](#7-pontos-para-curadoria-do-dono).
**Fontes externas conferidas em:** 04/12/2026.

## De onde este documento parte

- **A cadeia desenhada pela parte r3r3t4 não está no dossiê nem na branch** (a parte ficou bloqueada), e a pesquisa r3r3t1 falhou. Por isso a base é o **exemplo de quest vertical do backlog**: alguém em Freiburg mostra um conjunto incompleto e um bilhete em outra língua; o jogador lê, acha o endereço, fala com o fornecedor na segunda região, consegue a peça por troca ou encomenda, volta, põe a peça na coleção e abre uma história nova.
- `docs/rpg-visao-backlog.md` e `docs/rpg-mapa-execucao.md` foram lidos em `origin/main` (ainda não estão em `mission/168`).
- Na `main` existe um fixture dessa mesma cadeia, `src/lib/rpg/pilot.ts` (feirante, mapa em três pedaços, bilhete em francês, ida e volta, montagem em casa, variantes A0 e B1). **Este documento não redesenha o grafo**: usa os mesmos nós e as mesmas rotas e acrescenta o que o fixture não tem (falas exatas, perfil em turco, perfil avançado, alternativa local, biblioteca de enigmas, coleções e negócios). A correspondência nó a nó está na [tabela 1.2](#12-os-oito-passos-e-o-fixture). Onde proponho algo diferente do fixture, digo no ponto e repito na seção 7.
- Entregas usadas: [pesquisa anti-softlock e perfil por idioma](../../missoes/issue-168/pesquisa-anti-softlock-e-perfil.md) (escada de ajuda, evidência assistida, falhas a simular), [voz ElevenLabs](../../research/freiburg-viva/02-voz-elevenlabs.md) (cache de falas, fallback em texto), [vínculos e multirrota](pesquisa-vinculos-multirrota.md) (rotas que convergem, evidência só pelo que foi feito), [calendário e profissões](pesquisa-calendario-profissoes.md) (horários e lados do Münstermarkt) e [episódios históricos](pesquisa-episodios-historicos.md) (prédios da praça).

Estado do código que limita o desenho: `src/lib/world/worlds.ts` só tem mundo próprio para `de` e `es`; `fr` e `tr` existem em `src/lib/languages.ts` e caem em `genericWorld`. `src/lib/cefr/estimate.ts` devolve rótulos a partir de A1 (`cefrNum('A0')` vale 0,5, mas não há rótulo A0 de saída). O nível declarado aceita `A0`. Glosas ficam em português até o A2 (`CLAUDE.md`).

---

## 1. A cadeia em três perfis

### 1.1 O que não muda

| | Igual nos três perfis |
|---|---|
| **Objetivo** | Juntar as três folhas de um mapa ilustrado antigo da região. Uma está com quem pede, uma está em Freiburg, a terceira está com um contato na segunda região. |
| **Prêmio narrativo** | O mapa inteiro na parede da casa do jogador, a visita de quem pediu para vê-lo, e um caminho desenhado à mão que só aparece com as três folhas juntas (a pista da próxima história). |
| **Dificuldade da missão** | Mesmos passos, mesmas rotas, mesmas peças, mesmo número de idas e vindas. |
| **O que muda** | Só a língua do destino e quanto dela o jogador precisa entender ou produzir. O alemão dos passos em Freiburg é resolvido pelo perfil de alemão do jogador, à parte do perfil do destino. |

Os três perfis:

- **T** — destino em **turco**, jogador **iniciante absoluto** (A0, sem histórico em `l-tr`). É um fixture: uma rua, uma loja, uma parada. Não pede o mapa da Turquia.
- **F** — destino em **francês**, jogador **intermediário** (B1).
- **V** — destino em **francês**, jogador **avançado** (C1).

O destino é parâmetro da cadeia. A pessoa que guarda a terceira folha tem o mesmo papel nos dois destinos: dona ou dono de um sebo. Em francês, uma loja de livros e papéis usados; em turco, um *sahaf*, que é o nome do ofício (o Sahaflar Çarşısı, em Istambul, é o mercado histórico de livros velhos e novos ao lado da mesquita de Beyazıt [F5]). O fixture não diz que a loja fica lá; a cidade fica para a curadoria.

### 1.2 Os oito passos e o fixture

| Passo | O que acontece | Língua | Nó em `pilot.ts` |
|---|---|---|---|
| P1 | Ouvir o pedido e receber a folha norte, o bilhete, o presente, um postal repetido e a passagem | alemão | `markt` → `pedido` |
| P2 | Conseguir a folha sul em Freiburg: troca, favor ou aviso da porta | alemão | `antiquario` → `pedido2` |
| P3 | Ler o bilhete e achar o endereço | destino | `pedido2` (`bilhete`) |
| P4 | Ir e chegar à loja | destino | `viajar-fr` → `fr-praca` |
| P5 | Achar o contato, ou quem o substitui | destino | `fr-praca` (`laurent`, `theo`) |
| P6 | Conseguir a folha oeste: troca ou favor | destino | `fr-padaria` → `fr-com` |
| P7 | Voltar | — | `volta` → `casa` |
| P8 | Montar o mapa e receber a visita | alemão, opcional | `montar` → `fim` |

Diferenças propostas em relação ao fixture, todas de conteúdo e nenhuma de grafo: o contato é dono de sebo, e não de padaria (o mesmo papel serve aos dois destinos); o presente é uma xícara de cerâmica da feira, e não morangos, que não aguentam a viagem (cerâmica é vendida no lado sul do Münstermarkt [F2]); o item de troca do antiquário é um postal antigo repetido que a feirante entrega junto, no lugar do segundo punhado de morangos; a passagem de ida e volta entra no P1 como item protegido (ver [seção 2.2](#22-retorno-garantido-mesmo-sem-saldo)).

### 1.3 Apoio de base e escada de ajuda

O apoio de base é o formato em que a cena chega para aquele perfil. Não é ajuda e não rebaixa a evidência; só fica anotado como `variante`. A ajuda é o que o jogador pede além disso.

| Perfil | Apoio de base (já vem ligado) |
|---|---|
| T (A0) | Instruções e objetivo em português. Falas de até cinco palavras. Áudio lento por padrão, repetível sem limite. Resposta por escolha entre duas ou três opções, cada uma com imagem ou ícone. Um cartão de frases recebido antes da viagem. Sempre existe uma ação sem fala (mostrar o bilhete, apontar o objeto). |
| F (B1) | Objetivo em português, falas em velocidade normal, resposta livre por voz ou texto. Glosa por toque em palavra, na língua-alvo com sinônimo simples (acima do A2 a glosa deixa de ser em português). |
| V (C1) | Tudo na língua-alvo, inclusive o diário da etapa. Letra manuscrita, áudio natural, inferência, produção livre. |

A escada tem os cinco degraus de `src/lib/rpg/quest.ts` (`ajuda`), que juntam os seis do backlog (o quinto reúne "exemplo ou opções" e "solução guiada ou rota alternativa"):

| Degrau | O que entrega | Evidência depois dele |
|---|---|---|
| 1 | Relembra o objetivo e o último fato do diário | independente |
| 2 | Diz quem procurar e onde | independente |
| 3 | Destaca a pista: grifa o trecho, repete o áudio mais devagar, mostra a imagem | independente, com a condição anotada (`áudio lento`, `trecho grifado`) |
| 4 | Glosa, traduz ou põe legenda | **assistida**. Se a escuta virou leitura por causa da legenda, a modalidade registrada é `ler` |
| 5 | Dá a frase-modelo, as opções ou resolve junto; ou aponta a outra rota | **assistida** se o jogador ainda escolheu ou repetiu algo; **só conclusão** se apenas confirmou |

Regras que valem para os três perfis:

1. Nenhum degrau tira o prêmio narrativo. O degrau 5 sempre existe e sempre conclui o passo.
2. A evidência é registrada pelo que o jogador fez, na língua da interação (`l-tr`, `l-fr` ou `l-de`), nunca na língua da região de casa.
3. No perfil T, abrir o cartão de frases no meio de um desafio conta como degrau 4. Consultar o cartão antes de entrar na loja é estudo, não ajuda.
4. Evidência independente de A0 em formato de escolha com imagem é o primeiro encontro com a palavra. Proponho que ela alimente a fila de revisão e não conte, sozinha, para promoção de nível. A decisão é da parte de contratos.
5. Quem resolve um passo pela rota que não usa língua (entregar o presente em silêncio, pegar a caixa na porta) recebe o item e nenhuma evidência.

Cada tentativa deixaria este registro (proposta de campos, para a parte de contratos confrontar com `Evidence` do fixture): identificador da ação, língua da interação, modalidade realizada, formato (`reconhecer`, `escolher`, `montar`, `produzir`), alvo, variante (`A0`, `B1`, `C1`), maior degrau aberto antes da resposta, condições (`áudio lento`, `mesma sessão`) e tipo (`independente`, `assistida`, `só conclusão`).

### 1.4 Passos em Freiburg (alemão, iguais para T, F e V)

O alemão destes passos sai em duas alturas, escolhidas pelo perfil de alemão do jogador: **curta** (até o A2, glosa em português por toque) e **natural** (B1 em diante).

#### P1 · O pedido

- **O jogador faz:** vai à banca, ouve o pedido, recebe a folha norte, o bilhete, a xícara embrulhada, um postal antigo repetido e a passagem. No perfil T recebe também o cartão de frases.
- **Fala, altura curta:**
  - „Schauen Sie mal. Die Karte hat drei Blätter. Ich habe nur eins.“ — *Olhe só. O mapa tem três folhas. Eu só tenho uma.*
  - „Ein Blatt hat Herr Brandt, im Antiquariat. Das andere ist bei einer Bekannten in Frankreich.“ — *Uma folha está com o senhor Brandt, no sebo. A outra está com uma conhecida na França.* (No perfil T: „… bei meinem Onkel in der Türkei.“ — *com meu tio na Turquia.*)
  - „Hier ist ihr Zettel. Die Tasse ist ein Geschenk für sie. Und hier ist die Fahrkarte, hin und zurück.“ — *Aqui está o bilhete dela. A xícara é um presente para ela. E aqui está a passagem, ida e volta.*
  - „Die Ansichtskarte habe ich doppelt. Herr Brandt sammelt so was.“ — *Este postal eu tenho repetido. O senhor Brandt coleciona essas coisas.*
- **Fala, altura natural:** „Mir fehlen noch zwei Blätter, und ich komme vom Stand nicht weg. Holen Sie sie für mich? Die Karte dürfen Sie dann behalten. Ich will sie nur einmal ganz sehen.“ — *Ainda me faltam duas folhas, e eu não consigo sair da banca. Você busca para mim? Depois pode ficar com o mapa. Só quero vê-lo inteiro uma vez.*
- **Resposta do jogador:** qualquer aceite serve („Ja, gern.“, „Mach ich.“, „Wo ist das Antiquariat?“). Perguntar o que falta („Was fehlt?“) faz ela repetir com a moldura na mão.
- **Ajuda:** 1 "A feirante quer completar um mapa." · 2 "A banca fica no lado sul da feira; se ela não estiver, o vizinho de banca guarda o pacote." · 3 repete devagar e mostra a moldura com dois vazios · 4 legenda e glosa de *Blatt*, *fehlt*, *Geschenk* · 5 opção pronta "Ja, gern."
- **Evidência:** escuta em `de`. Independente até o degrau 3; assistida com legenda (registrada como leitura).
- **Só no perfil T, logo depois:** ela entrega o cartão e diz cada frase uma vez: „Mein Onkel spricht kein Deutsch. Fünf Sätze reichen.“ — *Meu tio não fala alemão. Cinco frases bastam.* O cartão está no P3.

#### P2 · A folha sul

As três rotas são as do fixture e pagam a mesma folha uma vez só.

- **Troca.** Jogador: „Guten Tag. Ich suche ein Blatt von dieser Karte.“ — *Bom dia. Procuro uma folha deste mapa.* Antiquário: „Das Südblatt? Das habe ich. Was bekomme ich dafür?“ — *A folha sul? Tenho. O que eu ganho por ela?* O que ele aceita foi dito pela feirante no P1 e está no cartaz da vitrine dele (ver o enigma de troca, [3.9](#39-troca)).
- **Favor.** Ele mostra uma dedicatória manuscrita e pede: „Können Sie das lesen? Meine Augen …“ — *Consegue ler isto? Meus olhos…* Texto: „Für Anna, zur Erinnerung an den Sommer 1962. Dein Karl“ — *Para Anna, em lembrança do verão de 1962. Do seu Karl.* Basta dizer quem escreveu para quem e o ano, com as próprias palavras.
- **Descoberta.** Loja fechada, aviso na porta: „Bin gleich zurück. Abholungen liegen in der Kiste neben der Tür.“ — *Volto já. As retiradas estão na caixa ao lado da porta.* Ler o aviso libera a caixa, onde está o envelope com o nome da feirante.
- **Ajuda:** 1 "Falta a folha sul." · 2 "O sebo fica na rua do mercado; fechado, leia a porta." · 3 grifa *Kiste neben der Tür* ou a data da dedicatória · 4 glosa de *Abholungen*, *Erinnerung* · 5 frase-modelo ou "abrir a caixa".
- **Evidência:** fala (troca), leitura (favor, aviso) em `de`. Pegar a caixa depois de alguém traduzir o aviso é assistida; pegar sem ter lido não acontece, porque a caixa só aparece depois do aviso.

#### P8 · Montar e mostrar

- **O jogador faz:** em casa, põe as três folhas na mesa (norte em cima, sul embaixo, oeste à esquerda; as bordas ilustradas só casam de um jeito) e pendura o mapa. A feirante passa para ver.
- **Fala:** „Da ist sie ja. Ganz.“ — *Aí está ele. Inteiro.* E, apontando o traço que atravessa as três folhas: „Den Weg kenne ich nicht. Sie?“ — *Esse caminho eu não conheço. Você conhece?*
- **Opcional:** ela pergunta „Und, wie war die Reise?“ — *E aí, como foi a viagem?* Contar em alemão rende evidência de fala em `de`. Não contar não muda nada.
- **Ajuda:** montar não tem desafio de língua. O degrau 5 encaixa as folhas.
- **Evidência:** nenhuma obrigatória.

### 1.5 Passos no destino, perfil T (turco, iniciante absoluto)

Tudo abaixo precisa de revisão de falante nativo antes de virar conteúdo (ver [seção 8](#8-frases-para-revisão-nativa)).

**Cartão de frases** (item do inventário, com áudio lento em cada linha):

| Turco | Glosa |
|---|---|
| Merhaba. | Olá. |
| Teşekkür ederim. | Obrigado(a). |
| Evet. / Hayır. | Sim. / Não. |
| Bu sizin için. | Isto é para o senhor / a senhora. |
| Anlamadım. | Não entendi. |

"Anlamadım" funciona dentro da cena: dito ou tocado, faz a pessoa repetir mais devagar e apontar. É o degrau 3 pedido na própria língua.

#### P3-T · O bilhete

- **Texto:** «Merhaba! Harita bende. Sahaf Selim, Çınar Sokak No: 3.» — *Olá! O mapa está comigo. Sebo do Selim, rua Çınar, nº 3.*
- **O jogador faz:** o bilhete rasgou em três tiras. Ele as põe em ordem e toca no endereço. Do lado do bilhete há a foto que veio junto: a esquina com a placa **ÇINAR SOKAK** e uma porta com o número 3. Casar a tira com a placa da foto resolve o endereço sem saber turco. A palavra *harita* vem ao lado do desenho de um mapa dobrado.
- **Resultado:** o endereço entra no diário e o destino aparece no quadro da estação.
- **Aceito:** qualquer ordem das tiras em que o endereço fique inteiro; tocar na porta 3 da foto em vez de montar o texto.
- **Ajuda:** 1 "A última folha está com o tio dela." · 2 "O bilhete está no inventário; a foto veio junto." · 3 pisca a placa da foto e a tira igual · 4 tradução linha a linha · 5 monta as tiras.
- **Evidência:** leitura em `tr`, formato `montar`, alvo "reconhecer *harita* e um endereço". Independente até o degrau 3.

#### P4-T · Chegar

- **O jogador faz:** desce na parada e precisa achar a rua. Há a placa da rua, visível de longe, e um passante.
- **Fala do jogador** (duas opções com ícone; a certa tem o desenho da placa): «Çınar Sokak nerede?» — *Onde fica a rua Çınar?*
- **Resposta do passante,** com o braço apontando: «Düz gidin. Sonra sağa.» — *Siga em frente. Depois à direita.*
- **Aceito:** chegar à rua por qualquer caminho; perguntar de novo; dizer «Anlamadım» e ouvir de novo; seguir só a placa.
- **Ajuda:** 2 marca a rua no minimapa · 3 repete devagar, seta no chão · 4 legenda traduzida · 5 leva até a porta.
- **Evidência:** escuta em `tr`, formato `reconhecer` com gesto. Quem seguiu a placa sem perguntar não gera evidência de escuta.

#### P5-T · Achar o tio

- **Na porta:** placa **AÇIK** (aberto) virada para a rua; do lado de dentro lê-se **KAPALI** (fechado). A porta aberta ensina a primeira; a segunda aparece se o jogador chega depois das 18h do relógio do jogo.
- **Ele:** «Merhaba! Hoş geldiniz.» — *Olá! Seja bem-vindo(a).*
- **O jogador escolhe** entre «Merhaba.» (ícone de aceno) e «Teşekkür ederim.» (ícone de mãos juntas). As duas servem; ele sorri do mesmo jeito. Depois mostra o bilhete (ação sem fala) ou diz, com frase-modelo: «Freiburg'dan geliyorum.» — *Venho de Freiburg.*
- **Ele:** «A, harita! Evet, burada.» — *Ah, o mapa! Sim, está aqui.*
- **Se ele não está:** atende a filha. «Babam burada değil. Ben Elif.» — *Meu pai não está aqui. Eu sou a Elif.* Ela vê o bilhete e segue igual: «Harita burada.» A folha sai pela mesma chave de recompensa.
- **Ajuda:** 1 "Você veio buscar a folha." · 2 "O dono fica no balcão; a filha atende quando ele sai." · 3 repete devagar · 4 tradução · 5 "mostrar o bilhete".
- **Evidência:** reconhecer *merhaba* e *harita* numa fala (escuta, `reconhecer`); dizer «Freiburg'dan geliyorum» por modelo é fala assistida. Mostrar o bilhete conclui sem evidência.

#### P6-T · A folha

- **Troca.** O jogador entrega a xícara e diz (cartão): «Bu sizin için.» Ele: «Çok teşekkürler! Çok güzel. Harita burada, buyurun.» — *Muito obrigado! Muito bonita. O mapa está aqui, tome.* O jogador: «Teşekkür ederim.»
- **Favor**, para quem deu ou perdeu a xícara. Ele aponta a estante e pede: «Kırmızı kitap, lütfen.» — *O livro vermelho, por favor.* Três livros, cada prateleira com uma etiqueta colorida escrita (**KIRMIZI** em vermelho, **MAVİ** em azul, **YEŞİL** em verde). A etiqueta é a pista: a palavra pedida está escrita na cor dela.
- **Aceito no favor:** tocar no livro vermelho; tocar num errado faz ele dizer «Hayır, kırmızı.» e nada se perde; perguntar apontando («Bu?»).
- **Cena opcional.** Ele oferece chá: «Çay ister misiniz?» — *Aceita um chá?* Respostas do cartão: «Evet.» ou «Hayır, teşekkür ederim.» Aceitar acrescenta uma linha de lembrança à ficha da folha ("tomou chá na loja do Selim"). Recusar não custa nada. Oferecer chá a quem chega é costume registrado [F6]; a cena não vai além disso.
- **Ajuda:** 1 "Ele tem a folha oeste." · 2 "A xícara está no inventário." · 3 pisca a etiqueta vermelha · 4 tradução · 5 entrega a xícara ou pega o livro.
- **Evidência:** produção de «Bu sizin için» sem abrir o cartão é fala independente, condição `mesma sessão`; com o cartão aberto, assistida. Associar *kırmızı* à etiqueta é leitura, `reconhecer`.

#### P7-T · Voltar

- **Despedida:** quem sai diz «Hoşça kalın.»; quem fica responde «Güle güle.» O jogador tem a primeira como opção; a segunda ele só ouve.
- A volta não pede fala nem dinheiro ([seção 2.2](#22-retorno-garantido-mesmo-sem-saldo)).
- **Evidência:** nenhuma obrigatória.

**O que fica registrado num percurso T sem pedir ajuda:** cinco ou seis encontros em `l-tr` (harita, merhaba, endereço, sağa, bu sizin için, kırmızı), todos de reconhecimento ou frase decorada, todos `mesma sessão`. **Com ajuda máxima em tudo:** o mesmo mapa na parede, e em `l-tr` só registros assistidos ou de conclusão.

### 1.6 Passos no destino, perfil F (francês, B1)

#### P3-F · O bilhete

- **Texto:**
  > « Chère Madame Yilmaz, j'ai bien la feuille qui manque à votre carte. Je préfère ne pas l'envoyer par la poste : le papier est fragile. Passez plutôt à la boutique, 3 rue des Tanneurs, juste à côté de la fontaine. J'y suis le matin, sauf le lundi. Bien à vous, C. Laurent »

  *Prezada senhora Yilmaz, tenho sim a folha que falta ao seu mapa. Prefiro não mandar pelo correio: o papel é frágil. Passe na loja, rua des Tanneurs, 3, bem ao lado da fonte. Estou lá de manhã, menos às segundas. Atenciosamente, C. Laurent.*
- **O jogador faz:** lê e responde com ações: marca o endereço no mapa da estação e escolhe quando ir. Não há pergunta de interpretação.
- **Aceito:** marcar a rua ou marcar a fonte; ir de manhã em dia que não seja segunda leva à dona; ir em outro horário leva ao filho (P5-F). Nenhuma escolha fecha a cadeia.
- **Ajuda:** 1 objetivo · 2 "o bilhete diz onde e quando" · 3 grifa *3 rue des Tanneurs* e *sauf le lundi* · 4 glosa em francês simples (*sauf* = *mais pas*) ou tradução · 5 marca o endereço.
- **Evidência:** leitura em `fr`, alvo "achar lugar, horário e exceção". Independente até o degrau 3.

#### P4-F · Chegar

- **Jogador:** « Excusez-moi, je cherche la rue des Tanneurs. » — *Com licença, procuro a rua des Tanneurs.*
- **Passante:** « C'est tout près. Vous prenez la première à gauche, puis vous continuez jusqu'à la fontaine. » — *É pertinho. Pegue a primeira à esquerda e siga até a fonte.*
- **Aceito:** qualquer pedido de direção que nomeie a rua ou a fonte (« La fontaine, c'est par où ? »); chegar sem perguntar.
- **Ajuda:** 3 repete mais devagar · 4 legenda · 5 frase-modelo e seta.
- **Evidência:** fala e escuta em `fr`.

#### P5-F · Achar a dona

- **Jogador:** « Bonjour, madame. Je viens de la part de madame Yilmaz, de Fribourg-en-Brisgau. C'est pour la feuille de la carte. » — *Bom dia. Venho da parte da senhora Yilmaz, de Freiburg. É por causa da folha do mapa.* (Fribourg-en-Brisgau é o nome francês da cidade [F7].)
- **Ela:** « Ah, c'est vous ! Elle m'avait prévenue. Entrez, entrez. » — *Ah, é você! Ela tinha me avisado. Entre, entre.*
- **Aceito:** qualquer fala que diga de onde vem ou quem o mandou, e o que veio buscar. Faltando uma das duas, ela pergunta (« Et vous venez pour… ? »).
- **Se ela não está** (segunda ou à tarde), o filho: « Ma mère est au marché ce matin, mais elle m'a laissé un mot pour vous. » — *Minha mãe está na feira agora de manhã, mas deixou um recado para você.* Ele entrega a folha contra o presente ou contra o favor do P6.
- **Ajuda:** 4 legenda e glosa de *de la part de* · 5 frase-modelo.
- **Evidência:** fala em `fr`, alvo "apresentar-se e dizer o motivo".

#### P6-F · A folha

- **Troca.** Jogador: « Madame Yilmaz vous envoie ceci. C'est une tasse du marché de la cathédrale. » — *A senhora Yilmaz lhe manda isto. É uma xícara da feira da catedral.* Ela: « Oh, il ne fallait pas ! Tenez, la voilà, votre feuille. » — *Ah, não precisava! Tome, aqui está a sua folha.*
- **Favor (encomenda).** Ela: « J'ai une cliente qui passe à midi chercher trois livres, et je n'arrive pas à relire ma liste. Vous pouvez me les sortir ? » — *Uma cliente passa ao meio-dia para buscar três livros, e não consigo reler minha lista. Pode separá-los para mim?* Lista manuscrita: « le guide des Vosges (couverture verte) · l'atlas de 1950 · le petit recueil de recettes alsaciennes ». O jogador tira os três da estante.
- **Aceito no favor:** os três livros em qualquer ordem; perguntar por um (« L'atlas, c'est le grand ? ») e receber a confirmação.
- **Ajuda:** 3 grifa a cor, o ano e a palavra *recettes* · 4 glosa de *recueil* · 5 ela mesma aponta.
- **Evidência:** fala (troca) ou leitura (favor) em `fr`.

#### P7-F · Voltar

« Merci pour tout. Bonne journée ! » — « Bon retour, et saluez-la de ma part ! » — *Obrigado por tudo. Bom dia! / Boa volta, e mande lembranças minhas a ela!* Sem desafio.

### 1.7 Passos no destino, perfil V (francês, C1)

O objetivo é o mesmo. O que sobe é a inferência e a produção livre; a quantidade de passos não muda.

#### P3-V · A carta

- **Texto,** manuscrito, sem endereço explícito:
  > « Vous trouverez la boutique sans peine : en sortant de la gare, laissez l'église sur votre droite et descendez jusqu'à la fontaine ; c'est la devanture verte, celle dont l'enseigne a perdu une lettre. Je n'y suis guère l'après-midi, et le lundi, comme tout le monde ici, je ferme. Quant à la feuille, autant vous prévenir : elle a souffert. Mais votre amie y tient, m'a-t-elle dit, et je comprends pourquoi. »

  *Você achará a loja sem dificuldade: saindo da estação, deixe a igreja à direita e desça até a fonte; é a fachada verde, aquela cuja placa perdeu uma letra. Quase nunca estou lá à tarde e, às segundas, como todo mundo aqui, fecho. Quanto à folha, é melhor avisar: ela sofreu. Mas sua amiga faz questão dela, pelo que me disse, e eu entendo por quê.*
- **O jogador faz:** segue a descrição na rua e reconhece a fachada verde com a placa faltando uma letra. Não há marcador.
- **Aceito:** chegar pela descrição; perguntar a alguém (« Je cherche une boutique à la devanture verte, près de la fontaine »); chegar por tentativa.
- **Ajuda:** 3 grifa as três referências do caminho · 4 glosa de *devanture*, *ne… guère* · 5 marcador no mapa.
- **Evidência:** leitura em `fr`, alvo "seguir um itinerário descrito e inferir horário".

#### P5-V e P6-V · A conversa

- **Ela,** depois de ouvir quem o jogador é: « Et elle compte en faire quoi, de cette carte, une fois complète ? Parce que si c'est pour la revendre… » — *E o que ela pretende fazer com esse mapa, quando estiver completo? Porque, se for para revender…*
- **O jogador responde livremente.** Para a folha sair pela troca, a resposta precisa trazer dois fatos que o jogo já deu no P1: o mapa não será vendido, e a feirante quer vê-lo inteiro. A forma é livre (« Elle ne veut pas le vendre, elle veut juste le voir entier, une fois »).
- **Ela, ao entregar:** « Je vous préviens, elle a pris l'humidité : il y a une auréole dans le coin, là où figure le cartouche. » — *Aviso: ela pegou umidade; há uma mancha no canto, onde fica a cartela.* Esse detalhe volta no P8: a feirante pergunta pela mancha, e contar o que a dona disse é a evidência opcional em alemão.
- **Favor (mediação).** Ela mostra a legenda da folha, em alemão: « Il y a un mot que je n'ai jamais compris : "Maßstab". Ça veut dire quoi ? » O jogador explica em francês (« C'est l'échelle de la carte »). Qualquer explicação correta serve (« le rapport entre la carte et le terrain »).
- **Ajuda:** 1 lembra os dois fatos do P1 · 3 reabre a fala da feirante no diário · 4 glosa · 5 três respostas prontas, ou a rota do presente sem conversa.
- **Evidência:** fala em `fr`, alvo "explicar intenção de terceiro e tranquilizar"; mediação alemão→francês registrada em `fr`.

### 1.8 Evidência por perfil, lado a lado

| | T (tr A0) | F (fr B1) | V (fr C1) |
|---|---|---|---|
| Prêmio narrativo | mapa na parede, visita, pista nova | igual | igual |
| Leitura | montar um endereço, casar palavra e cor | bilhete com exceção de horário, lista manuscrita | carta com itinerário e subentendido |
| Escuta | duas ou três palavras com gesto | direção em velocidade normal | conversa natural com objeção |
| Fala | frase do cartão | apresentar-se, pedir caminho, entregar | argumentar, explicar um termo |
| Menor percurso sem língua | mostrar bilhete, entregar xícara: conclui, zero evidência | entregar a xícara em silêncio: idem | idem |
| Percurso com ajuda máxima | conclui; só registros assistidos ou de conclusão | idem | idem |

---

## 2. Alternativa local e retorno

### 2.1 Como a cadeia fecha dentro de Freiburg

Enquanto a segunda região não existir no mundo (hoje `fr` e `tr` caem em `genericWorld`; a região francesa está em `mission/122`), os passos P3 a P7 trocam de lugar sem trocar de conteúdo. Três formas, da preferida para a de reserva:

| Forma | Como fica | O que se mantém | O que se perde |
|---|---|---|---|
| **A. O contato vem à feira** | A dona do sebo (ou o tio) aparece como visitante com uma banca no lado sul do Münstermarkt, onde ficam os comerciantes [F2]. O bilhete passa a dizer a banca e o dia. P4 vira andar até lá; P7 some. | Todas as falas na língua do destino, as duas rotas do P6, o substituto (quem veio junto na banca), a evidência em `l-fr` ou `l-tr`. | A viagem em si. O contrato de viagem fica sem teste. |
| **B. Destino como cena** | A viagem abre uma cena em texto ou 2.5D (como os interiores da W23), com os mesmos nós `fr-praca`, `fr-padaria`, `fr-com`. A região existe como fixture de dados, sem mapa 3D. | Tudo de A, mais ida, volta, interrupção e retomada. | O passeio no destino. |
| **C. Correspondência** | A folha chega pelo correio depois de uma resposta escrita: o jogador monta ou escreve um bilhete curto de volta e busca o envelope com o vizinho de banca. | A leitura do bilhete e uma produção escrita. | A conversa falada e o favor. |

Proposta: **A como padrão agora**, **B para provar o contrato de viagem** antes de a região francesa entrar, e **C como rota de reserva** permanente (serve também quando o visitante não está e ninguém o substitui). As três pagam a folha pela mesma chave, então trocar de forma no meio da cadeia não duplica nem perde nada.

A forma A não é inventada contra a cidade: o Münstermarkt real funciona de segunda a sexta das 7h30 às 13h30 e aos sábados até as 14h, fechado aos domingos e feriados [F1]. O visitante segue esse horário; fora dele, vale a rota C ou o recado deixado com o vizinho.

### 2.2 Retorno garantido mesmo sem saldo

1. **A viagem principal não usa saldo.** A passagem de ida e volta entra no P1 como item de missão protegido: não se vende, não se descarta e não se consome na ida.
2. **A volta não depende do item.** Em todo nó do destino há uma saída "voltar para casa" sem requisito e sem custo (no fixture, `voltar-cedo` e `volta`). Se a passagem sumir por defeito, a volta continua aberta; a passagem é enfeite narrativo da garantia, não a garantia.
3. **O diário tem "voltar para casa" em qualquer estado.** Leva ao último checkpoint em Freiburg e mantém tudo o que já foi obtido.
4. **Voltar sem a folha não é derrota.** A cadeia retoma em `pedido2`, com a ida de novo disponível e sem custo.
5. **Interrupção no caminho.** Chegada não confirmada volta à origem; chegada confirmada retoma no destino, sem repetir entrega nem coleta (tabela de falhas da pesquisa anti-softlock).
6. **Gastos no destino são opcionais.** Lembranças, segunda xícara, um livro. Saldo zero desliga o botão de compra e não fecha nenhuma rota: a folha sai por troca com item recebido de graça, por favor, ou pelo substituto.
7. **Se a moeda gastável não for aprovada** (a D-84 ainda diz que a Campanha não tem loja), nada acima muda, porque nenhuma rota principal passa por compra.

---

## 3. Biblioteca de padrões de enigma

Regras comuns:

- **A resposta é uma ação no mundo sempre que possível** (ir, pegar, marcar, entregar). Texto digitado ou falado é conferido por significado: o padrão declara os fatos que a resposta precisa conter, e a forma é livre. Maiúsculas, acentos e trema não contam (`Bächle`, `Bachle` e `Baechle` valem o mesmo).
- **Tudo o que se precisa saber está no jogo**, em pelo menos dois lugares (uma fala e um objeto, ou dois objetos). Cada padrão abaixo diz onde.
- **Errar não gasta nada.** A pessoa reage, a pista continua lá, a tentativa fica registrada.
- **Sem sorte e sem relógio real.** Nenhum padrão depende de sorteio nem de esperar com o app fechado.
- **Níveis:** A0 (escolha com imagem), A1–A2 (frases curtas, glosa em português), B1–B2 (texto e fala normais), C1 (inferência, registro, produção livre).

### 3.1 Entrevista com fatos cruzados

- **Destrava:** o paradeiro de alguém ou de uma coisa. Um marcador novo no diário.
- **Exemplo (P2, antiquário fora da loja).** Três pessoas da feira dizem uma coisa cada: „Montags hat der Brandt zu.“ (*Às segundas o Brandt fecha.*) · „Mittags steht er immer am Wurststand.“ (*Ao meio-dia ele está sempre na banca de salsicha.*) · „Den erkennen Sie am grünen Hut.“ (*Dá para reconhecê-lo pelo chapéu verde.*) Numa segunda, o jogador o acha ao meio-dia na fila da salsicha, de chapéu verde. (A fila do meio-dia pela *Lange Rote* no lado norte é real [F2]; o hábito do antiquário é ficção.)
- **Onde está a informação:** nas três falas, que ficam no diário, e no próprio homem de chapéu na fila.
- **Aceito:** ir até ele; dizer a qualquer feirante onde acha que ele está, com as próprias palavras („beim Wurststand, um zwölf“); esperar a terça e ir à loja.
- **Escala:** A0, duas falas de três palavras com ícone (relógio, salsicha) · A1–A2, as três acima · B1, um dos três se engana e os outros dois permitem perceber · C1, as informações vêm no meio de conversa fiada e uma delas é indireta („Vor eins brauchen Sie es bei ihm gar nicht zu versuchen“).

### 3.2 Bilhete com palavras fora de ordem

- **Destrava:** um endereço ou uma instrução. Um lugar revelado no mapa.
- **Exemplo:** P3-T, as três tiras do bilhete.
- **Onde está a informação:** nas tiras e na foto com a placa da rua.
- **Aceito:** toda ordem em que o trecho-chave fique legível. Em línguas de ordem livre, como o turco, valem as variantes naturais («Harita bende» e «Bende harita var»). Tocar no lugar certo da foto vale como resposta.
- **Escala:** A0, três tiras e uma imagem · A1–A2, cinco ou seis palavras de uma frase · B1, frases inteiras de um parágrafo, com conectivos como pista · C1, não se usa; vira a carta reconstruída (3.5).

### 3.3 Lacuna de palavra cruzada com pista real

- **Destrava:** uma legenda completa no álbum, que mostra onde procurar a peça seguinte.
- **Exemplo (álbum da seção 4.2).** Horizontal, seis letras: „Sie fließen durch die Altstadt. Wer hineintritt, heiratet angeblich nach Freiburg.“ — *Correm pela cidade velha. Quem pisa dentro, dizem, acaba casando em Freiburg.* Resposta: **BÄCHLE**. A lenda é contada pelo turismo oficial da cidade [F3].
- **Onde está a informação:** numa placa ao lado de um Bächle na praça, na fala de um morador que brinca com a lenda quando o jogador passa por cima de um, e nas letras cruzadas das outras palavras.
- **Aceito:** a palavra com ou sem trema; preencher só pelos cruzamentos; tocar num Bächle com a grade aberta ("é isto").
- **Escala:** A0, a palavra aparece inteira ao lado da imagem e o jogador a arrasta para a grade · A1–A2, pista com imagem e primeira letra · B1, pista por definição · C1, pista por alusão ou trocadilho, sem imagem.

### 3.4 Placa, horário e cardápio

- **Destrava:** saber quando e onde algo está disponível. Uma decisão de quando ir ou do que pedir.
- **Exemplos:** a placa da feira („Mo–Fr 7.30–13.30 Uhr · Sa 7.30–14.00 Uhr“, horário real [F1]); o trecho *sauf le lundi* do P3-F; **AÇIK / KAPALI** no P5-T.
- **Onde está a informação:** na placa e no relógio do jogo; o diário guarda a placa depois de vista.
- **Aceito:** agir dentro da janela, a qualquer hora dela. Chegar fora da janela mostra o substituto ou o recado. Perguntar a alguém o horário também vale.
- **Escala:** A0, aberto ou fechado e um número · A1–A2, dias e horas · B1, exceções (*sauf*, *außer feiertags*) · C1, aviso informal com subentendido («je n'y suis guère l'après-midi»).

### 3.5 Carta reconstruída

- **Destrava:** a procedência de uma peça (o texto que aparece na ficha dela) e a pista seguinte.
- **Exemplo:** a carta que acompanha a folha oeste chega em quatro pedaços. Reordenados, contam de quem a dona do sebo comprou o lote e citam um quarto nome, que abre a próxima história.
- **Onde está a informação:** nos conectivos e nas datas dos pedaços, e nas bordas rasgadas, que só casam de um jeito.
- **Aceito:** qualquer ordem em que os dois fatos-chave (quem vendeu, em que cidade) fiquem recuperáveis; onde dois parágrafos são trocáveis, as duas ordens valem. O jogador confirma dizendo ou marcando os dois fatos, sem ter de acertar a ordem inteira.
- **Escala:** A0, não se usa; vira 3.2 · A1–A2, três pedaços com data visível · B1, quatro pedaços com conectivos · C1, manuscrito, uma parte faltando que se infere do resto.

### 3.6 Instrução falada

- **Destrava:** chegar a um lugar ou cumprir um passo físico.
- **Exemplos:** P4-T («Düz gidin. Sonra sağa.») e P4-F.
- **Onde está a informação:** na fala, repetível, no gesto de quem fala e nas placas da rua.
- **Aceito:** chegar por qualquer caminho; pedir de novo; perguntar a outra pessoa.
- **Escala:** A0, dois comandos com gesto · A1–A2, três comandos e um ponto de referência · B1, velocidade normal com correção no meio («non, pardon, la deuxième») · C1, instrução dada de passagem, com ruído de rua.

### 3.7 Descrição associada a objeto

- **Destrava:** receber o objeto certo.
- **Exemplos:** o livro vermelho do P6-T; em alemão, no sebo: „Das Blatt mit dem Turm und dem Fluss.“ — *A folha com a torre e o rio.*
- **Onde está a informação:** na descrição e nos próprios objetos; no A0, na etiqueta escrita na cor.
- **Aceito:** tocar no objeto; descrever de volta para confirmar („Dieses, mit dem Turm?“); pedir que a pessoa aponte (degrau 5).
- **Escala:** A0, um atributo visível · A1–A2, dois atributos · B1, descrição por função ou história („das, was neben dem Kaufhaus hing“) · C1, descrição vaga que exige uma pergunta de volta.

### 3.8 Encomenda

- **Destrava:** um favor cumprido, que vale um item, um serviço ou confiança.
- **Exemplos:** os três livros do P6-F. Na feira: alguém pede „Brot, ein Stück Käse und etwas für den Tisch“ (*pão, um pedaço de queijo e alguma coisa para a mesa*) com um valor máximo.
- **Onde está a informação:** no pedido, que fica no diário, e nas etiquetas das bancas.
- **Aceito:** qualquer conjunto que atenda às restrições. "Alguma coisa para a mesa" aceita flores, vela ou cerâmica. Sem saldo, a pessoa adianta o dinheiro da encomenda.
- **Escala:** A0, um item por imagem · A1–A2, três itens nomeados · B1, restrições (preço, „nichts mit Nüssen“) · C1, pedido impreciso que o jogador precisa esclarecer antes de comprar.

### 3.9 Troca

- **Destrava:** um item que não se compra.
- **Exemplo (P2):** o que o antiquário aceita pela folha sul. A feirante disse no P1 que ele coleciona postais e entregou um repetido; a vitrine dele tem um cartaz „Suche alte Ansichtskarten“ (*Procuro cartões-postais antigos*).
- **Onde está a informação:** na fala da feirante, que fica no diário, e no cartaz.
- **Aceito:** ao menos duas ofertas declaradas (um postal, ou o favor da dedicatória). Recusar uma oferta não fecha a outra. Propor com as próprias palavras („Ich habe eine Karte vom Münster, wäre das was?“).
- **Escala:** A0, entregar o item mostrado na imagem do pedido · A1–A2, „Ich habe …“ mais o nome · B1, propor e ouvir contraproposta · C1, convencer alguém relutante (P6-V).

### 3.10 Receita ou ficha de oficina

- **Destrava:** fabricar algo.
- **Exemplo (oficina da seção 5):** ficha de moldura. „Leiste auf 30 cm schneiden. Vier Stück. Ecken leimen, über Nacht trocknen lassen.“ — *Cortar a ripa em 30 cm. Quatro peças. Colar os cantos e deixar secar de um dia para o outro.*
- **Onde está a informação:** na ficha e nas marcas da bancada (régua, potes etiquetados).
- **Aceito:** unidades equivalentes („30 cm“ e „0,3 m“); passos independentes em qualquer ordem. A fabricação só fecha com tudo certo, então errar a medida não gasta material: a bancada mostra que a peça não encaixa.
- **Escala:** A0, números e imagens dos insumos · A1–A2, verbos no infinitivo e quantidades · B1, condições („erst wenn der Leim trocken ist“) · C1, ficha antiga, com abreviações e um passo omitido que se deduz.

### 3.11 Rota

- **Destrava:** a viagem, ou um caminho mais curto dentro da cidade.
- **Exemplo:** o quadro da estação com duas saídas e uma baldeação. O jogador escolhe uma ligação que chegue antes de a loja fechar.
- **Onde está a informação:** no quadro, no bilhete e no relógio do jogo.
- **Aceito:** qualquer ligação válida. A ligação que chega depois do fechamento também vale e leva ao substituto. Perguntar no guichê.
- **Escala:** A0, um destino com ícone e um horário · A1–A2, tabela simples · B1, baldeação e aviso de atraso por escrito · C1, aviso falado de mudança de plataforma no meio do plano.

---

## 4. Três tipos de coleção

Os nomes dos tipos e das coleções são provisórios.

### 4.1 Conjunto montável (precisa da viagem): o mapa em três folhas

| | |
|---|---|
| **Peças** | Folha norte, folha sul, folha oeste. |
| **Procedência** | Norte: com a feirante, herança de família. Sul: comprada pelo antiquário num lote; a ficha guarda a rota por onde veio (troca, favor ou caixa). Oeste: sebo do destino; a ficha guarda o destino (`fr` ou `tr`), quem entregou e a carta do lote (3.5). |
| **Duas formas de obter uma peça** | Sul: troca, favor ou descoberta. Oeste: troca ou favor, com o titular ou com o substituto. |
| **Recompensa** | Ao montar: o mapa passa a mostrar no minimapa os lugares desenhados nele, inclusive um que não estava lá antes, e abre a pista da história seguinte. Sempre a mesma, sem sorteio. |
| **Na casa e no álbum** | Parede da sala, com o mapa inteiro. No álbum, uma página com as três fichas e a linha do chá, se houve. |
| **Proteção** | As três folhas são itens de missão: não se vendem nem se descartam. |

### 4.2 Álbum de observação (completável só em Freiburg): mosaicos da calçada

Freiburg tem mosaicos redondos de seixos do Reno embutidos na calçada do centro, muitos com o símbolo do ofício da loja em frente. São atribuídos ao calceteiro Alois Krems, no século XIX, e voltaram a ser feitos com a zona de pedestres nos anos 1970 [F4]. A coleção usa a ideia; os desenhos do jogo são próprios, e nenhum mosaico real é copiado.

| | |
|---|---|
| **Peças** | Cinco registros no caderno, um por mosaico da praça e das ruas do slice: padaria, sebo, farmácia, café, casa do jogador. Não são itens: são anotações, com desenho e uma palavra (*Brezel*, *Buch*…). |
| **Procedência** | Onde e quando foi visto, e quem contou o que o símbolo quer dizer. |
| **Duas formas de obter uma peça** | Achar o mosaico andando e examiná-lo; ou ouvir de um morador onde fica (o farmacêutico fala do dele) e ir conferir. O da casa do jogador não existe no começo: é feito na oficina (seção 5) ou encomendado, e fecha o conjunto. |
| **Recompensa** | Com os cinco: as lojas correspondentes ganham marcador permanente no minimapa, e o diário passa a dizer o horário de cada uma. É atalho de orientação, útil em toda quest seguinte. |
| **Na casa e no álbum** | Página dupla do álbum com os cinco decalques. Na soleira da casa, o mosaico próprio. |
| **Pista das faltantes** | A grade de palavras cruzadas do álbum (3.3): cada palavra resolvida mostra a rua do mosaico seguinte. |

### 4.3 Série com história (começa em Freiburg, pode crescer com a viagem): postais da praça

| | |
|---|---|
| **Peças** | Quatro postais antigos, cada um com uma vista (a torre do Münster, o Historisches Kaufhaus, o Kornhaus, um Bächle) e uma mensagem curta no verso. Os prédios são reais [F8]; os postais, quem os escreveu e as mensagens são ficção. |
| **Procedência** | Carimbo fictício com data e lugar, e quem entregou. |
| **Duas formas de obter uma peça** | O postal do Kaufhaus: comprar no sebo ou receber como agradecimento por uma encomenda (3.8). O quarto postal: está no sebo do destino ou, sem viagem, chega pela correspondência (rota C da seção 2.1). |
| **Recompensa** | As quatro mensagens em ordem de data contam uma história curta entre duas pessoas e terminam num endereço. Completar a série abre esse endereço: um convite para conhecer quem guardou a resposta. Com três postais a história já se lê quase toda; o quarto fecha. |
| **Na casa e no álbum** | Estante com suporte de postais, frente ou verso à escolha. No álbum, a história remontada com as lacunas visíveis. |
| **Escala por nível** | A mensagem do verso sai na altura do perfil de alemão: A0 (três palavras e a data), B1 (texto normal), C1 (letra corrida, abreviações da época). |

Nos três tipos: o progresso aparece como "3 de 4", a pista da faltante diz a região e o tipo de lugar sem entregar a resposta, duplicata vira moeda de troca (3.9) em vez de lixo, e a recompensa sai uma vez, pela chave da coleção.

---

## 5. Duas modalidades de negócio, lado a lado

Nenhuma é classe. São dois jeitos de dar destino ao que o loop de exploração traz. Os nomes são descritivos, não finais.

| | **Loja de curiosidades e importação** | **Oficina de transformação** (proposta: molduras e encadernação) |
|---|---|---|
| **Papel no loop** | Dá saída ao que sobra das viagens e motivo para voltar aos fornecedores. | Transforma peças e materiais em coisas que ficam na casa; dá destino às coleções. |
| **Insumos** | Duplicatas de coleção, objetos comprados no destino, achados locais. | Ripas, vidro, papelão, linha, cola, papel; e a peça do cliente (a folha, o postal, o caderno). |
| **De onde vêm** | Fornecedores fixos abertos por quest (o sebo do destino vira fornecedor depois da cadeia-piloto), e o antiquário. | Bancas do lado sul da feira e uma serraria fictícia; parte se acha explorando. |
| **Demanda de NPC** | Quadro de procuras: "procuro um postal com o Schwabentor", "um presente para minha irmã que gosta de chá". Lista declarada, finita, renovada pelo calendário do jogo. Sem sorteio de preço. | Encomendas com medida e prazo de jogo: emoldurar um diploma, encadernar o caderno de receitas da padaria, fazer o suporte dos postais. Lista declarada, finita. |
| **Fabricação** | Quase nenhuma. Preparar a peça é escrever a etiqueta: o que é, de onde veio, de quando. | Ficha de oficina (3.10): medir, cortar, colar, esperar. Transação atômica: ou sai a moldura e somem os insumos, ou nada muda. |
| **Saída** | Venda ao NPC que procurava: moeda, uma relação e às vezes uma pista ("meu avô tinha um desses, veio de…"). | Objeto durável: moldura na parede (abre mais lugares de exposição em casa), caderno encadernado (vira o álbum de uma coleção), encomenda entregue (moeda e relação). |
| **Língua em uso** | Entender o que o cliente quer (3.7), contar a procedência, combinar preço, pedir ao fornecedor na língua dele. | Ler a ficha (3.10), anotar medida e prazo ditos pelo cliente, explicar opções e atraso. |
| **Liga com a viagem** | Forte: o estoque interessante vem de fora. | Fraca: funciona toda em Freiburg. |
| **Liga com as coleções** | Média: duplicatas saem, peças faltantes às vezes entram por um cliente. | Forte: cada coleção montada pede moldura, suporte ou álbum. |
| **Pede do motor** | Catálogo com procedência, quadro de demanda, preço fixo por item. | Receita com transação atômica, bancada como interface 2D, objeto colocável em casa. |
| **Risco de virar moagem** | Comprar e revender em volume. Freio: cada procura é única, o preço vem do catálogo, e o que paga a mais é a etiqueta certa, não a quantidade. | Fabricar em série para vender. Freio: só se fabrica contra encomenda ou para uso próprio, e cada ficha dá um objeto com lugar definido. |
| **Risco de travar** | Fornecedor ausente: segunda fonte local para todo item pedido em quest. | Insumo esgotado: insumos de quest são repostos na banca e erro não gasta material. |
| **Primeira demo** | Três procuras, dois fornecedores (um no destino), seis itens. | Três fichas, três encomendas, uma delas do próprio jogador (a moldura do mapa). |
| **O que observar no playtest** | O jogador volta ao destino por causa de uma procura? Escreve a etiqueta com gosto ou pula? | O jogador faz a moldura sem ninguém pedir? Lê a ficha ou vai por tentativa? |
| **Ações que podem virar skill (sem nome fechado)** | Avaliar procedência, comerciar. | Fabricar, ler ficha, medir. |

**Leitura:** a oficina prende melhor ao que já se desenhou (toda coleção termina num objeto em casa) e não depende de segunda região. A loja dá a melhor razão para viajar de novo, mas só brilha com dois destinos e um catálogo maior. Proponho prototipar as duas com o mesmo tamanho (três pedidos cada) e deixar o playtest decidir a ordem. A oficina também podia ser de cerâmica ou de brinquedos de madeira; molduras entram primeiro só porque servem ao mapa.

**Restaurante (alternativa citada, não desenhada).** Caberia como negócio de serviço: insumos perecíveis da feira, pedido oral, entrega. Fica de fora desta comparação porque pede relógio apertado e repetição de turno, o contrário do ritmo de exploração, e porque cozinhar não é prioridade do dono. Volta a ser candidato se o playtest mostrar gosto por atendimento.

---

## 6. NPCs da cadeia

Os nomes são os do fixture `pilot.ts` ou propostas novas, todos provisórios. Horários em relógio do jogo. Os da feira seguem o Münstermarkt real [F1]; os das lojas são ficção.

| Papel (nome provisório) | Entrega | Onde e quando | Se ausente | Consequência que fica |
|---|---|---|---|---|
| **Quem pede** · feirante (Frau Yilmaz) | Pista (o pedido), itens (folha norte, bilhete, presente, postal repetido, passagem; no perfil T, o cartão de frases) | Banca no lado sul da feira: seg–sex 7h30–13h30, sáb 7h30–14h | O vizinho de banca tem o pacote. Domingos e feriados: recado preso na banca fechada e pacote na casa do jogador | Lembra que o mapa foi completado e por qual destino; passa a cumprimentar pelo nome; vira origem da história seguinte. Se o jogador contou a viagem, ela cita um detalhe depois |
| **Vizinho de banca** (Herr Meier) | Serviço (diz onde ela está, guarda e entrega o pacote); pista de onde achar o antiquário ao meio-dia | Banca ao lado, mesmo horário | Não é obrigatório: o recado na banca cobre | Passa a tratar o jogador como conhecido da feira; primeiro a oferecer uma encomenda (3.8) |
| **Antiquário** (Herr Brandt) | Item (folha sul); depois, serviço (compra e vende papéis) | Sebo na rua do mercado: ter–sáb 10h–18h; meio-dia na fila da salsicha | Aviso na porta e caixa de retiradas (P2, rota de descoberta) | Guarda a rota usada: quem leu a dedicatória ganha o desconto de quem "tem bons olhos"; quem trocou, uma procura a mais no quadro. Vira fornecedor e cliente da loja (seção 5) |
| **Contato no destino** · dona ou dono do sebo (Mme Laurent / Selim Bey) | Item (folha oeste), carta do lote, cena do chá | Francês: de manhã, menos às segundas. Turco: 10h–18h | Filho ou filha na loja, com a mesma folha e as mesmas duas rotas | Vira fornecedor fixo; lembra o presente e o chá; na visita seguinte pergunta pela feirante |
| **Substituto no destino** (Théo / Elif) | O mesmo item, pela mesma chave | Sempre que o titular falta | Se os dois faltarem por defeito de agenda: rota C (correspondência) | Fica conhecido; em visita futura atende sem apresentação |
| **Passante** (sem nome, papel fixo) | Serviço (direção) | Sempre há um na parada | Placas da rua | Nenhuma |
| **Diário** (não é pessoa) | Objetivo, último fato, pistas vistas, "voltar para casa" | Sempre | — | Guarda o maior degrau de ajuda usado em cada passo |

Regra para todos: quem entrega peça de missão tem substituto ou rota sem ele, e a rotina nunca deixa uma etapa principal fechada por mais de um dia de jogo.

---

## 7. Pontos para curadoria do dono

Nada abaixo está decidido. Em cada linha, a primeira opção é a usada neste texto.

| # | Ponto | Opções em aberto |
|---|---|---|
| 1 | Nome da cadeia | "O mapa da feirante" (fixture) · "As três folhas" · sem título, só o nome de quem pede |
| 2 | Quem pede | Feirante que também coleciona (fixture) · colecionador com loja própria (texto do backlog) · alguém da biblioteca |
| 3 | Nomes dos NPCs de Freiburg | Frau Yilmaz, Herr Meier, Herr Brandt (fixture) · outros nomes comuns da região · grafia Yılmaz, com a letra turca, ou Yilmaz, como se escreve na Alemanha |
| 4 | Nomes no destino | Mme Laurent e Théo (fixture) · Selim Bey e Elif (proposta) · outros |
| 5 | Loja do contato | Sebo nos dois destinos (proposta) · padaria no francês (fixture) |
| 6 | Presente da troca | Xícara de cerâmica da feira (proposta) · morangos (fixture) · outro produto que aguente a viagem |
| 7 | Objeto da coleção principal | Mapa ilustrado em três folhas · catálogo com estampas · álbum de receitas regionais |
| 8 | Com quem fica o mapa | Com o jogador, e a feirante vem ver (fixture e este texto) · original com ela e cópia na casa do jogador |
| 9 | Lugar do fixture turco | Rua sem cidade nomeada · bairro de Istambul perto do mercado dos sebos · cidade menor |
| 10 | Lugar do destino francês | Saint-Claire (id da #122) · cidade real da Alsácia quando a região for integrada |
| 11 | Tratamento em alemão | *Sie* entre adultos que não se conhecem · *du* na feira depois da primeira quest |
| 12 | Cena do chá | Fica, opcional · sai · vira café no destino francês também |
| 13 | Nomes dos tipos de coleção | Conjunto, álbum de observação, série · peças, caderno, cartas · sem nome de tipo na interface |
| 14 | Coleção só de Freiburg | Mosaicos da calçada · etiquetas das bancas · placas e fontes |
| 15 | Tema da oficina | Molduras e encadernação · cerâmica · brinquedos de madeira · marcenaria leve |
| 16 | Ordem dos negócios | Protótipo das duas e decisão no playtest · oficina primeiro · loja primeiro |
| 17 | Nomes dos negócios na interface | "Loja" e "Oficina" · nome próprio dado pelo jogador · nenhum até o playtest |
| 18 | Skills que nascem das ações | Sem nome por ora · candidatos: avaliar, comerciar, fabricar, investigar, coletar (verbos do backlog) · os nomes atuais de `levels.ts`, se algum servir |
| 19 | Classes | Nenhuma · "ofício" ligado ao negócio escolhido · decidir depois do playtest |
| 20 | Rótulo do perfil sem histórico | "Do zero" · "Iniciante" · "A0" |
| 21 | Rótulos da evidência na interface | "Sozinho" e "com ajuda" · "independente" e "assistida" · não mostrar ao jogador |
| 22 | Evidência A0 por escolha com imagem | Conta só como primeiro encontro (proposta) · conta como reconhecimento pleno |
| 23 | Abrir o cartão de frases no desafio | Conta como ajuda (proposta) · livre no A0 |
| 24 | Alternativa local padrão | Contato visita a feira · destino como cena · correspondência |
| 25 | Palavras cruzadas | Só no álbum (proposta) · também em quests · fora |
| 26 | Moeda | Sem compra nas rotas principais (proposta, compatível com a D-84 atual) · com nome e preços depois da decisão sobre moeda gastável |

---

## 8. Frases para revisão nativa

Nenhuma fala deste documento passou por falante nativo. As de maior dúvida:

| Língua | Frase | Dúvida |
|---|---|---|
| tr | «Freiburg'dan geliyorum.» | Harmonia do sufixo com nome estrangeiro (*-dan* ou *-tan*). |
| tr | «Kırmızı kitap, lütfen.» | Um livreiro diria «Kırmızı kitabı verir misiniz?»; a forma curta foi escolhida pelo nível. |
| tr | «Sahaf Selim, Çınar Sokak No: 3.» | Forma do endereço num bilhete à mão (*Sokak*, *Sokağı*, *Sk.*). |
| tr | «Babam burada değil. Ben Elif.» | Naturalidade da apresentação. |
| tr | «Bende harita var» como variante de «Harita bende» | O sentido muda um pouco (tenho um mapa / o mapa está comigo); conferir se vale aceitar. |
| tr | «Hoşça kalın.» / «Güle güle.» | Quem diz qual; conferir o registro numa loja. |
| tr | «Çay ister misiniz?» · «Hayır, teşekkür ederim.» | Jeito mais comum de recusar com educação. |
| fr | « Je n'y suis guère l'après-midi » | Registro: soa antiquado demais para uma dona de sebo de hoje? |
| fr | « le lundi, comme tout le monde ici, je ferme » | Hábito de comércio local, presumido. |
| fr | « Oh, il ne fallait pas ! » | Adequado entre desconhecidas? |
| de | „Wer hineintritt, heiratet angeblich nach Freiburg.“ | *nach Freiburg heiraten* é idiomático, mas regional; alternativa: „… heiratet einen Freiburger oder eine Freiburgerin.“ |
| de | „Abholungen liegen in der Kiste neben der Tür.“ | Um lojista talvez escrevesse „Abholware“ ou „Bestellungen“. |
| de | „Was bekomme ich dafür?“ | Tom: seco demais para a primeira fala? |
| de | „Mittags steht er immer am Wurststand.“ | *Wurststand* ou *Wurstbude* no uso local. |

---

## 9. Fontes

| # | Fato usado | Fonte |
|---|---|---|
| F1 | Münstermarkt: seg–sex 7h30–13h30, sáb 7h30–14h, fechado aos domingos, feriados e na Assunção | https://muenstermarkt.freiburg.de/service/allgemeine-informationen |
| F2 | Lado norte com produtores da região (verdura, queijo, carne, pão); lado sul com cerâmica, escovas e chapéus; *Lange Rote* com fila ao meio-dia no lado norte | https://visit.freiburg.de/muenstermarkt |
| F3 | Bächle como marca da cidade velha; lenda de que quem pisa num deles casa com alguém de Freiburg | https://visit.freiburg.de/en/discover/sightseeing/old-town |
| F4 | Mosaicos de calçada em seixos do Reno, com símbolos de ofício, atribuídos a Alois Krems, retomados nos anos 1970 | https://en.wikipedia.org/wiki/Cobblestone_mosaics_(Freiburg_im_Breisgau) (fonte secundária; o verbete cita o livro *Pflastermosaiken in Freiburg*, de Willim e Buhl, 1999, não consultado) |
| F5 | Sahaflar Çarşısı: mercado histórico de livros velhos e novos em Fatih, Istambul, junto à mesquita de Beyazıt | https://tr.wikipedia.org/wiki/Sahaflar_Çarşısı (fonte secundária) |
| F6 | Cultura do chá (*çay*) como hospitalidade e convívio, inscrita pela UNESCO em 2022 (Azerbaijão e Turquia) | https://ich.unesco.org/en/RL/culture-of-ay-tea-a-symbol-of-identity-hospitality-and-social-interaction-01685 |
| F7 | Nome francês da cidade: Fribourg-en-Brisgau | https://fr.wikipedia.org/wiki/Fribourg-en-Brisgau (título do verbete, visto pelo link entre idiomas do verbete alemão; fonte secundária) |
| F8 | Münster, Historisches Kaufhaus e Kornhaus na Münsterplatz | [pesquisa-episodios-historicos.md](pesquisa-episodios-historicos.md), fato F1845-09, com as fontes oficiais de lá |

Não foi possível confirmar em fonte oficial: quais símbolos aparecem em quais mosaicos reais (por isso os do jogo são próprios) e a venda de mel ou brinquedos de madeira na feira (por isso o presente é de cerâmica, categoria citada em F2).

Ficção, e não fato: todas as pessoas, lojas, ruas (Marktgasse, rue des Tanneurs, Çınar Sokak), o mapa, os postais, as cartas e os hábitos dos personagens.

**Sobre jogos existentes.** Nenhum texto, nome, personagem, quest ou arte veio de jogo comercial. Os padrões da seção 3 são formatos genéricos de enigma (ordenar, cruzar depoimentos, ler placa, seguir instrução), montados aqui com conteúdo próprio. A ideia de aprender uma palavra pela etiqueta na cor (P6-T) segue a direção do backlog de testar o significado por ação no mundo, com pista redundante.

---

## 10. Rastreio e conferência

| Requisito (numeração canônica) | Onde este documento contribui |
|---|---|
| RPG-16 inventário e itens | Itens protegidos (folhas, passagem), cartão de frases como item, procedência nas fichas (seções 2.2, 4) |
| RPG-17 coleções e fabricação | Três tipos, uma local e uma com viagem, duas formas de obter peça, ficha de oficina atômica (seções 4, 3.10, 5) |
| RPG-18 motor resiliente | Substitutos, rotas sem língua, retorno, ajuda por passo (seções 1.3, 2.2, 6) |
| RPG-19 aventura entre idiomas | Perfis T, F e V, alternativa local, evidência por língua da interação (seções 1, 2.1) |
| RPG-20 curadoria de enigmas, coleções e comércio | Onze padrões, três coleções, dois negócios comparados (seções 3, 4, 5) |
| RPG-21 diretor | Dificuldade da missão fixa e língua variável por perfil; variantes por nível em cada padrão (seções 1.1, 3) |
| RPG-13 curadoria editorial | Lista de pontos abertos e frases para revisão (seções 7, 8) |

Conferência contra os critérios de aceite da issue:

- **O perfil T chega ao mesmo prêmio sem leitura ou fala acima do nível.** Todo passo T tem uma ação sem fala (mostrar o bilhete, entregar a xícara, tocar no objeto) e o degrau 5. A ajuda usada sai como assistida ou só conclusão (1.3, 1.5).
- **Todo enigma é inferível e tem resposta alternativa.** Cada padrão da seção 3 traz "Onde está a informação" e "Aceito" com pelo menos duas respostas.
- **Nenhuma classe, skill ou nome de sistema é definitivo.** Seção 7, linhas 13 e 17 a 21.
- **Frases curtas, com dúvidas marcadas.** Seção 8.
- **Fatos culturais com fonte; nada copiado.** Seção 9.
- **Só arquivos em `docs/`.**

Suposições feitas sem consulta: o perfil avançado é em francês (podia ser em alemão, mas o destino é o que varia); o registro de evidência tem três tipos, e não dois, para separar "fez com ajuda" de "só confirmou"; a passagem de ida e volta entra no P1; a alternativa local padrão é a visita do contato à feira.

O que as próximas partes podem pegar daqui: r4t3 e r8t2, os estados novos a simular (rota C de correspondência, substituto ausente, volta sem a folha, saldo zero); r4t1 e r8t1, os campos de evidência de 1.3 e o tipo "só conclusão"; r5r5t4, os onze padrões como base da biblioteca de desafios; r4t5, as frases da seção 8.
