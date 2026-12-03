"""Segmentação e etiquetagem para coreano, tailandês e vietnamita (Corpus Engine P0, W20).

Por que existe: o `pick_tatoeba` dividia a frase por espaço (ou por maior casamento de até 6 letras) e exigia que
toda palavra estivesse nas formas do pacote, com POS de conteúdo vindo do UD. Isso falha em três idiomas:
- ko: o espaço separa eojeol (palavra + partículas: 친구와), mas as formas do wordfreq são morfemas (친구, 와).
  Resultado: 85 frases.
- th: não há espaço entre palavras e muitas palavras têm mais de 6 letras; o pacote não tem POS (tudo X).
  Resultado: 0 frases.
- vi: o espaço separa sílabas, não palavras (người ta); o POS do UD cobre ~1.000 dos 10 mil lemas.
  Resultado: 884 frases.

Aqui cada idioma tem um analisador de verdade (kiwipiepy, PyThaiNLP, underthesea; todos offline, instalados por
pip) que devolve tokens com POS universal. A cobertura passa a ser medida em lemas de conteúdo; morfema gramatical
(partícula, terminação, pontuação) é classe fechada e não conta como palavra desconhecida.

Tok: (superfície, chave do lema, UPOS, conteúdo?, âncora?) — âncora = pode virar o lema do card.
"""
from __future__ import annotations

from typing import Callable, NamedTuple


class Tok(NamedTuple):
    surface: str
    lemma: str      # chave do lema na grafia do pacote (sem normalizar)
    upos: str       # NOUN VERB ADJ ADV PRON NUM PROPN X…
    content: bool   # conta para a cobertura (precisa estar no pacote)
    anchor: bool    # pode ser o lema do card


Analyzer = Callable[[str], 'list[Tok] | None']

# ---------- coreano (kiwipiepy, tags Sejong) ----------
_KO_POS = {'NNG': 'NOUN', 'NNP': 'PROPN', 'NNB': 'NOUN', 'NR': 'NUM', 'NP': 'PRON', 'VV': 'VERB', 'VA': 'ADJ',
           'VX': 'AUX', 'VCP': 'AUX', 'VCN': 'AUX', 'MM': 'DET', 'MAG': 'ADV', 'MAJ': 'CCONJ', 'IC': 'INTJ', 'XR': 'NOUN'}


def ko_analyzer() -> Analyzer:
    from kiwipiepy import Kiwi  # pip install kiwipiepy
    kiwi = Kiwi()

    def run(text: str) -> list[Tok] | None:
        out = []
        for t in kiwi.tokenize(text):
            tag = t.tag.split('-')[0]
            upos = _KO_POS.get(tag)
            if upos is None:  # J* partícula, E* terminação, X* afixo, S* símbolo: classe fechada
                continue
            if tag == 'NNP':
                return None  # nome próprio: a frase não ensina vocabulário geral
            lemma = t.form + '다' if tag in ('VV', 'VA', 'VX') else t.form
            out.append(Tok(t.form, lemma, upos, upos not in ('AUX',), upos in ('NOUN', 'VERB', 'ADJ', 'ADV')))
        return out
    return run


# ---------- tailandês (PyThaiNLP: newmm + perceptron orchid_ud) ----------
def th_analyzer() -> Analyzer:
    from pythainlp.tag import pos_tag  # pip install pythainlp
    from pythainlp.tokenize import word_tokenize

    def run(text: str) -> list[Tok] | None:
        words = [w for w in word_tokenize(text, engine='newmm', keep_whitespace=False) if w.strip()]
        out = []
        for w, upos in pos_tag(words, corpus='orchid_ud'):
            if upos == 'PUNCT' or not any(ch.isalpha() for ch in w):
                continue
            if upos == 'PROPN':
                return None
            out.append(Tok(w, w, upos, True, upos in ('NOUN', 'VERB', 'ADJ', 'ADV')))
        return out
    return run


# ---------- vietnamita (underthesea: palavra + POS VLSP) ----------
_VI_POS = {'N': 'NOUN', 'Nc': 'NOUN', 'Nu': 'NOUN', 'Ny': 'NOUN', 'V': 'VERB', 'A': 'ADJ', 'R': 'ADV', 'P': 'PRON',
           'M': 'NUM', 'E': 'ADP', 'C': 'CCONJ', 'CC': 'CCONJ', 'L': 'DET', 'T': 'PART', 'I': 'INTJ', 'X': 'X', 'Np': 'PROPN'}


def vi_analyzer() -> Analyzer:
    from underthesea import pos_tag  # pip install underthesea

    def run(text: str) -> list[Tok] | None:
        out = []
        for w, tag in pos_tag(text):
            if tag == 'CH':
                continue
            upos = _VI_POS.get(tag, 'X')
            if upos == 'PROPN':
                return None
            syl = w.split()
            # o pacote do vietnamita é por sílaba (wordfreq): palavra de várias sílabas conta cada sílaba para a
            # cobertura, mas só palavra de uma sílaba vira âncora (a sílaba 'người' de 'người ta' não é o lema).
            for s in syl:
                out.append(Tok(s, s, upos, True, len(syl) == 1 and upos in ('NOUN', 'VERB', 'ADJ', 'ADV')))
        return out
    return run


ANALYZERS: dict[str, Callable[[], Analyzer]] = {'ko': ko_analyzer, 'th': th_analyzer, 'vi': vi_analyzer}

UPOS_CHAR = {'NOUN': 'N', 'VERB': 'V', 'ADJ': 'A', 'ADV': 'D'}


def analyzer_for(lang: str) -> Analyzer | None:
    """None se o idioma não precisa (espaço = palavra) ou se a biblioteca não está instalada."""
    make = ANALYZERS.get(lang)
    if not make:
        return None
    try:
        return make()
    except ImportError as e:
        import sys
        print(f'  {lang}: analisador ausente ({e.name}); pip install kiwipiepy pythainlp underthesea', file=sys.stderr)
        return None
