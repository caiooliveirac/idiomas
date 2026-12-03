# Pacotes de dados linguísticos: tamanho e cobertura

Gerado por `scripts/data/build_pack.py`. Cobertura = fração dos tokens de palavra do treebank UD do idioma cobertos pelas 2.000, 5.000 e todas as formas do pacote (proxy do quanto o pacote enxerga de texto real). "Mapeadas" = formas com lema diferente da própria forma. Frases = exemplos do UD; Tatoeba = frases reais com tradução; Gênero, Plural, IPA = lemas com o dado do Kaikki; KELLY = lemas com nível CEFR.

| Idioma | KB | Formas | Lemas | Mapeadas | Frases | Cob. 2k | Cob. 5k | Cob. total | Tatoeba | Gênero | Plural | IPA | KELLY | Fontes |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| de | 888 | 20000 | 13825 | 7336 | 990 | 63% | 71% | 82% | 2000 | 5042 | 4581 | 4160 | 0 | wordfreq, ud, unimorph, kaikki, tatoeba |
| en | 735 | 20000 | 14746 | 5700 | 1500 | 78% | 87% | 96% | 2000 | 0 | 0 | 0 | 5991 | wordfreq, ud, unimorph, kelly, tatoeba |
| es | 850 | 20000 | 11252 | 9488 | 1127 | 71% | 80% | 90% | 2000 | 4680 | 4575 | 4560 | 0 | wordfreq, ud, unimorph, kaikki, tatoeba |
| fr | 882 | 20000 | 13151 | 7570 | 1500 | 72% | 81% | 91% | 2000 | 4271 | 4033 | 4623 | 0 | wordfreq, ud, unimorph, kaikki, tatoeba |
| it | 932 | 20000 | 13499 | 7434 | 1500 | 73% | 82% | 92% | 2000 | 3559 | 3124 | 4420 | 4634 | wordfreq, ud, unimorph, kaikki, kelly, tatoeba |
| zh | 710 | 20000 | 19945 | 57 | 138 | 64% | 75% | 88% | 2000 | 0 | 0 | 0 | 7173 | wordfreq, ud, kelly, tatoeba |
| ja | 775 | 20000 | 18351 | 2056 | 953 | 73% | 82% | 92% | 2000 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| ko | 738 | 20000 | 19258 | 1279 | 168 | 74% | 82% | 89% | 2000 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| ar | 796 | 20000 | 10173 | 10893 | 376 | 62% | 76% | 90% | 2000 | 0 | 0 | 0 | 4596 | wordfreq, ud, unimorph, kelly, tatoeba |
| ru | 969 | 20000 | 10450 | 11044 | 208 | 47% | 57% | 73% | 859 | 3051 | 3085 | 4586 | 4939 | wordfreq, ud, unimorph, kaikki, kelly, tatoeba |
| nl | 889 | 20000 | 15783 | 4952 | 1285 | 73% | 80% | 89% | 2000 | 2971 | 2686 | 3717 | 0 | wordfreq, ud, unimorph, kaikki, tatoeba |
| sv | 793 | 20000 | 13122 | 7678 | 690 | 69% | 76% | 86% | 2000 | 3004 | 2816 | 1569 | 5869 | wordfreq, ud, unimorph, kaikki, kelly, tatoeba |
| no | 740 | 20000 | 12726 | 8306 | 1500 | 73% | 81% | 90% | 2000 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| da | 815 | 20000 | 15467 | 4853 | 739 | 71% | 79% | 88% | 2000 | 2272 | 2091 | 2111 | 0 | wordfreq, ud, unimorph, kaikki, tatoeba |
| fi | 714 | 20000 | 8416 | 12356 | 1383 | 46% | 55% | 69% | 2000 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| sr | 580 | 20000 | 10068 | 11342 | 269 | 56% | 67% | 82% | 1362 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| hu | 671 | 20000 | 12063 | 8810 | 152 | 54% | 63% | 76% | 2000 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| cs | 735 | 20000 | 10728 | 10281 | 1500 | 51% | 61% | 77% | 2000 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| pl | 850 | 20000 | 8980 | 12491 | 1500 | 54% | 64% | 79% | 2000 | 2922 | 2628 | 4472 | 0 | wordfreq, ud, unimorph, kaikki, tatoeba |
| tr | 732 | 20000 | 11492 | 8957 | 1434 | 47% | 58% | 75% | 2000 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| el | 925 | 20000 | 16912 | 4320 | 172 | 66% | 72% | 79% | 1106 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| he | 719 | 20000 | 8867 | 11807 | 269 | 64% | 75% | 89% | 2000 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| id | 671 | 20000 | 14495 | 5814 | 468 | 67% | 78% | 89% | 1842 | 0 | 0 | 0 | 0 | wordfreq, ud, unimorph, tatoeba |
| vi | 433 | 10441 | 10441 | 0 | 67 | 69% | 72% | 72% | 1837 | 0 | 0 | 0 | 0 | wordfreq, ud, tatoeba |
| th | 824 | 15000 | 15000 | 0 | 0 | 86% | 93% | 97% | 1262 | 0 | 0 | 0 | 0 | tnc, ud, tatoeba |
