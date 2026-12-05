# Fila contínua de missões

`idiomas.json` é o backlog que o Mission Control consome sozinho (`fila.py`, `[fila.idiomas]` no config):
o servidor mantém 6 missões do Idiomas em andamento e, quando uma termina, abre a próxima desta lista
com prioridade alta. Ordem = prioridade. Quando a lista acaba, ele abre uma missão que a reabastece a
partir do roadmap e do `docs/rpg-visao-backlog.md`. Qualquer missão pode reordenar ou acrescentar
itens; `id` já usado não volta a abrir. Pedido do Caio (05/12/2026): nada disso espera aprovação dele.
