# #357 — Costura jogável (r2t4 da missão #318)

Base de integração conferida: `origin/mission/318` em `1f4b361`, contendo #325 (`7101d3e`), #324 (`0a273cb`) e #332 (`1f4b361`). Não foi preciso recuperar branches paralelas nem modificar a #317.

## Caminho

1. Em Jogar → Aventura → Diário → **A lanterna da segunda cadeira**, abra a porta da oficina e aceite a peça. A opção **Inspecionar a lembrança na Bolsa** abre a ficha do inventário vivo, já com a procedência do capítulo. Pode voltar ao Diário a qualquer momento.
2. A ficha da lanterna em A1/B1 e, se escolhida depois, a da fotografia reutilizam `LANTERNA_TERMOS`. Selecione a inscrição **Ein Platz ist frei** e confirme **Guardar na revisão**. É um card novo, não um aprendizado certificado. Laterne e nach Ladenschluss também podem ser guardados; nada é adicionado automaticamente. A estrela comemorativa tem ficha mas o pack não define termos extra para ela.
3. **Abrir Cards** é opcional. A primeira revisão explícita do card novo estabelece seu vencimento pelo FSRS. Aguardar dias sem dar essa primeira nota não transforma um card novo em vencido. Termine o primeiro capítulo, decida onde mora a luz e exponha a lembrança em Casa.
4. Volte à oficina após dois novos dias jogados. A Frau Sommer pergunta pela gravação. Se o card contextualizado estiver vencido **na fila do idioma atual**, o momento `lanterna-2/pergunta` abre uma recuperação do adaptador #325. Não é uma segunda fila nem uma sessão de exercícios: há uma única expressão para o cartão e o envelope continua na mesa. Os outros termos têm Cards e os pedidos genéricos que couberem naturalmente.
5. Responda por escrito (ou por ditado, se a capacidade do host existir). A pista opcional é a fotografia do pack. Pode optar por reconhecer o *sentido*, em português, sem ver a frase alemã. Depois da tentativa vem a forma de referência, a reação de Sommer e o mesmo segredo. **Não lembro agora** é uma falha de recuperação explícita; **Só acompanhar (sem nota)** não é uma tentativa. Consultar a anotação sem tentativa também não vale como recuperação.
6. Se o card for novo, futuro, suspenso, não aprovado, de outra língua, sem a fonte/sentido correto, ou a sessão/limite do dia não permitir o encontro, permanece a conversa escrita do pack. Recusar, errar, usar pista ou faltar ao mercado de Natal jamais impede a carta ou faz perder a lanterna. A revisão direta continua aberta.

## Interfaces e invariantes

- `FICHAS_LANTERNA` em `packs/lanterna.ts` é a curadoria por cima dos mesmos IDs já existentes. `FichaItem.termos` referencia os termos do próprio pack; `ctx.itemContexts[].fonteCena` guarda tipo, quest e nó do documento/fala. `adicionarTermos` de #324 usa `addCards` uma única vez por lema no idioma e anexa o contexto/sentido existente sem mexer no estado de memória.
- `encontrosPara(lang, queueFor(lang), agora, { ...ctx, momento: { quest, no } })` usa os limites, histórico e identidade de vencimento de #325. Exige lema e sentido da inscrição, a frase contextual e procedência real do capítulo I; aceita card anteriormente nascido de leitura e enriquecido com a ficha. Mesmo se a lanterna foi devolvida, a procedência permanece; a fotografia também é fonte do mesmo alvo. O pedido de inscrição é reservado à cena escrita, não a um convite genérico da rua. A presença de Sommer já é determinada pela cena da carta, não pelo horário da loja.
- `ReencontroHistoria` monta a UI `Encontro` existente e chama somente `abrirEncontro`, `pedirPista`, `escolherReconhecimento`, `finalizarEncontro`, `fecharEncontro`. O grafo recebe uma passagem de consequência sem `desafio`: `lembrou` (acerto) ou `anotacao` (falha/consulta/saída). Nenhuma nota ou XP paralelo no motor de quests. Em Pessoas, a sessão do capítulo aponta de volta para o Diário.
- A sessão continua em `l-de/rpg/revisao`; o runtime revalida nó salvo, due/reps/last, conteúdo e fonte contextual (memória + store) e usa o id `npc-review:<lang>:<cardId>:<due>` no review W01 de `rateCard`. O recibo é restaurável do log se ainda não estiver salvo. Passagem persistida invalida a sessão do nó anterior. Ao ir a Cards diretamente, a tentativa ainda pendente é encerrada sem nota; nova revisão direta do card invalida o vencimento anterior.
- Good = produção lexical correta independente, Hard = correta com pista ou reconhecimento correto, Again = incorreta, esquecimento explícito ou resposta depois de consultar o gabarito. A forma alemã só aparece após resposta/saída; há exatamente uma pista contextual. As alternativas são semânticas em português, sem gabarito marcado ou forma alemã. Se a fonte do alvo reaparecer nos eventos de exposição do inventário/Diário durante a sessão, a resposta não pode valer como independente. O aluno pode só acompanhar sem nota. Nenhum Easy automático. Conversa livre e exposição não agendam.
- `rpg/inv-hist` usa agora a mesma instância de `useHistorico` para Diário, Bolsa e Casa. A passagem registra o delta real com data/lugar/personagem/evento, e dispara o flush das gravações pendentes. O reconciliador mantém a compatibilidade com dados antigos, sem reescrever uma origem. Proteção e unicidade continuam em `applyOp`; a entrega voluntária em troca da fotografia continua a ação da quest.
- Voz utiliza `speak`, TTS D-90 e `Mic` do host, sem chamadas novas para o LLM ou alteração de `server/convai.mjs`, conversas livres, fachadas/interiores, FSRS, schedule, events ou contratos protegidos pela D-43. Texto é sempre visível.

## Checklist da fatia (RPG-08/09/16/17; não fecha o backlog maior)

- [x] Aquisição, ficha, termos opt-in com fonte, isolamento e dedupe.
- [x] Vencimento real, produção, pista, reconhecimento e nota única no mesmo FSRS; passive/sem due/fallback não agendam.
- [x] História íntegra, original/foto, estrela de evento, estante, procedência e histórico após reload.
- [x] Vitest com relógio simulado e roteiro real Chromium; capturas nos índices da issue e da missão.
- [x] r2t5: jogar e lapidar ritmo, falas, significado da escolha e consequências ([#368, antes/depois e roteiro](../../evidencias/issue-368/README.md)). Celular emulado e desktop; voz e aparelho físico ainda pendentes.
- [ ] r2t6: revisão independente de evidência, agendamento, integridade e fluxo jogado.

A #318 segue para a revisão r2t6. Nenhum caminho para main/publicação nesta fatia. Veja [evidências #357](../../evidencias/issue-357/README.md).
