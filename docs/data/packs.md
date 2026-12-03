# Pacotes de dados linguísticos: tamanho e cobertura

Gerado por `scripts/data/build_pack.py`. Cobertura = fração dos tokens de palavra do treebank UD do idioma cobertos pelas 2.000, 5.000 e todas as formas do pacote (proxy do quanto o pacote enxerga de texto real). "Mapeadas" = formas com lema diferente da própria forma.

| Idioma | KB | Formas | Lemas | Mapeadas | Frases | Cob. 2k | Cob. 5k | Cob. total | Fontes |
|--|--|--|--|--|--|--|--|--|--|
| de | 566 | 20000 | 13825 | 7336 | 990 | 63% | 71% | 82% | wordfreq, ud, unimorph |
| en | 561 | 20000 | 14746 | 5700 | 1500 | 78% | 87% | 96% | wordfreq, ud, unimorph |
| es | 544 | 20000 | 11252 | 9488 | 1127 | 71% | 80% | 90% | wordfreq, ud, unimorph |
| fr | 583 | 20000 | 13151 | 7570 | 1500 | 72% | 81% | 91% | wordfreq, ud, unimorph |
| it | 589 | 20000 | 13499 | 7434 | 1500 | 73% | 82% | 92% | wordfreq, ud, unimorph |
| zh | 497 | 20000 | 19945 | 57 | 138 | 64% | 75% | 88% | wordfreq, ud |
| ja | 583 | 20000 | 18351 | 2056 | 953 | 73% | 82% | 92% | wordfreq, ud, unimorph |
| ko | 520 | 20000 | 19258 | 1279 | 168 | 74% | 82% | 89% | wordfreq, ud, unimorph |
| ar | 573 | 20000 | 10173 | 10893 | 376 | 62% | 76% | 90% | wordfreq, ud, unimorph |
| ru | 697 | 20000 | 10450 | 11044 | 208 | 47% | 57% | 73% | wordfreq, ud, unimorph |
| nl | 580 | 20000 | 15783 | 4952 | 1285 | 73% | 80% | 89% | wordfreq, ud, unimorph |
| sv | 518 | 20000 | 13122 | 7678 | 690 | 69% | 76% | 86% | wordfreq, ud, unimorph |
| no | 554 | 20000 | 12726 | 8306 | 1500 | 73% | 81% | 90% | wordfreq, ud, unimorph |
| da | 538 | 20000 | 15467 | 4853 | 739 | 71% | 79% | 88% | wordfreq, ud, unimorph |
| fi | 540 | 20000 | 8416 | 12356 | 1383 | 46% | 55% | 69% | wordfreq, ud, unimorph |
| sr | 462 | 20000 | 10068 | 11342 | 269 | 56% | 67% | 82% | wordfreq, ud, unimorph |
| hu | 495 | 20000 | 12063 | 8810 | 152 | 54% | 63% | 76% | wordfreq, ud, unimorph |
| cs | 559 | 20000 | 10728 | 10281 | 1500 | 51% | 61% | 77% | wordfreq, ud, unimorph |
| pl | 542 | 20000 | 8980 | 12491 | 1500 | 54% | 64% | 79% | wordfreq, ud, unimorph |
| tr | 565 | 20000 | 11492 | 8957 | 1434 | 47% | 58% | 75% | wordfreq, ud, unimorph |
| el | 795 | 20000 | 16912 | 4320 | 172 | 66% | 72% | 79% | wordfreq, ud, unimorph |
| he | 530 | 20000 | 8867 | 11807 | 269 | 64% | 75% | 89% | wordfreq, ud, unimorph |
| id | 495 | 20000 | 14495 | 5814 | 468 | 67% | 78% | 89% | wordfreq, ud, unimorph |
| vi | 242 | 10441 | 10441 | 0 | 67 | 69% | 72% | 72% | wordfreq, ud |
| th | 674 | 15000 | 15000 | 0 | 0 | 86% | 93% | 97% | tnc, ud |
