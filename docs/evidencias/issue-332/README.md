# #332 · Playtest — A lanterna da segunda cadeira

Navegação real pelo app em **Jogar → Aventura → Diário → Fios soltos**, em dois perfis novos de alemão, sem pré-semeado de quest, inventário, casa ou memória. Chromium headless, Cidade 2.5D existente, viewport A1 390 × 844 e B1 1000 × 850. Relógio de teste em Europe/Berlin; sem rede externa, dados pessoais, produção, voz paga ou GPU. Não se mediu FPS nem se simularam portas HD.

Reprodução:

```bash
npm run dev -- --host 127.0.0.1 --port 41736 --strictPort
# Em outro terminal:
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-332/fluxo.cjs
```

O [roteiro](fluxo.cjs) usa os botões e a aba Casa do app, não chama o motor por fora. Lê o localStorage apenas para asserções. [Saída da execução](execucao.txt).

- **A1 (05 → 06 → 07/12/2026):** leu inscrição/recibo, investigou, perguntou sobre um possível cliente, guardou a lanterna, expôs na estante. O Diário mostrou o gancho imediatamente e não abriu o capítulo 2 no mesmo dia nem no seguinte. No terceiro dia, retomou com Sommer, consultou a anotação por não lembrar, ouviu o segredo, ganhou a estrela no mercado ativo e expôs na Casa.
- **B1 (05/03 → 05/04 → 06/04/2027):** propôs a hipótese da visita, deixou a lanterna na oficina e guardou a fotografia. Após um mês de ausência, ainda faltava um dia jogado. Na volta, Sommer comentou a escolha, pediu a inscrição (sem resposta visível), deu uma pista sob demanda, e o jogador escolheu o sentido. A carta revelou o mesmo segredo. Fora de época, visitou o mercado em **reprise** e guardou a estrela.
- Nos dois casos: conferimos a fala de Sommer em Pessoas, posse exclusiva da lembrança escolhida, procedências de quest/evento, capítulo concluído, estante após reload e ausência de evidência de produção inventada. O roteiro não chama FSRS: a recuperação lexical ativa é a próxima etapa (#318 r2t4).

## Cinco cenas

1. **Gravação A1.** O objeto entrou na bolsa; a inscrição é um vestígio, não uma pergunta.
   
   ![Gravação](01-gravacao-a1.png)

2. **O fio da carta.** O gancho está visível enquanto o segundo capítulo espera.
   
   ![Gancho antes de abrir](02-gancho-espera.png)

3. **Reencontro B1.** Sommer quer escrever o cartão; resposta e alternativas ainda ocultas. Pode-se tentar lembrar, pedir pista ou consultar a anotação.
   
   ![Pergunta da Sommer](03-reencontro-b1.png)

4. **O segredo A1.** Mesmo sem lembrar, o jogador chega à revelação.
   
   ![O segredo](04-segredo-a1.png)

5. **Casa B1.** Fotografia em vez da lanterna, mais a estrela de madeira com procedência de história e Weihnachtsmarkt (reprise, data simulada).
   
   ![Estante](05-estante-b1.png)

As cinco imagens são capturas de tela PNG do app, não mockups. A primeira sessão teve a lanterna original na estante (confirmada pelo roteiro e pelo teste de pack); a imagem final documenta a consequência diferente da segunda sessão.

Verificação completa final: [check e build](check-build.txt) (122 arquivos, 1.468 testes aprovados, 3 ignorados; build local concluído).
