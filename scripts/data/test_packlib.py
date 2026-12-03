"""Testes do pipeline W10: python3 -m unittest discover -s scripts/data"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from packlib import (LemmaIndex, PackInput, build_pack, coverage, iter_conllu, iter_unimorph, norm_form,  # noqa: E402
                     pick_examples, read_count_list, strip_clitics, strip_marks)

CONLLU_DE = """# sent_id = s1
# text = Ich gehe heute nach Hause.
1\tIch\tich\tPRON\t_\t_\t2\tnsubj\t_\t_
2\tgehe\tgehen\tVERB\t_\t_\t0\troot\t_\t_
3\theute\theute\tADV\t_\t_\t2\tadvmod\t_\t_
4\tnach\tnach\tADP\t_\t_\t5\tcase\t_\t_
5\tHause\tHaus\tNOUN\t_\t_\t2\tobl\t_\tSpaceAfter=No
6\t.\t.\tPUNCT\t_\t_\t2\tpunct\t_\t_

# sent_id = s2
# text = Anna geht nach Berlin.
1\tAnna\tAnna\tPROPN\t_\t_\t2\tnsubj\t_\t_
2\tgeht\tgehen\tVERB\t_\t_\t0\troot\t_\t_
3\tnach\tnach\tADP\t_\t_\t4\tcase\t_\t_
4\tBerlin\tBerlin\tPROPN\t_\t_\t2\tobl\t_\tSpaceAfter=No
5\t.\t.\tPUNCT\t_\t_\t2\tpunct\t_\t_

# sent_id = s3
# text = Das Haus ist sehr alt.
1-2\tDas Haus\t_\t_\t_\t_\t_\t_\t_\t_
1\tDas\tder\tDET\t_\t_\t2\tdet\t_\t_
2\tHaus\tHaus\tNOUN\t_\t_\t5\tnsubj\t_\t_
3\tist\tsein\tAUX\t_\t_\t5\tcop\t_\t_
4\tsehr\tsehr\tADV\t_\t_\t5\tadvmod\t_\t_
5\talt\talt\tADJ\t_\t_\t0\troot\t_\tSpaceAfter=No
6\t.\t.\tPUNCT\t_\t_\t5\tpunct\t_\t_
"""

UM_DE = ['Haus\tHäuser\tN;NOM;PL\n', 'Haus\tHauses\tN;GEN;SG\n', 'gehen\tging\tV;IND;PST;1;SG\n', 'alt\tälter\tADJ;CMPR\n']

FREQ_DE = [('ich', 7.0), ('das', 6.9), ('ist', 6.8), ('der', 6.8), ('nach', 6.0), ('geht', 5.5), ('heute', 5.4), ('haus', 5.3),
           ('sehr', 5.3), ('alt', 5.0), ('gehe', 4.9), ('hause', 4.8), ('häuser', 4.5), ('ging', 4.5), ('älter', 4.2),
           ('berlin', 5.0), ('anna', 4.4), ('2020', 5.0), ('Ich', 6.0)]


def mk_index(lang='de'):
    idx = LemmaIndex(lang=lang)
    idx.vocab = {norm_form(w, lang): z for w, z in FREQ_DE}
    sents = list(iter_conllu(CONLLU_DE.splitlines(True)))
    idx.add_ud(sents, lang)
    idx.add_unimorph(iter_unimorph(UM_DE), lang)
    return idx, sents


class Parsers(unittest.TestCase):
    def test_conllu_skips_multiword_and_reads_text(self):
        sents = list(iter_conllu(CONLLU_DE.splitlines(True)))
        self.assertEqual(len(sents), 3)
        self.assertEqual(sents[0].text, 'Ich gehe heute nach Hause.')
        self.assertEqual([t[0] for t in sents[2].toks], ['Das', 'Haus', 'ist', 'sehr', 'alt', '.'])

    def test_count_list_to_zipf(self):
        rows = read_count_list(['a 500000\n', 'b 500000\n', 'lixo\n'])
        self.assertEqual(len(rows), 2)
        self.assertAlmostEqual(rows[0][1], 8.69897, places=4)  # metade dos tokens = 5e8 por bilhão

    def test_strip_marks_only_ar_he(self):
        self.assertEqual(strip_marks('مِفْتَاحَيْ', 'ar'), 'مفتاحي')
        self.assertEqual(strip_marks('שָׁלוֹם', 'he'), 'שלום')
        self.assertEqual(norm_form('Häuser', 'de'), 'häuser')  # trema alemão fica
        self.assertEqual(norm_form('Côté', 'fr'), 'côté')

    def test_clitics(self):
        self.assertIn('حكومة', strip_clitics('والحكومة', 'ar'))
        self.assertIn('בית', strip_clitics('הבית', 'he'))
        self.assertEqual(strip_clitics('haus', 'de'), [])


class Lemmas(unittest.TestCase):
    def test_ud_beats_unimorph_and_unimorph_fills_gaps(self):
        idx, _ = mk_index()
        self.assertEqual(idx.best('hause'), ('Haus', 'N'))
        self.assertEqual(idx.best('häuser'), ('Haus', 'N'))   # só no UniMorph
        self.assertEqual(idx.best('ging'), ('gehen', 'V'))
        self.assertEqual(idx.best('anna'), ('Anna', 'P'))
        self.assertIsNone(idx.best('xyz'))

    def test_rare_ud_lemma_rejected(self):
        idx = LemmaIndex(lang='ja')
        idx.vocab = {'する': 6.5, '為る': 1.0}
        idx.ud['し'][('為る', 'V')] += 5
        self.assertIsNone(idx.best('し'))

    def test_pack_shapes_and_lemma_sum(self):
        idx, sents = mk_index()
        p = build_pack(PackInput('de', FREQ_DE, idx, sents, [{'id': 'x'}], top=100, max_examples=10, ex_source=0), '2026-12-03')
        self.assertEqual(len(p['forms']), len(p['z']))
        self.assertEqual(len(p['forms']), len(p['fl']))
        self.assertEqual(len(p['lemmas']), len(p['pos']))
        self.assertNotIn('2020', p['forms'])                  # números fora
        self.assertEqual(p['forms'].count('ich'), 1)          # 'Ich' e 'ich' fundidos
        self.assertIn('Haus', p['lemmas'])                    # grafia do dicionário
        # haus + hause + häuser somam: Haus fica acima de 'alt'
        self.assertLess(p['lemmas'].index('Haus'), p['lemmas'].index('alt'))
        i = p['forms'].index('häuser')
        self.assertEqual(p['lemmas'][p['fl'][i]], 'Haus')
        self.assertEqual(p['fl'][p['forms'].index('alt')], -1)
        self.assertEqual(p['pos'][p['lemmas'].index('Anna')], 'P')

    def test_examples_skip_propn_and_prefer_frequent_context(self):
        idx, sents = mk_index()
        p = build_pack(PackInput('de', FREQ_DE, idx, sents, [{'id': 'x'}], top=100, max_examples=10, ex_source=0), '2026-12-03')
        texts = [e[1] for e in p['ex']]
        self.assertNotIn('Anna geht nach Berlin.', texts)
        self.assertTrue(all(p['pos'][e[0]] in 'NVAD' for e in p['ex']))
        self.assertTrue(all(e[2] == 0 for e in p['ex']))

    def test_coverage(self):
        _, sents = mk_index()
        self.assertGreater(coverage(sents, ['ich', 'nach', 'haus', 'das'], 'de', 4), 0.2)
        self.assertEqual(coverage([], ['a'], 'de', 1), 0.0)

    def test_pick_examples_cap(self):
        idx, sents = mk_index()
        lidx = {'ich': 0, 'gehen': 1, 'heute': 2, 'nach': 3, 'haus': 4, 'der': 5, 'sein': 6, 'sehr': 7, 'alt': 8}
        ex = pick_examples(sents, 'de', lidx, 'FVDFNFFDA', 1, 0)
        self.assertEqual(len(ex), 1)


class Korean(unittest.TestCase):
    def test_eojeol_split_into_morphemes(self):
        from packlib import iter_conllu_ko
        lines = ['# text = 보수를 나누는\n', '1\t보수를\t보수+를\tNOUN\tNNG+JKO\t_\t2\tobj\t_\t_\n',
                 '2\t나누는\t나누+는\tVERB\tVV+ETM\t_\t0\troot\t_\t_\n', '\n']
        s = list(iter_conllu_ko(lines))[0]
        self.assertEqual(s.toks, [('보수', '보수', 'NOUN'), ('를', '를', 'ADP'), ('나누', '나누', 'VERB'), ('는', '는', 'PART')])


if __name__ == '__main__':
    unittest.main()
