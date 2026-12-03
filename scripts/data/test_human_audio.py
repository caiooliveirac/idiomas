import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from human_audio import audios_from_html, pick  # noqa: E402


class Pick(unittest.TestCase):
    def test_prefere_a_licenca_mais_aberta(self):
        rows = [('9', 'ana', 'CC BY-NC-ND 3.0'), ('3', 'bob', 'CC BY 4.0'), ('4', 'cia', '')]
        self.assertEqual(pick(rows), ('3', 'bob', 'CC BY 4.0'))

    def test_empate_fica_com_o_menor_id(self):
        rows = [('20', 'a', 'CC BY-NC 4.0'), ('8', 'b', 'CC BY-NC 4.0')]
        self.assertEqual(pick(rows)[0], '8')

    def test_licenca_vazia_nao_entra(self):
        self.assertIsNone(pick([('1', 'a', ''), ('2', 'b', 'Licensing issue')]))

    def test_nd_entra_porque_o_arquivo_nao_e_editado(self):
        self.assertEqual(pick([('5', 'CK', 'CC BY-NC-ND 3.0')])[2], 'CC BY-NC-ND 3.0')

    def test_html_ignora_audio_da_traducao(self):
        html = ('{"id":7,"text":"Hallo.","audios":[{"id":99,"author":"CK","license":"CC BY 4.0"}],'
                '"translations":[{"id":8,"text":"Hi.","audios":[{"id":100,"author":"x","license":"CC BY 4.0"}]}]}')
        self.assertEqual(audios_from_html(html, 7), [('99', 'CK', 'CC BY 4.0')])
        self.assertIsNone(pick(audios_from_html('{"id":7,"text":"Hallo.","audios":[{"id":5,"author":"Z","license":""}]}', 7)))
