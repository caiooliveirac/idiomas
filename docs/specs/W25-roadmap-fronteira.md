# W25 · Roadmap de fronteira (#137, pedido de 04/12/2026, consolidação 05/12)

## Objetivo e escopo

O Caio quer sair da fila de ideias: estudar 25 idiomas de verdade (B1, alemão rumo ao C1) e jogar em 3D com qualidade. Esta workstream é **só documentação de direção e preparação**; adota o debate fechado na t3 e não executa M1–M7.

- **Entra:** propostas A/B, diagnóstico conferido contra código/testes, visão e cinco metas trimestrais, roadmap e decisões aditivos, sete issues preparadas com aceites/donos/dependências, índice do programa e esta spec.
- **Não entra:** mudanças em produto ou dados linguísticos, teste destrutivo/uso de credencial, publicação do Artifact, deploy, push/PR/merge por esta parte, novos algoritmos/serviços, design paralelo de #122/#126/#141/#168, medicina.
- **Dados no db/contratos:** nenhuma gravação, migração ou mudança de schema. As propostas preservam D-02/D-32/D-37/D-43 e dono dos contratos. M2–M7 testarão dados descartáveis primeiro, separarão `l-<lang>/` do save global `rpg/*` conforme D-91 e usarão dados reais só com autorização/operador. O contrato documental é o grafo M1–M7 e os estados de pronto D-100.

## Base e numeração

Branch da t4 (#322): `agente/322-atualizar-roadmap-e-decisions-e-escrever`, base `fb14668` da `mission/137`; revisão t5 (#340) sobre `1890978`. As propostas usam `716f397`; diferença de código herdada: timeout de um teste dos léxicos (t1/t2, já superado na `origin/main` por `it.each` + 60 s). Sem `gh`; conferência de 05/12 (atualizada em t5 para `origin/main` em `4c08f5e`): #126/W22 (`1d839e4`, #164, D-88), #122/W24 (`9b6b6ef`, #237, D-94), W23 HUD, D-90/D-93 voz, #215 login, #288 conversa guiada e entregas recentes de RPG já no histórico. **Não é prova de estado no GitHub/servidor nem de publicação.** Nome histórico da spec conectada `origin/main:docs/specs/W22-mundo-conectado.md`; #168 também usa W24 em `origin/mission/168:docs/specs/W24/` (numeração a reconciliar pela frente). Verificadas specs/ADRs da `origin/main` e refs `origin/mission/*`: maior W ocupado 24, maior decisão D-94, maior insight I-181 (com I-187 no `origin/main:docs/program-state.json`). Esta workstream usa W25 e D-95…D-102, sem preencher lacunas antigas nem renumerar outras frentes. Conferir de novo no PR final.

## Checklist de entregas da #137 (documentação)

- [x] 1. Diagnóstico honesto do produto pelo código e testes, dívidas e divergências, com caminhos: [diagnóstico](../fronteira/diagnostico.md), [A](../fronteira/proposta-a-codex.md) e [B](../fronteira/proposta-b-gemini.md).
- [x] 2. Visão e metas mensuráveis em linguagem do Caio (G1–G5, datas, fontes e limites): [visão/metas](../fronteira/visao-metas.md).
- [x] 3. Roadmap priorizado e decisões preservando história: [ROADMAP](../../ROADMAP.md#roadmap-de-fronteira--2026-12-04), D-95…D-102 em [DECISIONS](../../DECISIONS.md), [program-state](../program-state.json).
- [x] 4. 4–8 missões prontas para disparar (sete M1–M7, com grafo, métrica, risco, tamanho, dependência, equipe, arquivos e fora do escopo): [missões propostas](../missoes-propostas.md).
- [x] 5. Debate com propostas independentes de Codex (t1/#139) e Gemini (t2/#140), confronto/decisão por terceira cadeira de arquitetura (t3/#309; roteador escolheu Codex também nessa cadeira, não um terceiro modelo distinto): [debate com 13 divergências e conclusão](../fronteira/debate.md). Registro da decisão adotada, sem reabrir propostas.

Marcas acima significam que os cinco documentos/itens pedidos estão entregues, não que as cinco metas de produto foram atingidas. Revisão independente t5 e integração final cabem ao orquestrador.

## Plano de testes e critérios de aceitação da t4

- Comparar M1–M7 (ordem, I/E/R, razão, datas e tamanhos) a [visão/metas](../fronteira/visao-metas.md); conferir os cinco contratos do [debate](../fronteira/debate.md). Auditar os aceites G1–G5, a sequência de marcos e a propriedade exclusiva dos arquivos compartilhados.
- Verificar que ROADMAP tem apenas nova seção/linhas W25 e anotações aos registros W19/W21; DECISIONS só ganha entradas ao fim. Nenhuma alteração em decisão histórica, FINDINGS ou specs antigas. Conferir diferenças contra `mission/137` e base comum da main, distinguindo o timeout herdado e as frentes posteriores; não desfazer trabalho alheio para tornar o diff artificialmente limpo.
- Validar JSON e links relativos, IDs, presença de 7 missões e campos; rodar `npx vitest run src/lib/specs.test.ts` durante a iteração e no fim `npm run check && npm run build`. Laudo em [docs/evidencias/issue-322/](../evidencias/issue-322/README.md). D-70 continua válido; não mexer no teste/LEGACY.
- Não testar publicação/conta real aqui: são aceites explicitamente operacionais de futuras missões, não de uma spec documental.

Repos extras: esta fatia não cria feature nem algoritmo e não precisa de outros três repositórios; usa as duas pesquisas já entregues, o confronto da arquitetura, os contratos/especificações do próprio repo e o histórico de integração. Buscar novas bases seria reabrir o debate (D-70 permite justificar não aplicabilidade).

## Ciclos de crítica e refino

### Ciclo 1 — De propostas à lista única, sem duplicar entregas

Primeira versão da lista toma M1–M7 e as cinco metas da t3. Ao conferir as dependências na main atual (`git show 358edb1:docs/specs/W22-pwa.md`, `git show 358edb1:docs/specs/W22-mundo-conectado.md` e mapa RPG), ficou claro que uma fila simples de sete missões atrasaria o jogo e faria outra equipe repetir SW, atlas ou voz. Refino: gate inicial em 12/12, contrato M2 antes do piloto M3, esquema M3 libera lotes M4, piso textual/visual M4 e piso de áudio M5 distintos, M6 ensaio desde 05/12 com os donos existentes, M7 coleta até 24/01. A tabela de fronteiras reserva estado/sync a M2, diretor a M3 e sua integração M5 após transferência explícita; nenhum motor paralelo. W19/W21 receberam anotações de estado, não retoque do histórico; ausência de W19 no índice fica como ação de M1, sem regravar entradas aqui.

### Ciclo 2 — Da métrica à prova que não se confunde com código pronto

Conferência do rascunho com `docs/specs/W19-sync-voz.md`, D-75, `src/lib/specs.test.ts`, `docs/experiments/E01-recuperacao-x-releitura.md` e as sondas do diagnóstico: fusão por maior contador não preserva 3+4 ações independentes, mera exportação não é restore, E01 testa também a um dia. Uma especificação “25 packs”, “FPS do headless” ou “revisão feita” não mede a experiência. Refino: conter casos sintéticos, 100% de IDs/documentos em teste descartável antes de prova publicada, 25 linhas com frases deduplicadas/áudio reproduzido e crédito, 20 frases revisadas por língua, 60 s Android físico e budgets de todos os passes, teste de 30 itens separado do E01, distinguir 5/7 do I-107. D-100 mantém D-70 e D-43, quatro estados com evidência e próxima ação. A lista tem comandos/asserções/capturas e responsável pela prova que exige pessoa/aparelho; não promete uso verificado pela t4.

## Handoff / Próxima ação exata

**Disparar a missão nº 1 (M1 — Instale o portão de qualidade)** de [docs/missoes-propostas.md](../missoes-propostas.md#m1--instale-o-portão-de-qualidade), com o bloco e regras comuns, após a integração final da #137 na `main`. Revisão independente t5 concluída em [docs/reviews/2026-12-04-roadmap-fronteira.md](../reviews/2026-12-04-roadmap-fronteira.md). Primeiro marco: reaproveitar o ensaio #126 e aferir a versão existente, portão inicial até 12/12. Não começar outra pesquisa de roadmap.

## Pendências

- **Integração registrada em #371:** #362 / e6aecee na `origin/main`; M1 disparada (#366). Registro histórico: integração final da #137 na `main` (orquestrador): preservar W22–W24/D-88…D-94/Frente RPG da `origin/main` junto a W25/D-95…D-102, e manter `src/data/lang/lex.test.ts` da `origin/main` para que o PR final da #137 seja 100% documental.
- M1–M7: metas e condicionantes operacionais (versão publicada, conector/servidor, Android/iPhone físico, playtest, semana e retenção consentidas) continuam por executar; ver donos/janelas nos aceites. Kaikki e outras bases, expansão geográfica/cultural, algoritmo e capacidades pagas novas só pelos gatilhos D-102.
