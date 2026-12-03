"""Camadas extras do pacote (W10, fatia 2): Kaikki/Wiktextract (gênero, plural, IPA) e Tatoeba (frases reais
com tradução PT/EN). Funções puras: o download fica em build_pack.py.

Formato acrescentado ao pacote (todos opcionais; o runtime ignora o que faltar):
  g:   str, 1 char por lema: m f n c (comum) p (só plural) ou '-' (sem dado / não é substantivo)
  pl:  list[str] paralelo a lemmas (pode ser mais curto): '' sem dado, '=' igual ao singular,
       '+X' = lema + X, qualquer outra coisa = plural por extenso
  ipa: list[str] paralelo a lemmas (só os mais frequentes; pode ser mais curto); '' sem dado
  tx:  [índice do lema, frase, tradução, 'pt'|'en', id Tatoeba da frase, autor][]
"""
from __future__ import annotations

import json
import re
import unicodedata
from typing import Iterable, Iterator

# ---------- Kaikki / Wiktextract ----------
_BAD_TAGS = {'error-unknown-tag', 'diminutive', 'genitive', 'dative', 'accusative', 'romanization', 'table-tags',
             'inflection-template', 'class', 'definite', 'archaic', 'obsolete', 'dialectal', 'rare',
             'masculine', 'feminine', 'neuter', 'singular'}


def kaikki_gender(e: dict) -> str | None:
    """Gênero de um substantivo: primeiro gênero no cabeçalho ('Hund m (strong, ...)')."""
    for h in e.get('head_templates') or []:
        # acento de tonicidade (ru, uk) sai antes de comparar; "год • (god) m inan": pula a romanização
        exp = unicodedata.normalize('NFC', unicodedata.normalize('NFD', h.get('expansion') or '').replace('\u0301', ''))
        word = e.get('word', '')
        if exp.startswith(word):
            rest = re.sub(r'^ • \([^)]*\)', '', exp[len(word):])
            m = re.match(r'^ (m|f|n|c)(?:\b|$)', rest)
            if m:
                return m.group(1)
            if re.match(r'^ pl(?:\b|$)', rest):
                return 'p'
    return None


def kaikki_plural(e: dict) -> str | None:
    for f in e.get('forms') or []:
        tags = set(f.get('tags') or [])
        form = f.get('form') or ''
        if 'plural' in tags and not (tags & _BAD_TAGS) and form and form != '-' and ' ' not in form.strip('-'):
            return form
    return None


def kaikki_ipa(e: dict) -> str | None:
    for s in e.get('sounds') or []:
        ipa = s.get('ipa')
        tags = set(s.get('tags') or [])
        if ipa and not (tags & {'Austria', 'Switzerland', 'Austrian', 'Swiss', 'colloquial', 'dialectal', 'obsolete'}):
            return ipa.strip('/[]')
    return None


def read_kaikki(lines: Iterable[str], wanted: set[str]) -> dict[str, dict]:
    """word -> {'N': {g, pl}, 'ipa': str} só para as palavras pedidas (grafia exata do dicionário)."""
    out: dict[str, dict] = {}
    for ln in lines:
        # filtro barato antes do json.loads: o "word" da entrada vem colado em "lang"/"lang_code"
        # (listas aninhadas, como sinônimos e descendentes, também têm "word")
        m = re.search(r'"word": "((?:[^"\\]|\\.)*)", "lang": "[^"]*", "lang_code"', ln)
        if not m:
            continue
        w = json.loads('"' + m.group(1) + '"')
        if w not in wanted:
            continue
        e = json.loads(ln)
        if e.get('word') != w:
            continue
        d = out.setdefault(w, {})
        if 'ipa' not in d:
            ipa = kaikki_ipa(e)
            if ipa:
                d['ipa'] = ipa
        if e.get('pos') == 'noun' and 'N' not in d:
            g, pl = kaikki_gender(e), kaikki_plural(e)
            if g or pl:
                d['N'] = {'g': g, 'pl': pl}
    return out


def enc_plural(lemma: str, pl: str | None) -> str:
    if not pl:
        return ''
    if pl == lemma:
        return '='
    if pl.startswith(lemma):
        return '+' + pl[len(lemma):]
    return pl


def dec_plural(lemma: str, code: str) -> str | None:
    if not code:
        return None
    if code == '=':
        return lemma
    if code[0] == '+':
        return lemma + code[1:]
    return code


def trim(xs: list[str]) -> list[str]:
    while xs and not xs[-1]:
        xs.pop()
    return xs


def kaikki_layers(lemmas: list[str], pos: str, kk: dict[str, dict], ipa_top: int) -> dict:
    g, pl, ipa = [], [], []
    for i, (l, p) in enumerate(zip(lemmas, pos)):
        d = kk.get(l) or {}
        n = d.get('N') if p == 'N' else None
        g.append((n or {}).get('g') or '-')
        pl.append(enc_plural(l, (n or {}).get('pl')))
        ipa.append(d.get('ipa', '') if i < ipa_top else '')
    out = {}
    if any(c != '-' for c in g):
        out['g'] = ''.join(g)
    if any(pl):
        out['pl'] = trim(pl)
    if any(ipa):
        out['ipa'] = trim(ipa)
    return out


# ---------- Tatoeba ----------
def iter_tatoeba(lines: Iterable[str]) -> Iterator[tuple[int, str, str]]:
    """sentences_detailed: id, lang, texto, usuário, criado, modificado. Devolve (id, texto, usuário)."""
    for ln in lines:
        p = ln.rstrip('\n').split('\t')
        if len(p) >= 4 and p[0].isdigit():
            yield int(p[0]), p[2], ('' if p[3] == '\\N' else p[3])


def iter_links(lines: Iterable[str]) -> Iterator[tuple[int, int]]:
    for ln in lines:
        p = ln.split('\t')
        if len(p) >= 2 and p[0].isdigit() and p[1].strip().isdigit():
            yield int(p[0]), int(p[1].strip())


_WORD = re.compile(r"[\w'’-]+", re.U)


def pick_tatoeba(sents: Iterable[tuple[int, str, str]], trans: dict[int, list[tuple[str, int]]], lang: str,
                 form_rank: dict[str, int], form_lemma: dict[str, int], pos: str, norm, cap: int,
                 min_len: int = 3, max_len: int = 10, max_other_rank: int | None = None) -> list[list]:
    """Uma frase real por lema de conteúdo, no espírito do i+1 (mesmo critério de pick_examples):
    entre as frases com tradução que contêm o lema, a de OUTRAS palavras mais frequentes, depois PT antes de EN,
    depois a mais curta. Frase sem autor (órfã) só entra se não houver outra."""
    best: dict[int, tuple] = {}
    for sid, text, user in sents:
        tr = trans.get(sid)
        if not tr or len(text) > 90 or any(ch.isdigit() for ch in text) or text[-1:] not in '.!?':
            continue
        words = [norm(w, lang) for w in _WORD.findall(text)]
        words = [w for w in words if w]
        if not (min_len <= len(words) <= max_len):
            continue
        ranks = [form_rank.get(w) for w in words]
        if any(r is None for r in ranks):
            continue  # palavra fora das formas do pacote: nome próprio, grafia rara
        tl, tt = min(tr, key=lambda x: (x[0] != 'pt', len(x[1])))
        for i, w in enumerate(words):
            li = form_lemma.get(w)
            if li is None or li >= len(pos) or pos[li] not in 'NVAD':
                continue
            other = max([r for j, r in enumerate(ranks) if j != i] or [0])
            if max_other_rank and other > max_other_rank:
                continue
            key = (-(-other // 2000), tl != 'pt', other, not user, len(words), sid)  # PT vence dentro da mesma faixa de 2 mil
            if li not in best or key < best[li][0]:
                best[li] = (key, [li, text, tt, tl, sid, user])
    order = sorted(best)[:cap]
    return [best[li][1] for li in order]
