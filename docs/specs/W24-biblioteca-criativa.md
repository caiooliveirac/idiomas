# W24 — Biblioteca criativa pesquisável (#342, parte t2 / issue #346)
Fatia isolada do Diretor de Mundo, complementar ao [backlog RPG-01–31](../rpg-visao-backlog.md) e ao [mapa de execução](../rpg-mapa-execucao.md). Não substitui o motor t1, fatos t3, famílias t4–t5, narrativa t6 ou direção t7. Não muda o estado global do programa nem declara os RPG-xx integralmente feitos.

## Escopo e checklist
- [x] Catálogo local de ≥40 mecanismos originais, tirados de jogos e repertório cultural, com fontes, notas de acesso, reação quando disponível e direitos.
- [x] Cada adaptação tem alternativas realmente distintas, recusa digna, falha produtiva e gancho; sem diálogos ou assets reutilizados.
- [x] Recuperação pura, determinística por facetas, tags, texto e semente; consulta por ID e exclusões; teste no check.
- [x] Importador de lotes com validação compartilhada e nenhuma alteração em lote rejeitado.
- [x] Consulta real pelo Laboratório com filtros, busca, fichas e seções de anti-padrões e homenagens.
- [x] Smoke local e evidência PNG em `docs/evidencias/issue-346/` e `docs/evidencias/issue-342/`.
- [ ] Integração jogável dos padrões com o Diretor — **fora do escopo t2**; t1/t4–t7 são donos das famílias e de `origem.padroes`. Validar na revisão integrada #342, sem alterar estes IDs.

## Rastreabilidade
| Item | Parte atendida nesta issue | Evidência | Restante / dono |
|---|---|---|---|
| RPG-10 / RPG-21b | índice local contextual, sem provedor, fato ou estado | `src/lib/rpg/biblioteca/index.test.ts` | diretor e seleção contextual de famílias, t1 / t4–t7 |
| RPG-13 / RPG-20 | catálogo com taxonomia de aventura e riscos editoriais | `src/data/rpg/biblioteca/`, Lab | revisão de nativo e playtest, t7/t8 |
| RPG-08 / RPG-17 / RPG-22 | gramática de alternativas, recusa, falha e retorno como dado de curadoria | fichas do catálogo | grafo e execução, t1/t4/t5 |
| RPG-25 / RPG-28 | repertório de continuidade, memória, reencontro e efeitos | padrões recorrentes e tags | instâncias e relações persistentes, t1/t7 |
| RPG-27 | mecanismos de micro-história, proveniência e lenda rotulada | padrões de história, fontes institucionais | canonização de fatos, t3/t5 |

## Contrato para as partes da missão
Importar de `src/lib/rpg/biblioteca/index.ts` (no app, relativo ao módulo consumidor). API:
```ts
const padroes = buscarPadroes({
  natureza: 'misterio', modalidade: 'investigacao',
  duracao: 'curto', tags: ['arquivo', 'pista', 'micro-historia'],
  excluir: idsRecentes, n: 3, seed: sementeDaSituacao,
})
const origem = { padroes: padroes.map(p => p.id) }
// O motor/família escolhe o que aplicar, valida o estado e os fatos, monta o grafo.
// Para recuperar uma referência já persistida: padraoPorId(origem.padroes[0]).
```
Para encontro longo: `{ natureza: 'recorrente', tom: 'afeto', duracao: 'varios-capitulos', tags: ['reencontro', 'memoria'], n: 3, seed }`.
- `natureza`, `tom`, `modalidade`, `duracao`: facetas restritivas. String ou array (OU numa faceta, E entre facetas). Sem correspondências? Retorna vazio, não inventa resultados; o Diretor pode relaxar uma preferência explicitamente.
- `tags`: OR com pelo menos uma sobreposição, +4 por marcador distinto; inclui tags editoriais, natureza/tom/modalidade/duração/ritmo/payoff/requisito/tipoEscolha/CEFR. Use para ponderar contexto, não para substituir pré-condições do jogo.
- `texto`: termos sem acento e sem distinção de caixa, todos devem aparecer em algum campo textual. Prefixos/substrings permitidos; +2 por termo em nome, ID, obra ou ano. URLs/datas de acesso não interferem na relevância. 
- `seed` (string/número) desempata por hash de semente e ID, sem relógio, aleatoriedade global ou ordem de arquivo. `n` padrão 10, `excluir` contém IDs canônicos; não há fallback silencioso para irrelevantes.
- `padraoPorId(id)` retorna `Padrao | undefined`; `CATALOGO` é imutável; `validarCatalogo()` retorna lista de erros (vazia se válido). O pipeline valida arrays JSON com a mesma função estrutural.
- Exemplo de sete slots para combinar: pessoa/rotina e relação (t1) + necessidade (ex.: `bib-necessidade-no-lugar`) + lugar/estado + objeto/pista + momento + memória (`bib-lembranca-materializada`) + opção de falha (`bib-falha-que-abre-porta`). IDs podem coexistir na proveniência se seus mecanismos forem de fato utilizados.
- Dados são orientação editorial, não fatos canônicos, não um prompt de diálogo nem comandos de economia. Gerar falas no idioma-alvo e no CEFR corrente, com glosas PT até A2; separar perfil por idioma. Não atribuir XP nem conceder itens neste módulo: evidência via `logEvent` e economia via `applyOp` no motor (D-84/D-91). 

## Curadoria e proveniência
48 padrões, 48 anti-padrões vinculados e 9 homenagens opcionais. 15 cotidianos, 15 mistérios, 15 recorrentes e 3 sazonais. As 13 famílias de dados são arrays em JSON; arquivos novos entram no índice pelo glob do Vite, inclusive no HTML único. O roteiro de importação de novos lotes está em [scripts/rpg/README.md](../../scripts/rpg/README.md).
- Fontes iniciais: GDC (resumo da palestra, não a gravação), PC Gamer (entrevista com equipe), UOL Start (memória editorial), conferência de Josh Sawyer no YouTube (índice apenas — não abriu; confiança baixa na entrada; entrevista acadêmica transcrita como alternativa), Acta Ludologica (artigo e PDF), GamesRadar (entrevista reproduzida). 
- Ampliação: manual do Ragnarok e UNESCO alemã; slides GDC de Outer Wilds; documentação e entrevistas de jogos dos EUA, Japão, Reino Unido, Coreia, Polônia, Rep. Tcheca, China e outros; relatos em fóruns; textos antigos de Esopo, Doyle, Grimm e Ovídio; registro turístico de Freiburg e descrição pública de acervo. URL, tipo e acesso em cada entrada. Nenhuma fonte é licença para copiar conteúdo.
- As reações de comunidades são auto-selecionadas, não estudo de eficácia. Há entradas sem reação específica disponível na coleta, marcadas como tal. Confiança qualifica acesso/proveniência, não popularidade ou qualidade. A camada factual é autoridade dos detalhes históricos.

### Ciclo 1 — criticar o esquema e o índice
O primeiro desenho de texto livre seria difícil de recombinar ou testar. Separei facetas restritivas de tags de intenção, introduzi rotas e escopo cultural e usei o mesmo validador para runtime/CLI. O teste de sobreposição verifica ordenação real, não apenas presença. Um lote sem fonte e outro repetido foram recusados em diretório de teste, sem escrever no original. Revisão da busca preservou ano e normalização de acentos/espaços, evitando relevância por termos de URLs.

### Ciclo 2 — criticar curadoria e consulta real
A distinção entre fonte indexada e aberta ficou explícita: a conferência de Pentiment não carregou, mas a entrevista acadêmica foi consultada. A apresentação de Genshin sem conteúdo legível foi substituída por uma publicação textual do diretor técnico. Incluí relatos contrastantes de repetição e satisfação, além da lenda do Bächle rotulada e da ressalva sobre digitalização do acervo. Na navegação Playwright o select com rótulo implícito não era encontrado pelo nome exato; corrigi o nome acessível, mostrei estado vazio e seções editoriais separadas, testei 390px e links. Uma única ficha tem largura de leitura própria, sem grid vazio de duas colunas.

Repos extras: a pesquisa desta fatia trata de design narrativo e proveniência editorial, não de reutilizar implementações de repositórios; abrir outros repositórios de jogos não contribuiria para a pequena busca local e poderia incentivar copiar conteúdo.

## Próxima ação
T4/T5 selecionam e persistem IDs coerentes nas famílias; t6 usa mecanismo/adaptação/guardas como contexto curado, nunca material de fonte a copiar; t7 verifica diversidade, continuidade e uso real de `origem.padroes` por sessão e t8 revisa o produto integrado. Não publicar nem integrar em main até autorização explícita.
