import unittest

from lexlib import cefrj_levels, collocations, conllu_trees, index_omw, kaikki_register, read_omw, senses, tidy


class TestLex(unittest.TestCase):
    def test_omw_and_senses(self):
        de = read_omw(['# Wiktionary\tdeu\n', '02828884-n\tdeu:lemma\tBank\n', '08420278-n\tdeu:lemma\tBank\n',
                       '08420278-n\tdeu:def\tGeldinstitut\n', '01234567-v\tdeu:lemma\tBank\n'])
        self.assertEqual(len(de), 3)
        w2s, _ = index_omw(de)
        _, pt = index_omw([('02828884-n', 'Banco'), ('02828884-n', 'banco'), ('02828884-n', 'assento'),
                           ('08420278-n', 'banco'), ('08420278-n', 'Bancos'), ('01234567-v', 'apostar')])
        _, en = index_omw([('02828884-n', 'bench'), ('08420278-n', 'bank')])
        z = {'banco': 5.0, 'assento': 4.2, 'apostar': 4.0, 'bancos': 4.5}
        s = senses('Bank', 'N', w2s, pt, en, z, {})
        # "banco" já saiu no 1º sentido: o 2º fica sem palavra nova e cai; o verbo não entra num substantivo
        self.assertEqual(s, [['N', ['banco', 'assento'], 'pt']])
        self.assertEqual(senses('Johannes', 'P', {'Johannes': ['08420278-n']}, pt, en, z, {}), [])
        self.assertEqual(senses('Bank', 'F', w2s, pt, en, z, {}), [])
        # sem glosa PT, cai para EN
        _, pt2 = index_omw([])
        self.assertEqual(senses('Bank', 'N', w2s, pt2, en, {}, {'bench': 4.6, 'bank': 5.0})[0][2], 'en')

    def test_tidy(self):
        self.assertEqual(tidy(['Hospital', 'hospital', 'Hospitais', 'Cabeça e pescoço', 'cabeça']), ['hospital', 'cabeça'])
        self.assertEqual(tidy(['palácio', 'palácios', 'ONU']), ['palácio', 'ONU'])

    def test_collocations(self):
        conll = []
        for _ in range(2):
            conll += ['1\tSie\tsie\tPRON\t_\t_\t2\tnsubj\t_\t_', '2\tsitzt\tsitzen\tVERB\t_\t_\t0\troot\t_\t_',
                      '3\tauf\tauf\tADP\t_\t_\t6\tcase\t_\t_', '4\tder\tder\tDET\t_\t_\t5\tdet\t_\t_',
                      '5\talten\talt\tADJ\t_\t_\t6\tamod\t_\t_', '6\tBank\tBank\tNOUN\t_\t_\t2\tobl\t_\t_', '']
        co = collocations(list(conllu_trees(conll)), {'Bank', 'sitzen', 'alt'})
        self.assertIn('sitzen auf Bank', co['Bank'])
        self.assertIn('alt Bank', co['Bank'])
        self.assertEqual(collocations(list(conllu_trees(conll[:7])), {'Bank'}), {})  # 1 ocorrência só: fora

    def test_register(self):
        e = {'senses': [{'glosses': ['Kopf'], 'tags': ['colloquial']}, {'glosses': ['x'], 'tags': ['informal']}]}
        self.assertEqual(kaikki_register([e]), 'c')
        self.assertEqual(kaikki_register([e, {'senses': [{'glosses': ['y'], 'tags': []}]}]), '')
        self.assertEqual(kaikki_register([{'senses': [{'glosses': ['plural of x'], 'tags': ['form-of']}, {'glosses': ['z'], 'tags': ['vulgar']}]}]), 'v')

    def test_cefrj(self):
        rows = [{'headword': 'a/an', 'CEFR': 'A1'}, {'headword': 'bank', 'CEFR': 'B1'}, {'headword': 'bank', 'CEFR': 'A2'}, {'headword': 'x', 'CEFR': ''}]
        self.assertEqual(cefrj_levels(rows), {'a': 1, 'an': 1, 'bank': 2})


if __name__ == '__main__':
    unittest.main()
