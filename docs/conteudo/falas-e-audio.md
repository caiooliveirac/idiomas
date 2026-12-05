# Falas e áudio do RPG

Gerado por `GRAVAR=1 npx vitest run src/lib/rpg/conteudo/falas.test.ts` (não edite à mão). O mp3 dirigido é achado pela chave `<pack>/<fala>/<faixa>` (ou `memoria/<npc>/<fato>`) e pelo texto exato em `audio/<lang>/npc/script.json`.

Total: 739 falas, 116 com mp3 que toca, 0 com mp3 de texto antigo (o áudio pago deixou de tocar), 623 sem mp3.

| Pacote | Falas | Com mp3 | Texto mudou | Sem mp3 |
|---|---:|---:|---:|---:|
| astronomo | 15 | 7 | 0 | 8 |
| cafe-carreira (dado) | 12 | 0 | 0 | 12 |
| casa | 21 | 8 | 0 | 13 |
| casa-domino | 6 | 0 | 0 | 6 |
| casa-kleingarten | 18 | 0 | 0 | 18 |
| casa-laden | 12 | 0 | 0 | 12 |
| casa-untermiete | 14 | 4 | 0 | 10 |
| cidade-minka | 15 | 8 | 0 | 7 |
| diretor | 193 | 0 | 0 | 193 |
| familia-cartas | 27 | 9 | 0 | 18 |
| familia-hoffmann | 42 | 21 | 0 | 21 |
| festival-fasnet | 11 | 0 | 0 | 11 |
| festival-nikolaus | 12 | 0 | 0 | 12 |
| festival-wichteln | 16 | 0 | 0 | 16 |
| guia | 14 | 0 | 0 | 14 |
| historia-1845 | 4 | 0 | 0 | 4 |
| historia-1845-oficio | 3 | 0 | 0 | 3 |
| historia-trem | 16 | 10 | 0 | 6 |
| lanterna | 6 | 0 | 0 | 6 |
| loot | 2 | 0 | 0 | 2 |
| luna | 24 | 12 | 0 | 12 |
| missoes | 75 | 0 | 0 | 75 |
| misterio-pao (dado) | 40 | 28 | 0 | 12 |
| objetos-freiburg | 3 | 0 | 0 | 3 |
| padaria (dado) | 15 | 0 | 0 | 15 |
| piloto | 22 | 0 | 0 | 22 |
| relogio | 26 | 9 | 0 | 17 |
| solar | 16 | 0 | 0 | 16 |
| vizinhos-nico | 35 | 0 | 0 | 35 |
| vizinhos-tango | 24 | 0 | 0 | 24 |

## Áudio pago que deixou de tocar (texto mudou depois do mp3)

Nenhum.

## Falas sem chunk da unidade que dizem ensinar (24)

Regra 2 de `docs/rpg-arquiteto-falas.md`. Vale como portão só para pacotes em dado; nos pacotes em código é lista de conserto.

- astronomo/albrecht-auftrag/B1: nenhum chunk de de.B1.relato
- astronomo/tuer-zettel/B1: nenhum chunk de de.A2.recado
- astronomo/bib-ausleihe/B1: nenhum chunk de de.A1.pedir
- astronomo/kinder-jupiter/A0: nenhum chunk de de.A1.ceu
- casa-untermiete/mail-timo/B1: nenhum chunk de de.A1.moradia
- casa-kleingarten/schwoerer-fuehrung/B1: nenhum chunk de de.B1.kleingarten
- casa-kleingarten/laube-raeumen/B1: nenhum chunk de de.B1.kleingarten
- casa-kleingarten/raeum-zettel/B1: nenhum chunk de de.B1.kleingarten
- solar/hartmann-auftrag/B1: nenhum chunk de de.A1.quando
- solar/labor-zettel/A0: nenhum chunk de de.A2.recado
- solar/labor-zettel/B1: nenhum chunk de de.A2.recado
- solar/display/A0: nenhum chunk de de.A2.comparar
- solar/display/B1: nenhum chunk de de.A2.comparar
- solar/hartmann-woche/A0: nenhum chunk de de.A1.quando
- solar/hartmann-woche/B1: nenhum chunk de de.A1.quando
- solar/putz-anleitung/A0: nenhum chunk de de.A1.energia
- guia/burkart-stimme/B1: nenhum chunk de de.B1.relato
- guia/karten-lesen/A0: nenhum chunk de de.A2.recado
- guia/karten-lesen/B1: nenhum chunk de de.A2.recado
- guia/turm-frage/A0: nenhum chunk de de.A2.comparar
- guia/turm-frage/B1: nenhum chunk de de.A2.comparar
- guia/legende/A0: nenhum chunk de de.A1.antigamente
- guia/tor-schild/A0: nenhum chunk de de.A1.antigamente
- guia/tor-schild/B1: nenhum chunk de de.A1.antigamente
