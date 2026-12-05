# W24 · Diretor de Mundo — espinha jogável (#342, t1/#345)

Fatia Freiburg de [RPG-08, 10, 21b, 22–26 e 28](../rpg-visao-backlog.md). Não substitui o Diário de histórias fixas nem o diretor pedagógico W09. Sem XP extra (D-84/D-91); o idioma de cada fala determina o caminho do log.

## Checklist D-07 / aceite de t1

- [x] Gramática, três naturezas no contrato, slots resolvidos pelo RNG do save/dia/contador; contexto de rotinas, calendário, inventário, skills, fatos e encontros.
- [x] No máximo 2 novas/dia e 3 abertas; cooldown mínimo de 1 dia por família/tom, 2 por pessoa/lugar (reencontro prometido excepciona só o encontro anterior); novidade, diversidade, intensidade, contexto e ganchos pontuam. 5 sementes × 7 dias: 5 sequências distintas.
- [x] Snapshot do grafo, falas A0/B1, efeitos, origem e slots persistidos; histórico reconstruído no load e `validate()` + alcance dos finais antes de ofertar. 376 combinações válidas (incluindo faixas, acesso e ganchos); candidato inválido não entra.
- [x] Duas famílias descobertas sem edição do registro (`achados`, `caderno`): ajuda cotidiana e encontro recorrente, ambos com duas soluções, recusa e falha recuperável; acesso nos Achados abre terceira rota no próximo Caderno. Mistério histórico/cultural é a próxima frente, não uma alegação de conteúdo entregue aqui.
- [x] Aceitar/recusar/arquivar/retomar/abandonar (confirmação) pelo Diário de Aventuras; jogar pelo grafo/Challenge já existente. Consequências, prêmio previsto/registrado, histórico e origem recolhível.
- [x] Recibos `dir:<instância>:<chave>`, `applyOp`, `praticarChave`, `lembrar`, procedência e `logEvent` por língua; replay de recibo interrompido e réplica antiga sem duplicação. 30 dias de ausência não retiram patrimônio, skill ou memória de quem jogou.
- [x] Visita seguinte abre ganchos maduros e mostra resolução de ofertas que ficaram para trás; aceitas não expiram; arquivadas/abandonadas retomáveis salvo prazo autoral explícito.
- [x] Playtest local 05/12 → 06/12 (dois saves; €2 pela descrição; €1 + cartão pelo aviso; caderno reaparece). HUD 3D conferido (WebGL por software) e layout de celular. Capturas e script em [evidências #345](../evidencias/issue-345/); UI PT, alemão A0/B1 com glosa por ajuda. **Fatia apenas de**: outras regiões exigem autores/currículo/vozes próprios; nenhum dado linguístico cruza o namespace.
- [x] Dois ciclos de crítica registrados abaixo.
- [x] `npm run check && npm run build`: 132 arquivos, 1530 testes verdes, 3 skips preexistentes; typecheck, lint e build singlefile/Artifact verdes.

**Ciclo 1 — núcleo.** Reuso de `quest.ts`, `validate.ts`, `items.ts` e `bonds.ts` → crítica: finais apenas estruturalmente alcançáveis e escrita dividida podem deixar estado inconsistente → refinamento: alcance real dos finais, recibo antes do patrimônio, replay e teste no store/log reais.

**Ciclo 2 — jogo.** Reuso de Adventure/Challenge → crítica: oferta longa cortava a segunda opção, cooldown curto e gancho só decorativo → refinamento: cards lado a lado, cooldown de pessoa/lugar, memória do gesto anterior e rota de acesso inter-famílias; novo playtest completo, celular e HUD 3D.

Repos extras: pesquisa de padrões e repertório externo é a parte t2 desta mesma missão; nesta espinha a base é o código existente do grafo, ledger, calendário e log W01, para não duplicar pesquisa nem inventar referências.

- Fora desta parte: pesquisa/história e IDs `bib-*`/`fato-*` (t2/t3); demais famílias/Almanaque (t4/t5); LLM/SRS (t6); presença no mapa e playtest integrado (t7/t8); publicação/PR/merge só pelo orquestrador com autorização. As sementes são ficção original: não registram IDs de fonte inventados.

## Contrato de autoria (t4–t7)

Crie apenas `src/lib/rpg/diretor/familias/<nome>.ts` com `export default` de tipo `Familia` (importe de `../types`); `registry.ts` usa glob eager e o `diretorPack`. Declare metadados/slots/itens e NPCs **novos** (residentes fora do elenco pelo mesmo id). `compor(slots, contexto, gancho?)` devolve `Roteiro` ou `null` para combinação incoerente. Veja as sementes: `nos`, `falas`, `desfechos`, `alternativas`, `recusa`, `abandono`, `expiracao`. O compilador cria `-ajuda`. Flags são pistas; itens gastáveis e prêmios não entram em Edge: só `Desfecho.recompensa` pode conceder patrimônio via recibo. Não remova IDs de item/NPC já salvos. Conhecimentos/acessos viram fatos `conhecimento:<id>` / `acesso:<id>`; `fatosDe` e `ganchosPendentes` permitem compor a continuação. LLM futuro só enriquece texto/falas sob validação; não autoriza efeitos.

`contextoEm → sessao → transicao/jogar → reconciliar` são funções puras. `save.ts` grava `rpg/diretor/estado` + `rpg/diretor/<AAAA-MM>/<id>`, depois recursos e eventos, por fim confirma integração; o orçamento e os fatos saem do histórico (não de contadores independentes). Entrada/retorno ao Diário é o gatilho desta fatia; nenhum relógio/IA em background. A sync existente é last-writer-wins para documentos RPG: recibos garantem replay da mesma instância, não uma transação distribuída de escolhas offline concorrentes. Próxima ação: t4/t5 adicionar arquivos de famílias e t6 enriquecer a narrativa sem mudar a regra.

## Complemento t6 (#365)

Narrativa textual validada, cache/lote e vocabulário situado integrados pelo adaptador do Diretor. Contrato, fronteiras, testes e próxima ação estão em [W24 · Narrador e vocabulário situado](W24-narrador-diretor.md); o autor das famílias continua controlando a trama canônica.
