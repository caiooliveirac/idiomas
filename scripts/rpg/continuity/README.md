# Continuidade do RPG de Freiburg

O registro `rpgContinuity` em [program-state.json](../../../docs/program-state.json) liga requisitos do backlog a entregas jogáveis. A primeira missão é a #287. Cada rodada tem um ID permanente, aceite, requisitos, critérios de sobreposição e, se necessário, IDs anteriores em `afterMerged`. Use `seed` para exigir a integração da #287. Preserve os registros concluídos.

O timer de usuário no magalu consulta a main do Idiomas a cada dez minutos. Ele lê o estado do Mission em `/dados/agente/estado/orquestras/idiomas-N.json` e verifica o PR final no GitHub. Uma frente independente pode começar quando a anterior chega ao PR final integrável para a main, com check verde, implementação e revisão por outro fornecedor concluídas e publicação ainda em revisão. Uma dependência de código em `afterMerged` exige merge. Falta de cota, falha na leitura, pausa, conflito, CI pendente e revisão pelo próprio implementador deixam a razão no journal. Os conflitos de escopo no GitHub deixam outras opções independentes disponíveis.

O programa cadastra no máximo uma missão por rodada do timer. Cada missão traz implementação, revisão e verificação no jogo, e pede à equipe que reconcilie o backlog no PR. Ao chegar ao último item, ela pode incluir no registro outra lacuna demonstrada da direção aprovada ou explicar em `waiting` o que depende de evidência externa. Mudanças de escopo e de publicação passam pela revisão normal. O monitor lê a main e aceita também uma única proposta com `proposedBy` igual ao ID da sua rodada no registro do SHA final já revisado, testado e integrável. Assim a execução de uma atividade independente pode começar enquanto o PR do gameplay aguarda publicação. O monitor lê só os dados da próxima rodada nesse SHA e ignora mudanças de limites, ativação e código executável. O checkpoint conserva a issue, o PR, o SHA integrado pelo Mission e a proposta aceita. Uma mudança posterior na branch não apaga o que já liberou uma frente independente. Uma dependência continua aguardando merge na main. O esgotamento não dispara repetidamente uma missão de planejamento.

A identidade GitHub do usuário do serviço precisa ser `caiooliveirac`, autora admitida pelo Mission. O script usa o login existente de `gh`, registra a issue com título neutro e só então aplica os rótulos `sem-merge` e `agente`. O marcador no corpo, o registro local em `~/.local/state/idiomas-rpg` e a trava de escritor permitem retomar após queda. Ele não altera missões em andamento, não publica PRs e não acessa credenciais do painel.

## Operação

Para simular sem cadastro, use `python3 scripts/rpg/continuity/continuar.py`. Durante uma revisão, `--plan docs/program-state.json` permite testar a proposta local. Para testar com dados sintéticos, use `python3 -m unittest discover -s scripts/rpg/continuity -p 'test_*.py'`.

Instale a cópia revisada no usuário de serviço com sessão persistente (`loginctl show-user "$USER" -p Linger`).

```sh
install -d -m 700 ~/.local/lib/idiomas-rpg ~/.config/systemd/user
install -m 600 scripts/rpg/continuity/continuar.py ~/.local/lib/idiomas-rpg/
install -m 644 scripts/rpg/continuity/idiomas-rpg-continuar.{timer,service} ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now idiomas-rpg-continuar.timer
systemctl --user start idiomas-rpg-continuar.service
```

Se a revisão operacional terminar enquanto uma regressão independente bloqueia a integração do app, o operador pode gravar somente o SHA completo do commit revisado em `~/.local/state/idiomas-rpg/bootstrap.sha`. O timer lê o registro desse SHA apenas enquanto a main ainda não possui o campo. Após a primeira leitura canônica, retirar o registro da main interrompe o monitor mesmo que o arquivo de bootstrap ainda exista. Falha de rede nunca ativa o bootstrap.

Consulte `systemctl --user list-timers idiomas-rpg-continuar.timer` e `journalctl --user -u idiomas-rpg-continuar.service -n 20`. Pause novos cadastros com `systemctl --user disable --now idiomas-rpg-continuar.timer`. O Mission continua responsável pelas missões que já recebeu.
