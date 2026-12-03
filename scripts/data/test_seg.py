"""W20 P0: coreano, tailandês e vietnamita escolhem frases reais pelo analisador, não pelo espaço.
Usa o pacote versionado do idioma; pula se a biblioteca do analisador não estiver instalada."""
import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extras import pick_tatoeba  # noqa: E402
from packlib import norm_form  # noqa: E402
from seg import analyzer_for  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def load(lang):
    with open(os.path.join(ROOT, 'src', 'data', 'lang', 'packs', f'{lang}.json'), encoding='utf-8') as f:
        p = json.load(f)
    rank = {f: i + 1 for i, f in enumerate(p['forms'])}
    lidx = {}
    for i, l in enumerate(p['lemmas']):
        lidx.setdefault(norm_form(l, lang), i)
    lemma = {}
    for f, li in zip(p['forms'], p['fl']):
        x = li if li >= 0 else lidx.get(f)
        if x is not None:
            lemma[f] = x
    return p, rank, lemma, lidx


SENTS = {
    'ko': ['저는 어제 친구와 같이 영화를 봤어요.', '나 따라 해.', '이 책은 정말 재미있어요.', '물 좀 주세요.', '오늘 날씨가 좋네요.'],
    'th': ['ฉันชอบกินข้าวผัดมาก', 'วันนี้อากาศดีมาก', 'เขาไปโรงเรียนทุกวัน', 'ผมอยากดื่มน้ำ'],
    'vi': ['Căn nhà tôi đang ở không lớn lắm.', 'Tôi thích đọc sách.', 'Hôm nay trời rất đẹp.', 'Anh ấy đi làm mỗi ngày.'],
}


class Analyzers(unittest.TestCase):
    def run_lang(self, lang):
        an = analyzer_for(lang)
        if an is None:
            self.skipTest(f'analisador de {lang} ausente')
        p, rank, lemma, lidx = load(lang)
        sents = [(i + 1, s, 'u') for i, s in enumerate(SENTS[lang])]
        trans = {i + 1: [('en', 'x')] for i in range(len(sents))}
        before = pick_tatoeba(sents, trans, lang, rank, lemma, p['pos'], norm_form, cap=50)
        after = pick_tatoeba(sents, trans, lang, rank, lemma, p['pos'], norm_form, cap=50, analyze=an, lidx=lidx)
        return before, after, p

    def test_ko(self):
        before, after, p = self.run_lang('ko')
        self.assertGreater(len(after), len(before))
        lem = {p['lemmas'][r[0]] for r in after}
        self.assertTrue(lem & {'친구', '영화', '보다', '책', '날씨', '물'}, lem)

    def test_th(self):
        before, after, p = self.run_lang('th')
        self.assertEqual(before, [])  # o caminho antigo não acha nada (pacote sem POS)
        self.assertGreaterEqual(len(after), 2)

    def test_vi(self):
        _, after, p = self.run_lang('vi')
        self.assertGreaterEqual(len(after), 3)
        # sílaba de palavra composta não vira âncora: "hôm nay" não ancora em "hôm"
        self.assertNotIn('hôm', {p['lemmas'][r[0]] for r in after})


if __name__ == '__main__':
    unittest.main()
