# W24 / missão #342, parte t3 — Fatos e lendas de Freiburg (#347)

Fatia da frente de história viva (RPG-20, RPG-25, RPG-27, RPG-30 e RPG-31). Complementa o mapa de execução de RPG-01–31, sem fechar os requisitos inteiros nem modificar as quests existentes. O Diretor de Mundo, as famílias de situações e o Almanaque são entregas das demais partes da #342.

## Contrato para o Diretor e os autores

Catálogo inicial: `src/data/rpg/cultura/de-freiburg.json`. É estático, versionado e não depende de rede para jogar. Os IDs `fato-fr-…` são **canônicos** e podem integrar `origem.fatos` das situações. Não renomeá-los nem reciclá-los para um fato diferente.

```ts
import { buscarFatos, fatoPorId, rotulo } from '.../lib/rpg/cultura'

const fatos = buscarFatos({
  lingua: 'de', cidade: 'freiburg',
  lugar: 'gerberau', tema: 'água',
  data: new Date(), nivel: 'A2',
  excluir: ['fato-fr-baechle-dreisam'],
  n: 2, seed: '2026-12-05:minha-situacao',
})
const fontes = fatos.map(f => ({ id: f.id, etiqueta: rotulo(f.classe), fontes: f.fontes }))
const portao = fatoPorId('fato-fr-martinstor-reforma')
```

- `lingua` e `cidade` selecionam catálogo; sem catálogo, retorna vazio. `de-altstadt` é um alias de `freiburg`; novas cidades/línguas ganham arquivos e uma entrada no registro de catálogos.
- `lugar` aceita ID de `LUGARES` **ou nome real**, inclusive listas (qualquer dos lugares). `tema`/ `classe` também aceitam um valor ou lista. Os filtros se acumulam (interseção entre grupos). Temas em português, comparação sem diacríticos/maiúsculas. `excluir` é lista ou conjunto de IDs. Semente estável, sem `Math.random`.
- `data` aceita Date local ou AAAA-MM-DD local. Janelas sazonais vêm de `WORLD_EVENTS` (em particular, Fasnet móvel pela Páscoa), e não de datas novas inventadas. Fora da janela sazonal, enunciados festivos não são recuperados. Horários/dias semanais não descrevem uma feira fechada. Aniversários MM-DD dão prioridade no dia, mas a informação histórica continua pesquisável no resto do ano. Omitir data para pesquisa/almanaque sem restrição sazonal.
- `anoDaCena` é o corte histórico: nenhum limite superior de `periodo`, nem `conhecidoDesde` (quando indicado), pode ser posterior. Se a data passada pertence ao ano da cena, também respeita dia exato do fato. Intervalo só entra **quando todo o intervalo já aconteceu**; é uma decisão conservadora, p.ex. a reforma dos Bächle de 1840–1858 não serve como fato concluído em 1845. `periodo.precisao: atual` significa registro contemporâneo, **não ano de origem**. Tradições de origem não datada ficam no registro contemporâneo.
- `nivel` opcional: até A2, recupera frases A2 com glosa; B1+ também permite B1. Sem nível, o gerador pode escolher entre todas as falas. Alemão moderno adaptado à aprendizagem (não fingir transcrição de fala medieval).
- `fatoPorId(id, lingua?, cidade?)` resolve a referência do Diretor. Etiquetas disponíveis: `documentado`, `tradicao`, `lenda`, `hipotese` e `ficcao`. A última é reservada para invenções do jogo, **não** para as entradas históricas. Usar `rotulo('ficcao')` em objetos/personagens/enredos inventados; não acrescentar o diálogo de um NPC ao catálogo como testemunho real.
- Se `sensivel: true`, a busca normalmente **exclui** a entrada. `incluirSensiveis: true` só em leitura voluntária de memória, sem humor, enigma leve, prêmio ou competição. A busca por ID é acesso editorial direto: o consumidor deve ler e respeitar `contexto`.
- `certeza` (`alta|media|baixa`) qualifica o enunciado; alta certeza de um costume/uma lenda significa alta confiança de que esse relato existe, não que seu conteúdo fantástico seja literalmente verdadeiro.
- `contexto` e `usoNarrativo` são parte do contrato. Um gerador não deve deduzir uma pista certa além do que a evidência sustenta. Não usar números de inventário, listas de convidados, cartas ou objetos fictícios como se estivessem no arquivo real.

### IDs úteis para composição

| Gancho | IDs (prefixo `fato-fr-` omitido) |
| --- | --- |
| Água e barquinho | `baechle-origem` (hipótese), `baechle-funcoes`, `baechle-dreisam`, `baechle-casamento` (tradição), `baechle-barquinhos`, `baechle-limpeza`, `baechle-beira-rua`, `gerberau-oficios` |
| Fotografia sem data | `martinstor-medieval`, `martinstor-reforma`, `schwabentor-medieval`, `arquivo-fotos-planos`, `arquivo-catalogo`, `arquivo-jornais`, `schlossberg-desenho-1827` |
| Medidas de pão e ofício | `muenster-brotmasse`, `muenster-pao-preco`, `muenster-elle`, `guilda-padeiros-elefante`, `padaria-agua-1425` |
| Oficial em andança | `walz-andanca`, `walz-vestes`, `guildas-1293`, `guildas-1388` (não são as guildas carnavalescas) |
| Episódios históricos | `fundacao-1120`, `universidade-1457`, `universidade-aulas`, `trem-1845` |
| Festa | `fasnet-*`, `advento-*`, `lange-rote-1949`, `lange-rote-cebola` |
| Memória, opt-in | `sinagoga-1938`, `bombardeio-1944`, `sinagoga-memorial` |

## Curadoria e novas entradas

Em 05/12/2026 foram abertas as quatro fontes prioritárias: [Bächle](https://visit.freiburg.de/en/freiburger-baechle), [Stadterlebnis](https://visit.freiburg.de/en/stadterlebnis-freiburg), [fundos municipais](https://www.freiburg.de/pb/235796.html) e [ActaPro](https://stadtarchiv.freiburg.de/actaproweb/index.xhtml). Cada registro inclui URL, instituição, data, paráfrase, tipo de fonte e estado de verificação da evidência específica. Outras instituições: prefeitura e seu serviço de água, universidade/Uniseum/biblioteca, Universität Konstanz, Bäckerinnung, Narrenzunft, organizadores dos mercados, comissão alemã da UNESCO, Münsterbauverein, Städel Museum.

Decisões de veracidade:
- A [prefeitura](https://ese.freiburg.de/pb/622004.html) não documenta ano exato de criação dos canais. Por isso a associação à fundação foi classificada como **hipótese**, e o casamento como **tradição** com a formulação de dito popular. As datas 1120 e 1845 foram **reaproveitadas**, sem repetir a pesquisa #168/#180: ver `docs/rpg-visao-backlog.md` e `packs/historia-trem.ts`. Fontes herdadas têm nota com a data do registro anterior. Na busca incidental de fotografias surgiu no resultado de busca [uma ficha do Augustinermuseum](https://onlinesammlung.freiburg.de/en/object/F18DAAAC4AC63C99EBBFB09FFAFA7606) com 23/07/1845 (não conferida integralmente), divergente de 30/07 no pack; mantida a cronologia anterior com certeza média e anotação, sem usar a fotografia como prova do dia. Recomenda-se a conciliação em futura revisão editorial antes de tornar o dia exato uma pista indispensável.
- No ActaPro há descrições gerais de fundos e poucos itens descritos, não um repositório integral de scans. Não atribuir licença de reutilização ao conjunto do arquivo.
- A única peça com direitos de imagem confirmados e incorporada como referência de acervo nesta fatia é [o desenho de Hessemer, Städel, 4847 Z](https://sammlung.staedelmuseum.de/de/werk/das-muenster-in-freiburg-im-breisgau), cujo registro informa Public Domain. O título e a inscrição divergem sobre o dia de setembro de 1827; só o ano foi registrado. As fichas de fotos do Augustinermuseum e LEO-BW não abriram integralmente (bloqueio/intermitência); ficaram **fora** do catálogo de acervo, em vez de afirmar fatos/licenças com base em resultado de busca. Não foram copiadas imagens.
- O texto e as frases são formulações próprias e a glosa acompanha a frase, não uma transcrição de uma fonte. Nenhuma cena ficcional é evidência histórica. Revisão de falante nativo segue pendente (RPG-13, como nas demais falas do piloto).

Pipeline Node 24 (funciona também no Node 22 atualizado do CI):

```sh
node scripts/rpg/cultura.mjs validar
node scripts/rpg/cultura.mjs validar /tmp/lote-curado.json
node scripts/rpg/cultura.mjs incorporar /tmp/lote-curado.json
node scripts/rpg/cultura.mjs sugerir wikidata "Freiburg Martinstor" > /tmp/candidatos.json
# Opcional, somente se EUROPEANA_API_KEY já estiver configurada fora do repo:
node scripts/rpg/cultura.mjs sugerir europeana "Freiburg Martinstor" > /tmp/candidatos-europeana.json
```

`incorporar` aceita array com o mesmo esquema do catálogo. Usa o mesmo validador do jogo e as tabelas reais de lugares/eventos; recusa campos ausentes, IDs duplicados, período inválido, fontes ausentes, documentado sem evidência institucional, URLs inválidas, calendário/lugares desconhecidos etc. Grava o arquivo só depois da validação de todo o lote unido. Não substitui registros existentes; mudanças de classe exigem revisão explícita no JSON. `verificacao: indisponivel` implica certeza baixa + nota; `herdada` também exige nota. Veracidade e direitos não podem ser inferidos automaticamente de uma URL: conferência editorial continua indispensável.

Sugestões de Wikidata e [Europeana](https://www.europeana.eu/pt/apis) saem apenas em stdout, sem esquema completo de fato, sempre hipótese/baixa; **não são importáveis automaticamente**. É preciso abrir o registro e a fonte institucional, checar direitos do item (não só metadados do agregador), completar a evidência e curar a frase. Não há chaves no repo nem consultas externas durante o jogo/teste.

## Experiência na Cidade

Duas lembranças por dia por idioma/cidade. Primeiro, uma entrada pertinente a evento/efeméride, quando houver; outra ligada a um lugar atualmente ocupado por âncoras/visitantes/residentes, com preferência por inéditas. Sem festa, prioriza lugares. O calendário e o instante da primeira abertura não se transformam em obrigação de entrar. Fora da janela ou saturado o conjunto, volta às lembranças mais antigas elegíveis, nunca a uma lista de perdas.

O save `rpg/cultura/vistos` contém `cidades[lingua-cidade] = { dia, hoje, vistos }`; `hoje` fixa a seleção ao reabrir a aba, `vistos` guarda IDs em ordem de recência. O idioma selecionado limita os dados para não misturar o léxico. UI em português, áudio pelo `speak` existente, palavras pelo `TapText`/WordSheet (marcações já passam por logEvent). Mostrar uma curiosidade/escutar não prova domínio: nada emite XP, recompensa, item ou evento de proficiência adicional.

## Crítica e refinamento (D-70)

### Ciclo 1 — curadoria e recuperação

- Implementação: lote inicial de 55 registros, períodos e consulta determinística.
- Crítica: o enunciado sobre a origem dos Bächle se baseia em hipótese de historiadores modernos, embora o período investigado seja medieval. Apenas cortar pelo ano do evento deixaria um NPC de 1845 falar sobre pesquisa posterior. Outro registro (capitel colorido) tem a mesma distinção, e a descrição da atividade de Natal não evidencia uma tradição histórica.
- Refinamento: `conhecidoDesde` adicional para achados/hipóteses de atestação posterior, precisão aproximada para períodos não exatos, atividade da padaria infantil classificada como documentada, teste de exclusão em 1845. Registros fotográficos cujas páginas não abriram ou não permitiram verificar direitos não viraram acervo; peça do Städel consultada, com ano em vez de dia divergente.

### Ciclo 2 — Cidade, memória e evidência

- Implementação: primeiro cartão do dia prioriza festa/efeméride e segundo usa lugares ocupados; save diário e UI real integrada.
- Crítica: a primeira captura da Fasnet após dois meses de ausência tinha o bloco de novidades, que empurrava a segunda entrada para fora da área visível. A reabertura imediata também podia anteceder a gravação atrasada do estado de novidades. Durante revisão da memória, a leitura remota indisponível não deve zerar a lista vista.
- Refinamento: teste de navegador espera o save, reabre no mesmo dia e comprova IDs estáveis; captura mostra ambas as entradas. Separado erro de leitura do estado ausente; erro não sobrescreve histórico. Revalidação dos IDs do dia após alterações de catálogo/nível. Clique em palavra, idioma de áudio e persistência verificados. Testes do catálogo e da CLI executados separadamente; após o primeiro typecheck, os testes de CLI passaram ao harness Node existente, sem dependência de tipos Node no frontend.

Repos extras: esta parte é curadoria de história local e uma consulta determinística/UI pequena sobre o calendário, rotinas, store, TapText e voz já existentes. Reaproveitar repositórios externos de software não traria evidência histórica; a pesquisa foi direcionada a mais de três instituições primárias, com links por registro, conforme o escopo da #347.

## Checklist da parte

- [x] Pelo menos 35 entradas, fontes por enunciado, temporalidade e classes.
- [x] Busca determinística por cidade, data móvel, tema, lugar, classe, exclusões e nível; corte 1845 testado.
- [x] Validação no `npm run check`, CLI de lotes e descoberta opcional sem importação de hipótese bruta.
- [x] Aba Cidade com etiquetas, glosas, fontes, palavra tocável, áudio e memória diária.
- [x] Evidência de duas datas simuladas e testes de reabertura ([evidências](../evidencias/issue-347/README.md)).
- [ ] Próxima ação da missão (outras partes): costurar famílias do Diretor, Almanaque e prompts respeitando IDs/contexto/sensibilidade; revisão criativa, historiográfica e nativa. Não publicar nem fechar a missão nesta parte.
