import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import difficulty, grammar_tags, norm_text, object_key, sentence_id, sources  # noqa: E402
from fleurs import pick_recordings  # noqa: E402
from lingualibre import choose, word_of  # noqa: E402


class Ids(unittest.TestCase):
    def test_stable_and_dedup(self):
        self.assertEqual(sentence_id('de', 'Es hängt vom Wetter ab.'), sentence_id('de', 'es hängt  vom Wetter ab'))
        self.assertNotEqual(sentence_id('de', 'Es hängt vom Wetter ab.'), sentence_id('nl', 'Es hängt vom Wetter ab.'))
        self.assertEqual(norm_text('Hallo, Welt!'), 'hallo welt')
        self.assertEqual(object_key('de', 'fleurs', 'ab' + '0' * 62, 'mp3'), f"corpus/de/fleurs/ab/ab{'0' * 62}.mp3")


class Enrich(unittest.TestCase):
    def test_grammar_de(self):
        t = grammar_tags('de', 'Ich weiß nicht, wovon es abhängt, obwohl ich gefragt habe.')
        self.assertIn('sub:obwohl', t)
        self.assertIn('perfekt', t)
        self.assertEqual(grammar_tags('xx', 'qualquer'), [])

    def test_difficulty_monotonic(self):
        easy = difficulty({'n_words': 4, 'max_rank': 300, 'unknown': 0})
        hard = difficulty({'n_words': 28, 'max_rank': 12000, 'unknown': 3})
        self.assertLess(easy[0], hard[0])
        self.assertEqual(easy[1], 'A1')


class Sources(unittest.TestCase):
    def test_registry(self):
        s = sources()
        self.assertFalse(s['commonvoice']['redistribute'])  # termos do Mozilla Data Collective
        self.assertEqual(s['flores_plus']['role'], 'eval')
        self.assertTrue(s['fleurs']['redistribute'])


class Fleurs(unittest.TestCase):
    def test_pick_alternates_gender(self):
        rows = [{'file': 'a', 'gender': 'male'}, {'file': 'b', 'gender': 'male'}, {'file': 'c', 'gender': 'female'}]
        self.assertEqual([r['file'] for r in pick_recordings(rows, 2)], ['a', 'c'])
        self.assertEqual(len(pick_recordings(rows, 5)), 3)


class LinguaLibre(unittest.TestCase):
    def test_word_of(self):
        self.assertEqual(word_of('File:LL-Q188 (deu)-Natschoba-Hund.wav', 'Natschoba'), 'Hund')
        self.assertEqual(word_of('File:LL-Q188 (deu)-Jean-Luc-Hand-in-Hand.wav', 'Jean-Luc'), 'Hand-in-Hand')
        self.assertIsNone(word_of('File:Outra coisa.wav', 'x'))

    def test_license_gate(self):
        ok = {'extmetadata': {'LicenseShortName': {'value': 'CC BY-SA 4.0'}, 'Artist': {'value': '<a href="x">Ana</a>'}},
              'derivatives': [{'src': 'https://u/x.mp3', 'type': 'audio/mpeg'}], 'url': 'https://u/x.wav', 'user': 'Ana'}
        c = choose(ok)
        self.assertEqual((c['license'], c['author'], c['ext']), ('CC BY-SA 4.0', 'Ana', 'mp3'))
        bad = {**ok, 'extmetadata': {'LicenseShortName': {'value': 'Fair use'}}}
        self.assertIsNone(choose(bad))


if __name__ == '__main__':
    unittest.main()
