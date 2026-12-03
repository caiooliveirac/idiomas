import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extras import kelly_layer, kelly_levels, segment, dec_plural, enc_plural, kaikki_layers, pick_tatoeba, read_kaikki  # noqa: E402
from packlib import norm_form  # noqa: E402


def kline(word, pos, exp, forms=(), ipa=None, nested=None):
    e = {'pos': pos, 'head_templates': [{'expansion': exp}], 'forms': list(forms)}
    if nested:
        e['synonyms'] = [{'word': nested}]
    e['sounds'] = [{'ipa': ipa}] if ipa else []
    e['word'] = word
    e['lang'] = 'German'
    e['lang_code'] = 'de'
    return json.dumps(e, ensure_ascii=False)


class Kaikki(unittest.TestCase):
    def test_gender_plural_ipa(self):
        lines = [
            kline('Hund', 'noun', 'Hund m (strong, genitive Hundes, plural Hunde)',
                  [{'form': 'Hundes', 'tags': ['genitive']}, {'form': 'Hünde', 'tags': ['error-unknown-tag', 'plural']},
                   {'form': 'Hunde', 'tags': ['plural']}], '/hʊnt/', nested='Köter'),
            kline('Leute', 'noun', 'Leute pl'),
            kline('Mann', 'noun', 'Mann m (plural Männer)', [{'form': 'Männer', 'tags': ['plural']}]),
            kline('год', 'noun', 'го́д • (god) m inan (genitive го́да, nominative plural го́ды)', [{'form': 'го́ды', 'tags': ['nominative', 'plural']}]),
            kline('día', 'noun', 'día m (plural días)', [{'form': 'días', 'tags': ['plural']}]),
            kline('gehen', 'verb', 'gehen (class 7)', ipa='[ˈɡeːən]'),
        ]
        kk = read_kaikki(lines, {'Hund', 'Leute', 'Mann', 'gehen', 'год', 'día'})
        self.assertEqual(kk['día']['N'], {'g': 'm', 'pl': 'días'})
        self.assertEqual(kk['год']['N'], {'g': 'm', 'pl': 'го́ды'})
        self.assertEqual(kk['Hund']['N'], {'g': 'm', 'pl': 'Hunde'})
        self.assertEqual(kk['Hund']['ipa'], 'hʊnt')
        self.assertEqual(kk['Leute']['N']['g'], 'p')
        self.assertNotIn('N', kk['gehen'])
        self.assertEqual(kk['gehen']['ipa'], 'ˈɡeːən')
        # a linha do Hund cita "Köter" aninhado: não pode virar entrada de Köter
        self.assertNotIn('Köter', read_kaikki(lines, {'Köter'}))
        lay = kaikki_layers(['gehen', 'Hund', 'Mann'], 'VNN', kk, ipa_top=2)
        self.assertEqual(lay['g'], '-mm')
        self.assertEqual(lay['pl'], ['', '+e', 'Männer'])
        self.assertEqual(lay['ipa'], ['ˈɡeːən', 'hʊnt'])

    def test_plural_codec(self):
        for l, p in (('Hund', 'Hunde'), ('Leben', 'Leben'), ('Mann', 'Männer'), ('Kind', None)):
            self.assertEqual(dec_plural(l, enc_plural(l, p)), p)


class Tatoeba(unittest.TestCase):
    def test_pick_prefers_frequent_then_pt(self):
        forms = ['ich', 'das', 'ist', 'gut', 'haus', 'sehe', 'groß', 'zebra']
        rank = {f: i + 1 for i, f in enumerate(forms)}
        lemma = {'ich': 0, 'das': 1, 'ist': 2, 'gut': 3, 'haus': 4, 'sehe': 5, 'groß': 6, 'zebra': 7}
        pos = 'FFVANVAN'
        sents = [(1, 'Das Haus ist groß.', 'ana'), (2, 'Das Haus ist gut.', 'bob'), (3, 'Ich sehe das Zebra.', ''),
                 (4, 'Das Haus ist 3 Jahre alt.', 'x'), (5, 'Ich sehe Berlin.', 'y')]
        trans = {1: [('en', 'The house is big.')], 2: [('pt', 'A casa é boa.'), ('en', 'The house is good.')],
                 3: [('pt', 'Vejo a zebra.')], 4: [('pt', 'x')], 5: [('pt', 'Vejo Berlim.')]}
        tx = pick_tatoeba(sents, trans, 'de', rank, lemma, pos, norm_form, cap=10)
        by = {t[0]: t for t in tx}
        self.assertEqual(by[4][1:5], ['Das Haus ist gut.', 'A casa é boa.', 'pt', 2])  # outras palavras mais frequentes
        self.assertEqual(by[7][1], 'Ich sehe das Zebra.')
        self.assertNotIn(5, {t[4] for t in tx})   # Berlin fora das formas
        self.assertNotIn(4, {t[4] for t in tx})   # número


    def test_segment_sem_espaco(self):
        forms = {'我': 1, '喜欢': 2, '喜': 9, '猫': 3, '。': 99}
        self.assertEqual(segment('我喜欢猫。', forms), ['我', '喜欢', '猫'])
        self.assertIsNone(segment('我喜欢狗。', forms))


class Kelly(unittest.TestCase):
    def test_levels(self):
        lv = kelly_levels([('di', 'A1'), ('il, lo, la', 'A1'), ('casa', '“A2”'), ('casa', 'B1'), ('cane', 'x')], 'it', norm_form)
        self.assertEqual(lv, {'di': 1, 'il': 1, 'lo': 1, 'la': 1, 'casa': 2})
        self.assertEqual(kelly_layer(['casa', 'cane', 'Di'], 'it', lv, norm_form), '2-1')


if __name__ == '__main__':
    unittest.main()
