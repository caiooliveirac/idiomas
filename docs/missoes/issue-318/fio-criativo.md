# Fio criativo · A lanterna da segunda cadeira

**Freiburg é um lugar para onde se volta.** A recompensa é ter uma história com alguém, não adquirir todas as peças. A porta conhecida ganha um significado novo depois de uma visita. Aventura fictícia da #318, irmã da #317.

### Premissa e elenco

A relojoeira **Frau Sommer** recebeu do **Herr Brandt** uma lanterna antiga de vidro vermelho, vinda de uma caixa dos pertences de Emil Berger, seu antigo mestre. Ela a oferece ao jogador, curiosa sobre a origem. No fundo: **Ein Platz ist frei.** (Há um lugar livre.); no recibo de dezembro de 1998: **Abholung nach Ladenschluss** (retirada após o fechamento). Brandt identifica o comprador. **Dr. Lenz** consulta uma fotografia de família cedida ao arquivo: a mesma lanterna na janela da oficina, duas cadeiras e uma segunda xícara. Pede contexto à filha de Emil. **Toni Wehrle**, entalhador, participa só do epílogo natalino. Emil e a filha existem nos vestígios: nenhum NPC, corpo ou voz novos.

### Dois tempos

- **I — O vidro vermelho.** Curiosidade: entrar, pegar, virar, ler, cruzar pistas e propor uma hipótese diante da fotografia. Lenz aceita hipóteses sem fingir certeza. A escolha é afetiva: levar a lanterna para casa, deixando a foto na janela de Sommer; ou devolver a luz à oficina e ficar com a fotografia emoldurada, com a inscrição no verso. **Casa** e **Pessoas** guardam consequências diferentes. Nenhuma escolha vale mais pontos. O Diário deixa o fio da carta à vista.
- **II — Depois do expediente.** Após dois novos dias **jogados**, o bule espera na bancada. Sommer comenta o destino da peça. Antes de ler a carta, quer anotar a gravação num cartão: a foto sugere a frase, sem entregá-la; se não vier, consultam a anotação. **Segredo:** Emil acendia a lanterna para a própria aprendiz, que voltava sozinha à noite e não ousava pedir para ficar para jantar. Ela achava que ele esperava a filha. Agora entende o gesto e mantém a segunda cadeira livre para outras pessoas. Ficar para o chá ou despedir-se; no Weihnachtsmarkt (também em reprise), Toni oferece uma estrela de madeira. Nenhuma cobrança por ausência, nem por esquecimento.

### As mesmas portas, a mesma cidade

Reaproveitar `de-altstadt`, `LUGARES.werkstatt` (Konviktstraße: porta, bancada, janela), `antiquariat` (balcão), `archiv` (sala de leitura; prédio `arquivo` no mapa 3D) e `rathausplatz` (banca sazonal). Na r2t3, a ref `origin/mission/317` estava no ancestral 358edb1; #326/#330/#335 em `origin/main` já tratam portas, fachadas HD e abertura da Aventura/Ofício. `Interior.tsx` abre atividades sobre o mundo. Aqui as transições são cenas no Diário; não mudar geometria, destino de porta ou rotina.

Geografia condensada e visitas ficcionais; fatos conferidos: [Konviktstraße, comércio na Altstadt](https://visit.freiburg.de/entdecken/shopping/shopping-highlights/shopping-in-der-konviktstrasse), [consulta/reprodução autorizada no Stadtarchiv](https://www.freiburg.de/pb/%2CLde_CH/2540143.html), [artesanato e Rathausplatz no Weihnachtsmarkt](https://weihnachtsmarkt.freiburg.de/). A oficina, recibo, foto, carta e pessoas da trama são ficção, não registros históricos.

### Norte para as próximas partes

`packs/lanterna.ts` exporta `LANTERNA_TERMOS` (inscrição, recibo, fala) e `LANTERNA_REENCONTROS` (nó `pergunta`, Frau Sommer, `werkstatt`, língua de, resposta, pista e rotas). Na r2t3 a seleção semântica era reconhecimento voluntário, **não produção nem nota FSRS**; r2t4 usa #324/#325 sem mudar o segredo nem exigir acerto. Preservar A1 (chave A0), B1 e glosas. Revelar a frase só após tentativa ou pela anotação (`lembrou` ou `anotacao`), nunca antes de pedir a resposta.

Fora: outro relógio, inventário/agenda paralelos, simulação de fome/solidão, prazo punitivo, novas malhas ou interiores. Contribui para RPG-03/08/13/16/18/23/25/28/29/31 sem fechar o backlog; r2t4 integra RPG-09, r2t5 lapida jogando e r2t6 revisa a pedagogia.

**Costura r2t4 entregue:** [r2t4-costura.md](r2t4-costura.md). A escolha semântica sem card vencido continua só narrativa. Com a inscrição contextual vencida, a mesma pergunta abre uma tentativa do adaptador, com saída livre pela anotação.

- **r2t5 — Funcionou:** Sommer abre a porta lembrando a escolha e os dias desde o gesto real; a foto é uma pista, não um gabarito; o bilhete e o comentário sobre a peça à vista continuam na Casa, e chá, hipótese e estrela são opcionais. [Jogadas e antes/depois](../../evidencias/issue-318/r2t5/README.md).
- **r2t5 — Depois:** testar diversão com pessoas e voz/hardware real; a r2t6 deve olhar o primeiro agendamento voluntário em Cards e a rigidez da resposta lexical (uma frase livre contendo a inscrição não é necessariamente aceita). Não alterei a regra da nota da r2t4.
- **r2t5 — #317:** em `36b454d`, manter Uhrenwerkstatt Sommer (`werkstatt`, campainha/porta/bancada/janela), Antiquariat Brandt (`antiquariat`, balcão, NÃO o Leseraum condicionado do relógio), Stadtarchiv (`archiv`/lote `arquivo`) e banca de Toni no Rathausplatz; a despedida natalina fica na banca. São cenas do Diário, não novas portas físicas. A segunda cadeira é um motivo comum; não confundir Emil/lanterna com Hanna/Élise/relógio. O bilhete nasce da flag `lanterna-carta-aberta`, sem novo inventário.
