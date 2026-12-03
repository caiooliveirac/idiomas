"""Funções puras do pipeline de dados linguísticos (W10).

Roda fora do app (sessão do Claude ou máquina local). Só biblioteca padrão + msgpack
(para ler o formato cBpack do wordfreq). Ver docs/specs/W10-dados-linguisticos.md.
"""
from __future__ import annotations

import gzip
import json
import math
import re
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import Iterable, Iterator

# ---------------------------------------------------------------- normalização

# Diacríticos de vocalização: o texto corrente em árabe e hebraico não os escreve,
# mas UniMorph e alguns lemas do UD vêm vocalizados. Só nesses idiomas tiramos as marcas.
_AR_MARKS = re.compile('[ؐ-ًؚ-ٰٟۖ-ۭـ]')
_HE_MARKS = re.compile('[֑-ׇ]')


def strip_marks(s: str, lang: str) -> str:
    if lang == 'ar':
        return _AR_MARKS.sub('', s)
    if lang == 'he':
        return _HE_MARKS.sub('', s)
    return s


def norm_form(s: str, lang: str) -> str:
    """Mesma ideia do `norm` do app (src/lib/text.ts): minúsculas, só letras/marcas/hífen."""
    s = unicodedata.normalize('NFC', strip_marks(s, lang)).lower()
    return ''.join(ch for ch in s if ch == '-' or unicodedata.category(ch)[0] in 'LM')


_CLITICS = {
    'ar': ['وال', 'فال', 'بال', 'كال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل', 'ك'],
    'he': ['וה', 'שה', 'מה', 'בה', 'לה', 'כש', 'ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ'],
}


def strip_clitics(k: str, lang: str) -> list[str]:
    """Candidatos sem proclíticos, do mais longo para o mais curto; sobra pelo menos 2 letras."""
    out = []
    for c in _CLITICS.get(lang, []):
        if k.startswith(c) and len(k) - len(c) >= 2:
            out.append(k[len(c):])
    return out


def clean_lemma(lemma: str) -> str:
    """Convenções de treebank que não são grafia: 'mieli#pide' (fronteira de composto no TDT finlandês),
    'uit_gaan' (verbo separável no Alpino holandês)."""
    return lemma.replace('#', '').replace('_', '') if len(lemma) > 1 else lemma


def is_wordlike(s: str) -> bool:
    return bool(s) and any(unicodedata.category(ch)[0] == 'L' for ch in s) and not any(ch.isdigit() for ch in s)


# ---------------------------------------------------------------- leitores

def read_cbpack(path: str) -> list[tuple[str, float]]:
    """wordfreq: lista [header, [palavras com -0 cB], [palavras com -1 cB], ...]. Zipf = (cB + 900) / 100."""
    import msgpack  # dependência só do pipeline

    with gzip.open(path, 'rb') as f:
        data = msgpack.load(f, raw=False)
    header = data[0]
    if not isinstance(header, dict) or header.get('format') != 'cB':
        raise ValueError(f'cBpack inesperado: {header!r}')
    out: list[tuple[str, float]] = []
    for i, words in enumerate(data[1:]):
        z = (900 - i) / 100
        for w in words:
            out.append((w, z))
    return out


def read_count_list(lines: Iterable[str]) -> list[tuple[str, float]]:
    """FrequencyWords (hermitdave): 'palavra contagem' por linha. Converte para Zipf."""
    rows = []
    for ln in lines:
        ln = ln.rstrip('\n')
        parts = ln.split('\t') if '\t' in ln else ln.rsplit(' ', 1)
        if len(parts) == 2 and parts[1].isdigit():
            rows.append((parts[0], int(parts[1])))
    total = sum(c for _, c in rows) or 1
    return [(w, math.log10(c / total * 1e9)) for w, c in rows]


@dataclass
class Sent:
    text: str
    toks: list[tuple[str, str, str]]  # (forma, lema, UPOS)


def iter_conllu(lines: Iterable[str]) -> Iterator[Sent]:
    text, toks = '', []
    for ln in lines:
        ln = ln.rstrip('\n')
        if not ln:
            if toks:
                yield Sent(text, toks)
            text, toks = '', []
        elif ln.startswith('# text ='):
            text = ln[8:].strip()
        elif ln.startswith('#'):
            continue
        else:
            c = ln.split('\t')
            if len(c) < 4 or '-' in c[0] or '.' in c[0]:
                continue  # tokens multipalavra e nós vazios
            toks.append((c[1], c[2], c[3]))
    if toks:
        yield Sent(text, toks)


def iter_unimorph(lines: Iterable[str]) -> Iterator[tuple[str, str, str]]:
    """UniMorph: lema<TAB>forma<TAB>traços (o primeiro traço costuma ser a POS: N, V, ADJ, V.PTCP…)."""
    for ln in lines:
        c = ln.rstrip('\n').split('\t')
        if len(c) >= 3 and c[0] and c[1]:
            yield c[0], c[1], c[2]


_KO_XPOS = [('NNP', 'PROPN'), ('NN', 'NOUN'), ('NR', 'NUM'), ('NP', 'PRON'), ('VV', 'VERB'), ('VA', 'ADJ'), ('VX', 'AUX'),
            ('VC', 'AUX'), ('MAG', 'ADV'), ('MAJ', 'CCONJ'), ('MM', 'DET'), ('IC', 'INTJ'), ('J', 'ADP'), ('E', 'PART'),
            ('X', 'PART'), ('SN', 'NUM'), ('S', 'PUNCT')]


def iter_conllu_ko(lines: Iterable[str]) -> Iterator[Sent]:
    """Coreano: o UD-GSD traz eojeol (palavra + partículas) com lema '나누+는' e XPOS 'VV+ETM'. O wordfreq
    coreano é segmentado em morfemas (MeCab-ko), então explodimos cada eojeol nos seus morfemas."""
    text, toks = '', []
    for ln in lines:
        ln = ln.rstrip('\n')
        if not ln:
            if toks:
                yield Sent(text, toks)
            text, toks = '', []
        elif ln.startswith('# text ='):
            text = ln[8:].strip()
        elif not ln.startswith('#'):
            c = ln.split('\t')
            if len(c) < 5 or '-' in c[0] or '.' in c[0]:
                continue
            ms, xs = c[2].split('+'), c[4].split('+')
            if len(ms) != len(xs):
                ms, xs = [c[2].replace('+', '')], [xs[0]]
            for m, x in zip(ms, xs):
                upos = next((u for pre, u in _KO_XPOS if x.startswith(pre)), 'X')
                toks.append((m, m, upos))
    if toks:
        yield Sent(text, toks)


UPOS_CHAR = {'NOUN': 'N', 'VERB': 'V', 'ADJ': 'A', 'ADV': 'D', 'PROPN': 'P', 'AUX': 'F', 'ADP': 'F', 'DET': 'F',
             'PRON': 'F', 'CCONJ': 'F', 'SCONJ': 'F', 'PART': 'F', 'INTJ': 'F', 'NUM': 'X', 'X': 'X', 'SYM': 'X', 'PUNCT': 'X'}


def um_pos(feats: str) -> str:
    head = feats.split(';')[0]
    if head.startswith('V'):
        return 'V'
    return {'N': 'N', 'ADJ': 'A', 'ADV': 'D'}.get(head, 'X')


# ---------------------------------------------------------------- índice de lemas

@dataclass
class LemmaIndex:
    # forma normalizada -> Counter[(lema na grafia do dicionário, pos)]
    ud: dict[str, Counter] = field(default_factory=lambda: defaultdict(Counter))
    um: dict[str, Counter] = field(default_factory=lambda: defaultdict(Counter))

    # lema normalizado -> Counter de maiúscula/minúscula inicial das formas FORA do início da frase
    case: dict[str, Counter] = field(default_factory=lambda: defaultdict(Counter))

    def add_ud(self, sents: Iterable[Sent], lang: str):
        for s in sents:
            for i, (form, lemma, upos) in enumerate(s.toks):
                k = norm_form(form, lang)
                if k and lemma and lemma != '_':
                    lemma = clean_lemma(strip_marks(lemma, lang))
                    self.ud[k][(lemma, UPOS_CHAR.get(upos, 'X'))] += 1
                    if i > 0 and form[:1].isalpha():
                        self.case[norm_form(lemma, lang)]['U' if form[:1].isupper() else 'l'] += 1

    def add_unimorph(self, rows: Iterable[tuple[str, str, str]], lang: str, keep: set[str] | None = None):
        for lemma, form, feats in rows:
            k = norm_form(form, lang)
            if keep is not None and k not in keep:
                continue
            self.um[k][(strip_marks(lemma, lang), um_pos(feats))] += 1

    # vocabulário de referência (forma normalizada -> zipf) para validar lemas do UD
    vocab: dict[str, float] = field(default_factory=dict)
    lang: str = ''

    def _ok(self, lemma: str) -> bool:
        """Lema do UD só vale se for uma palavra corrente (evita grafias de dicionário raras, como 為る para する)."""
        return not self.vocab or self.vocab.get(norm_form(lemma, self.lang), 0.0) >= 1.5

    def best(self, k: str, lemma_freq: dict[str, float] | None = None, _depth: int = 0) -> tuple[str, str] | None:
        """UD (anotado em contexto) vence UniMorph (paradigma); empate em UniMorph: lema mais frequente.
        Em árabe e hebraico, se a forma não é conhecida, tenta tirar proclíticos (و ف ب ل ال / ו ה ב ל מ ש כ)."""
        if self.ud.get(k):
            for (lemma, pos), _ in self.ud[k].most_common(3):
                if self._ok(lemma):
                    return lemma, pos
        if self.um.get(k):
            cands = list(self.um[k])
            if lemma_freq:
                cands.sort(key=lambda c: -lemma_freq.get(norm_form(c[0], self.lang), 0.0))
            return cands[0]
        if _depth == 0:
            for rest in strip_clitics(k, self.lang):
                b = self.best(rest, lemma_freq, 1)
                if b:
                    return b
        return None


# ---------------------------------------------------------------- pacote

@dataclass
class PackInput:
    lang: str
    freq: list[tuple[str, float]]       # (forma, zipf) em ordem decrescente
    index: LemmaIndex
    sents: list[Sent]
    sources: list[dict]
    top: int = 20000
    max_examples: int = 1500
    ex_source: int = -1                 # índice em sources da fonte das frases
    en_vocab: dict[str, float] | None = None   # inglês, para marcar estrangeirismos crus (pos 'E')
    script_latin: bool = True
    n_pseudo: int = 200
    seed: int = 1


def build_pack(inp: PackInput, built: str) -> dict:
    lang = inp.lang
    seen: set[str] = set()
    forms: list[str] = []
    zs: list[int] = []
    for w, z in inp.freq:
        k = norm_form(w, lang)
        if not k or k in seen or not is_wordlike(k):
            continue
        seen.add(k)
        forms.append(k)
        zs.append(round(z * 10))
        if len(forms) >= inp.top:
            break

    # 1ª passada: lema provisório para estimar a frequência dos lemas (desempate do UniMorph)
    raw_lf: dict[str, float] = defaultdict(float)
    for k, z in zip(forms, zs):
        b = inp.index.best(k)
        raw_lf[norm_form(b[0], lang) if b else k] += 10 ** (z / 10)

    lemma_freq: dict[str, float] = defaultdict(float)
    lemma_disp: dict[str, Counter] = defaultdict(Counter)
    lemma_pos: dict[str, Counter] = defaultdict(Counter)
    form_lemma: list[str] = []
    for k, z in zip(forms, zs):
        b = inp.index.best(k, raw_lf)
        lemma, pos = (b if b else (k, 'X'))
        lk = norm_form(lemma, lang) or k
        f = 10 ** (z / 10)
        lemma_freq[lk] += f
        lemma_pos[lk][pos] += f
        # grafia de exibição: a do dicionário (Haus, não haus), a variante de maior frequência somada
        lemma_disp[lk][lemma if b else k] += f * (2 if b else 1)
        form_lemma.append(lk)

    if lang == 'ja':
        _ja_kana_display(forms, zs, form_lemma, lemma_disp, inp.index.vocab)
    if lang == 'ko':  # radical verbal/adjetival ganha -다 na exibição (나누 -> 나누다), como no dicionário
        for lk, c in lemma_pos.items():
            if c.most_common(1)[0][0] in 'VA':
                d = lemma_disp[lk].most_common(1)[0][0]
                lemma_disp[lk] = Counter({d + '다': 1})
    # maiúscula só quando o texto corrido confirma (Haus, Spaans), senão minúscula (Balık -> balık no turco)
    for lk, c in lemma_disp.items():
        d = c.most_common(1)[0][0]
        ev = inp.index.case.get(lk)
        if d[:1].isupper() and ev and ev['l'] > ev['U']:
            lemma_disp[lk] = Counter({d[:1].lower() + d[1:]: 1})
    order = sorted(lemma_freq, key=lambda x: -lemma_freq[x])
    lidx = {lk: i for i, lk in enumerate(order)}
    vocab = inp.index.vocab
    pos_l = []
    for lk in order:
        p0 = lemma_pos[lk].most_common(1)[0][0]
        disp = lemma_disp[lk].most_common(1)[0][0]
        if p0 in 'NVAD':
            if vocab and vocab.get(norm_form(disp, lang), 0.0) < 2.0:
                p0 = 'X'   # lema que quase não aparece escrito (resto de anotação, grafia arcaica)
            elif not inp.script_latin and re.search('[A-Za-z]', disp):
                p0 = 'E'   # letras latinas num idioma de outra escrita
            elif inp.en_vocab and lang != 'en' and (inp.en_vocab.get(lk, 0.0) - vocab.get(lk, 0.0) >= 1.0
                                                     or (lang == 'vi' and lk.isascii() and inp.en_vocab.get(lk, 0.0) >= vocab.get(lk, 0.0) - 0.5)):
                p0 = 'E'   # bem mais frequente em inglês: estrangeirismo cru (Fire, News)
        elif p0 == 'X' and inp.en_vocab and lang != 'en' and (inp.en_vocab.get(lk, 0.0) - vocab.get(lk, 0.0) >= 0.5
                                                             or (lang == 'vi' and lk.isascii() and inp.en_vocab.get(lk, 0.0) >= vocab.get(lk, 0.0) - 0.5)):
            p0 = 'E'       # sem lematizador (vi, th): nomes e palavras inglesas que o wordfreq minusculizou
        pos_l.append(p0)
    pos = ''.join(pos_l)
    fl = [lidx[lk] if lk != k else -1 for k, lk in zip(forms, form_lemma)]

    ex = pick_examples(inp.sents, lang, lidx, pos, inp.max_examples, inp.ex_source)
    return {
        'v': 1, 'lang': lang, 'built': built, 'top': len(forms),
        'sources': inp.sources,
        'forms': forms, 'z': zs,
        'lemmas': [lemma_disp[lk].most_common(1)[0][0] for lk in order], 'pos': pos, 'fl': fl,
        'ex': ex,
        'pseudo': make_pseudowords([lemma_disp[lk].most_common(1)[0][0] for lk, p0 in zip(order, pos) if p0 in 'NVA'][:10000],
                                   lang, vocab, inp.n_pseudo, inp.seed) if inp.script_latin or lang in ALPHABETIC_NONLATIN else [],
    }


_JA_DICT_END = set('うくぐすずつぬぶむるい')


def _ja_kana_display(forms, zs, form_lemma, lemma_disp, vocab):
    """UD japonês usa grafias de dicionário raras (為る, 居る, 有る). Se uma forma de dicionário mapeada
    (terminada em -u/-ru/-i) é bem mais frequente que o lema, ela vira a grafia exibida (する, いる, ある)."""
    best: dict[str, tuple[int, str]] = {}
    for k, z, lk in zip(forms, zs, form_lemma):
        if k != lk and k[-1] in _JA_DICT_END and (lk not in best or z > best[lk][0]):
            best[lk] = (z, k)
    for lk, (z, k) in best.items():
        if vocab.get(lk, 0.0) * 10 < z - 15:
            lemma_disp[lk] = Counter({k: 1})


def pick_examples(sents: list[Sent], lang: str, lidx: dict[str, int], pos: str, cap: int, src: int,
                  min_len: int = 4, max_len: int = 14) -> list[list]:
    """Uma frase por lema de conteúdo, escolhida no espírito do i+1: entre as frases que contêm o lema,
    a que tem as OUTRAS palavras mais frequentes (menor rank máximo), depois a mais curta.
    Lemas por ordem de frequência até `cap` frases."""
    best: dict[int, tuple[int, int, str]] = {}
    for s in sents:
        words = [(f, l, u) for f, l, u in s.toks if u not in ('PUNCT', 'SYM')]
        if not (min_len <= len(words) <= max_len) or not s.text or len(s.text) > 140:
            continue
        if any(u in ('PROPN', 'NUM', 'X') for _, _, u in words) or any(ch.isdigit() for ch in s.text):
            continue
        if (lang != 'th' and s.text[-1] not in '.!?。！？؟') or '"' in s.text or 'http' in s.text:  # tailandês não usa ponto final
            continue
        ranks = []
        for f, l, _ in words:
            r = lidx.get(norm_form(strip_marks(l, lang), lang), lidx.get(norm_form(f, lang)))
            if r is None:
                ranks = None
                break
            ranks.append(r)
        if ranks is None:
            continue
        for i, r in enumerate(ranks):
            if pos[r] not in 'NVAD':
                continue
            others = max([x for j, x in enumerate(ranks) if j != i] or [0])
            if others > max(r, 3000):
                continue  # a frase traria outra palavra mais rara que o alvo: não é i+1 para ele
            key = (others, len(s.text))
            if r not in best or key < best[r][:2]:
                best[r] = (others, len(s.text), s.text)
    out = [[r, t, src] for r, (_, _, t) in sorted(best.items())[:cap]]
    return out


ALPHABETIC_NONLATIN = {'ru', 'el', 'ar', 'he'}
COMPOUNDING = {'de', 'nl', 'sv', 'no', 'da', 'fi', 'hu'}


def make_pseudowords(train: list[str], lang: str, vocab: dict[str, float], n: int, seed: int = 1) -> list[str]:
    """Pseudopalavras para o X_Lex: cadeia de Markov de letras (ordem 3) treinada nos lemas de conteúdo, com a
    grafia preservada (substantivos alemães saem com maiúscula, como os reais). Rejeita tudo o que aparece no
    vocabulário COMPLETO do wordfreq (centenas de milhares de formas, não só as 20 mil do pacote) e, nas línguas
    que fazem compostos, o que se parte em duas palavras existentes (Hausarzt não é pseudopalavra)."""
    import random
    if len(train) < 300:
        return []
    r = random.Random(seed)
    O, B, E = 3, '\x02', '\x03'
    nxt: dict[str, list[str]] = defaultdict(list)
    for w in train:
        s = B * O + w + E
        for i in range(O, len(s)):
            nxt[s[i - O:i]].append(s[i])
    train_keys = {norm_form(w, lang) for w in train}

    def known(k: str, zmin: float = 0.0) -> bool:
        return k in vocab and vocab[k] >= zmin

    def compound(k: str) -> bool:
        if lang not in COMPOUNDING:
            return False
        for i in range(3, len(k) - 2):
            a, b = k[:i], k[i:]
            if known(a, 2.5) and (known(b, 2.5) or (b.startswith('s') and known(b[1:], 2.5))):
                return True
        return False

    out: list[str] = []
    seen: set[str] = set()
    for _ in range(n * 60):
        if len(out) >= n:
            break
        ctx, w = B * O, ''
        while len(w) < 16:
            opts = nxt.get(ctx)
            if not opts:
                break
            c = r.choice(opts)
            if c == E:
                break
            w += c
            ctx = ctx[1:] + c
        k = norm_form(w, lang)
        if not (4 <= len(w) <= 11) or k in seen or k in train_keys or known(k) or compound(k):
            continue
        seen.add(k)
        out.append(w)
    return out


def coverage(sents: list[Sent], forms: list[str], lang: str, n: int) -> float:
    """Fração dos tokens de palavra do corpus de referência cobertos pelas n formas mais frequentes."""
    top = set(forms[:n])
    tot = hit = 0
    for s in sents:
        for f, _, u in s.toks:
            if u in ('PUNCT', 'SYM', 'NUM'):
                continue
            k = norm_form(f, lang)
            if not k:
                continue
            tot += 1
            hit += k in top
    return hit / tot if tot else 0.0


def dumps(pack: dict) -> str:
    return json.dumps(pack, ensure_ascii=False, separators=(',', ':'))
