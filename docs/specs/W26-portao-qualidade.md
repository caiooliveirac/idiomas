# W26 · Portão de qualidade do estudo (#366 / M1)

Aberta em 05/12/2026; base `origin/main` local `e6aecee` (W25/D-102 no topo).
Decisão D-103. Primeiro recorte #369/t1: reutilizar o desenho do roteiro #126/#151 da W22, sem alterá-lo.
A unidade de prova é a sessão no Chromium com UI **e** dado do perfil, não um clique ou um HTTP 200.
Não altera `src/**`, `server/**`, método de aprendizagem ou CI nesta fatia.

## Checklist da missão #366

- [ ] **≥12 casos distintos verdes:** t1 entrega os 7 casos iniciais (importar → alvo/card com fonte → revisar → recarregar; troca de idioma; offline → retomada; atualização com resposta aberta; autoteste). t2 acrescenta capacidades sem sample/voz, situação ou alternativa explícita, Campanha e demais casos.
- [ ] **Matriz por idioma, viewport, modo e versão**, capturas da primeira tarefa, RTL e jogo a 390×844, log e zero exceções de página inesperadas: t1 implementa matriz e evidência inicial site/sem IA, de/ja/ar, desktop/celular e offline/retomada/atualização. t2 cobre Artifact simulado e jogo; t5 revisa tudo. Simulação de capacidades não equivale ao Artifact real.
- [ ] **Peso/tempo do build** por D-86, frio/quente, 3 rodadas, mediana/pior, limites 16 MB e +5% com revisão: t3.
- [ ] **Inventário do programa e pendências** com estados D-100, provas/dono/próxima ação, IDs/specs e contagem real: t4. Prova negativa do portão implementada em t1 (processo filho, caso 01, card removido).
- [ ] **Guia reexecutável e revisão independente**, versão e conferências físicas #126/#122: laudo inicial [issue-366](../evidencias/issue-366/README.md), t5 faz revisão independente e fecha o guia. D-07/D-70 permanecem vigentes, sem mudança em LEGACY.

## Ciclos reais do recorte t1

### Ciclo 1 — contrato de erro, não silêncio no console
Implementar: importação real, marcação, conclusão, revisão/recarga e leitura de documentos locais via Chromium; todo `console.error` não previsto reprova.
Criticar: a primeira rodada de 01/02 (ambas as larguras) cumpriu as asserções de UI e persistência, mas saiu vermelha: `/api/corpus/word?lang=de&w=Lampe` retornou 503 no `static.mjs` sem Postgres. A consulta opcional ao corpus nasce ao abrir a ficha de palavra (W20), não é erro de criação do card. Conferido em `server/corpus.mjs` (retorno 503 sem banco) e `src/lib/corpus/client.ts` (lista vazia).
Refinar: exceção explícita apenas para essa URL local e mensagem exata 503 no passo de importação, mantida no log. Outros 503 não previstos, erros de JavaScript, falhas de recursos não esperadas e exceções de página continuam vermelhos. Acrescentada ação por toque no alvo móvel e vínculo entre id do card e chave real.

### Ciclo 2 — escopo de asserção e servidor descartável
Implementar: trocar de → ja → ar → de com um card distinto em cada um dos outros cadernos.
Criticar: 03 saiu vermelho na primeira execução: o lema `Termin` estava duas vezes no DOM (frase do card + baralho), portanto o seletor exato global não provava a lista. Houve também 502 e ECONNREFUSED porque o subprocesso avulso do static parou durante aquela rodada.
Refinar: exigir os dois lemas dentro da seção Baralho, manter a fila e comparação completa de documentos; usar toque no seletor móvel. Não aceitar 502; iniciar o upstream junto à execução (porta 3160 ou `PORT=0` e URL retornada). O segundo roteiro verifica novamente a troca. Logs brutos das iterações em [issue-369](../evidencias/issue-369/).

### Ciclo 3 — corte de rede faz parte da prova
Na rodada 03–06 (log `ciclo-2.log`), 03 (desktop/celular) e 06 ficaram verdes; 04/05 persistiram as revisões e 05 confirmou o backend, mas o runner marcou vermelho pelas falhas de rede esperadas: `ERR_INTERNET_DISCONNECTED` nas APIs de sync/status de voz e `ERR_FAILED` de uma fonte Google não retida. Refinado: classificação explícita condicionada ao corte, apenas nessas URLs/mensagens, mantendo o log; espera do cache do pacote ativo e de `document.fonts.ready` antes do corte; verificação adicional da contagem diária remota. A W22 continua dona da prova completa de retenção de fontes; não se libera falha de pacote, shell ou script.

Repos extras: não há necessidade de três harnesses adicionais para esta adaptação estritamente de testes do roteiro de navegador W22 já revisado (#151); o contrato mantém Playwright Chromium e o servidor real existentes, sem copiar outro framework nem código de produto.

## Resultado do recorte inicial (t1, #369)

No build D-86 `e5401f7-96b33e298a`, três rodadas consecutivas: 10/10 execuções verdes (7 casos distintos), 0 pageerrors e 0 erros inesperados, em 233,9 s / 240,3 s / 227,6 s; captura de leitura a 1280 e 390 px e RTL a 390 px. Filho sabotado do 07 falhou com saída 1 por card ausente mesmo após confirmação da tela. `npm run check && npm run build` final saiu 0 (timeout intermitente RPG da primeira tentativa registrado no laudo). Evidências [issue-366](../evidencias/issue-366/README.md) e [issue-369](../evidencias/issue-369/README.md).

**Ressalva de aceite:** roteiro W22 original reexecutado sem alterações: blocos 1–8 verdes; bloco 9 falhou porque a abertura local de `artifact.html` na nova tela inicial de jogo chamou corpus duas vezes e recebeu 503. Diagnóstico e dono M6 (com M5/M3) no laudo. Não foi enfraquecido o roteiro nem alterado o app; o `OK:` final da W22 na base atual segue pendente. Isso não é evidência do Artifact real.

## Próxima ação

t2: adicionar arquivos em `scripts/pwa/portao/casos/` pelo contrato no topo de `lib.mjs`; não repetir 01–07 nem mexer na W22.
t3 mede peso/tempo e CI; t4 entregou o inventário e os registros ativos/`program-state.json` (#375). Na correção de integração de #369, a referência provisória M1 foi substituída pela W26 e o inventário regerado, sem mudar os testes. t5 revisa em checkout limpo, inclusive sabotagem. A cada mudança de spec, notas ou registro, regerar `node scripts/programa/inventario.mjs` e verificar `--check` antes de commitar.

## Pendências

Aceite integral da missão, publicação e uso real ainda não comprovados (D-100); lacunas de produto descobertas vão para a missão dona no laudo, sem conserto no app. Conferências físicas e revisão independente continuam abertas.
