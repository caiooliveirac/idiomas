"""Camada léxica por lema (W18, I-21): sentidos, colocações e registro. Funções puras; o download fica em build_lex.py.

Arquivo `src/data/lang/lex/<c>.json`, publicado como `lang/<c>.lex.json` ao lado do pacote (D-72). Fica fora do
pacote porque os pacotes já estão perto do teto de 1 MiB e porque é indexado pelo lema (não pela posição), então
sobrevive a uma regeração do pacote no Mac sem colidir com ela.

  sn: {lema: [[pos, [palavras], 'pt'|'en'], ...]}  até 3 sentidos, do Open Multilingual Wordnet; glosa em PT
      (OpenWN-PT + Wiktionary PT) e, se o sentido não tem PT, em EN (Princeton WordNet)
  co: {lema: ["auf Bank sitzen", ...]}               até 4 colocações (lemas na ordem em que aparecem), do UD
  rg: {lema: 'c'|'g'|'v'|'f'|'a'}                     registro (Kaikki): coloquial, gíria, vulgar, formal, datado
"""
from __future__ import annotations

import math
import re
from typing import Iterable

POS_WN = {'n': 'N', 'v': 'V', 'a': 'A', 's': 'A', 'r': 'D'}


# ---------- Open Multilingual Wordnet ----------
def read_omw(lines: Iterable[str]) -> list[tuple[str, str]]:
    """Linhas `synset\\t[lang:]lemma\\tpalavra` → [(synset, palavra)]. Ignora definições e exemplos."""
    out = []
    for ln in lines:
        if ln.startswith('#'):
            continue
        p = ln.rstrip('\n').split('\t')
        if len(p) >= 3 and p[1].split(':')[-1] == 'lemma' and re.match(r'^\d{8}-[nvasr]$', p[0]):
            out.append((p[0], p[2].replace('_', ' ').strip()))
    return out


def index_omw(pairs: Iterable[tuple[str, str]]) -> tuple[dict[str, list[str]], dict[str, list[str]]]:
    """(palavra → synsets, synset → palavras), na ordem do arquivo e sem repetição."""
    w2s: dict[str, list[str]] = {}
    s2w: dict[str, list[str]] = {}
    for s, w in pairs:
        a = w2s.setdefault(w, [])
        if s not in a:
            a.append(s)
        b = s2w.setdefault(s, [])
        if w not in b:
            b.append(w)
    return w2s, s2w


def zipf(z: dict[str, float], x: str) -> float:
    """Zipf da glosa; expressão de várias palavras vale a da parte mais rara menos 1 (é menos comum que as partes)."""
    parts = x.lower().split()
    if len(parts) == 1:
        return z.get(parts[0], 0.0)
    return min(z.get(p, 0.0) for p in parts) - 1.0


def tidy(words: list[str]) -> list[str]:
    """Glosas limpas: minúsculas sem repetição ("Banco"/"banco"), sem plural de outra glosa ("hospitais" com
    "hospital", "palácios" com "palácio") e sem expressões de 3 ou mais palavras (definição, não glosa)."""
    out: list[str] = []
    for w in words:
        x = w.strip()
        if not x or len(x.split()) >= 3:
            continue
        if x[0].isupper() and x.lower() != x and not x.isupper():
            x = x.lower()
        if x not in out:
            out.append(x)
    def plural_of(x: str, y: str) -> bool:
        return x != y and x.endswith('s') and 1 <= len(x) - len(y) <= 2 and x[:len(y) - 1] == y[:-1]
    return [x for x in out if not any(plural_of(x, y) for y in out)]


def senses(lemma: str, pos: str, w2s: dict[str, list[str]], pt: dict[str, list[str]], en: dict[str, list[str]],
           ptz: dict[str, float], enz: dict[str, float], k: int = 3, w: int = 3, floor: float = 2.5) -> list:
    """Até k sentidos do lema, cada um [pos, palavras, 'pt'|'en']. Ordem: o sentido cuja glosa PT (ou EN) é mais
    frequente vem primeiro (o WordNet não traz frequência de sentido para os outros idiomas). Glosas raras
    (Zipf < floor) caem: são o sinal de sentido técnico ou de ligação errada do Wiktionary."""
    syn = w2s.get(lemma) or w2s.get(lemma.lower()) or []
    if pos in 'NVAD':
        syn = [s for s in syn if POS_WN[s[-1]] == pos]
    elif pos not in 'PX' or (pos == 'P' and lemma[:1].isupper()):  # funcional ou nome próprio: fora
        return []
    cands = []
    for s in syn:
        lang, words, z = 'pt', pt.get(s, []), ptz
        if not words:
            lang, words, z = 'en', en.get(s, []), enz
        words = [x for x in words if x.lower() != lemma.lower()]
        words = tidy(words)
        scored = sorted(((zipf(z, x), x) for x in words), key=lambda t: -t[0])
        scored = [t for t in scored if t[0] >= floor]
        if not scored:
            continue
        cands.append((scored[0][0] + (0.3 if lang == 'pt' else 0.0), POS_WN[s[-1]], [x for _, x in scored[:w]], lang))
    cands.sort(key=lambda c: -c[0])
    best_pt = max((c[0] for c in cands if c[3] == 'pt'), default=None)
    out, seen = [], set()
    for sc, p, ws, lang in cands:
        # sentido só com glosa inglesa entra se não há glosa PT ou se é o sentido dominante (fair → just)
        if lang == 'en' and best_pt is not None and sc < best_pt:
            continue
        ws = [x for x in ws if x.lower() not in seen]  # "interpretação" não se repete em três sentidos
        if not ws:
            continue
        seen.update(x.lower() for x in ws)
        out.append([p, ws, lang])
        if len(out) == k:
            break
    return out


# ---------- colocações (Universal Dependencies) ----------
CONTENT = {'NOUN', 'VERB', 'ADJ'}


def conllu_trees(lines: Iterable[str]):
    """Frases como listas de (id, lema, upos, head, deprel). Tokens multipalavra e nós vazios saem."""
    cur = []
    for ln in lines:
        ln = ln.rstrip('\n')
        if not ln:
            if cur:
                yield cur
            cur = []
        elif not ln.startswith('#'):
            c = ln.split('\t')
            if len(c) >= 8 and c[0].isdigit() and c[6].isdigit():
                lem = c[2] if c[2] not in ('_', '') else c[1]  # treebanks sem lema (Thai TUD): a forma faz o papel
                cur.append((int(c[0]), lem, c[3], int(c[6]), c[7].split(':')[0]))
    if cur:
        yield cur


def colloc_pairs(tree) -> list[tuple[tuple[str, ...], tuple[str, ...]]]:
    """(chave, lemas de conteúdo) por frase: ADJ+NOUN (amod), NOUN+VERB (obj) e VERB+ADP+NOUN (obl com case).
    A chave guarda os lemas na ordem linear da frase, para a colocação sair como se fala."""
    by = {t[0]: t for t in tree}
    out = []
    for i, lem, up, h, rel in tree:
        hd = by.get(h)
        if not hd or lem in ('_', '') or hd[1] in ('_', ''):
            continue
        if rel == 'amod' and up == 'ADJ' and hd[2] == 'NOUN':
            items = [(i, lem), (h, hd[1])]
        elif rel == 'obj' and up == 'NOUN' and hd[2] == 'VERB':
            items = [(i, lem), (h, hd[1])]
        elif rel == 'obl' and up == 'NOUN' and hd[2] == 'VERB':
            case = [t for t in tree if t[3] == i and t[4] == 'case' and t[2] == 'ADP']
            if not case:
                continue
            pp = case[0][1] + ' ' + lem  # o sintagma preposicional fica junto: "auf Bank", nunca "auf sitzen Bank"
            key = (hd[1], pp) if h < i else (pp, hd[1])
            out.append((key, (lem, hd[1])))
            continue
        else:
            continue
        items.sort()
        out.append((tuple(x for _, x in items), (lem, hd[1])))
    return out


def collocations(trees, keep, k: int = 4, min_count: int = 2, norm=None) -> dict[str, list[str]]:
    """lema → até k colocações vistas ≥ min_count vezes, ordenadas por contagem e logDice (Rychlý 2008).
    keep: lemas do pacote (set) ou {lema normalizado: lema do pacote} com `norm` (árabe e hebraico vocalizados no
    UD e sem vogais no pacote)."""
    nf = norm or (lambda x: x)
    km = keep if isinstance(keep, dict) else {x: x for x in keep}
    pair_n: dict[tuple[str, ...], int] = {}
    members: dict[tuple[str, ...], tuple[str, str]] = {}
    lemma_n: dict[str, int] = {}
    for tree in trees:
        for _, lem, up, _, _ in tree:
            if up in CONTENT:
                lemma_n[lem] = lemma_n.get(lem, 0) + 1
        for key, mem in colloc_pairs(tree):
            pair_n[key] = pair_n.get(key, 0) + 1
            members[key] = mem
    by: dict[str, list[tuple[int, float, str]]] = {}
    for key, n in pair_n.items():
        if n < min_count:
            continue
        a, b = members[key]
        dice = 14 + math.log2(2 * n / max(1, lemma_n.get(a, 0) + lemma_n.get(b, 0)))
        txt = ' '.join(key)
        for lem in (a, b):
            if nf(lem) in km:
                by.setdefault(km[nf(lem)], []).append((n, dice, txt))
    return {lem: [t for _, _, t in sorted(v, key=lambda x: (-x[0], -x[1]))[:k]] for lem, v in by.items()}


# ---------- registro (Kaikki / Wiktextract) ----------
REG_TAGS = [('v', {'vulgar', 'offensive', 'derogatory'}), ('g', {'slang'}), ('c', {'colloquial', 'informal'}),
            ('f', {'formal'}), ('a', {'dated', 'archaic', 'obsolete'})]
REG_PT = {'c': 'coloquial', 'g': 'gíria', 'v': 'vulgar', 'f': 'formal', 'a': 'datado'}


def kaikki_register(entries: Iterable[dict]) -> str:
    """Registro da palavra quando todos os sentidos próprios (não "form-of") têm a mesma marca; senão ''."""
    seen: list[str] = []
    for e in entries:
        for s in e.get('senses') or []:
            tags = set(s.get('tags') or [])
            if 'form-of' in tags or s.get('form_of') or not (s.get('glosses') or s.get('raw_glosses')):
                continue
            seen.append(next((c for c, ts in REG_TAGS if tags & ts), ''))
    if not seen or any(c != seen[0] for c in seen):
        return ''
    return seen[0]


def kaikki_registers(lines: Iterable[str], wanted: set[str]) -> dict[str, str]:
    import json
    by: dict[str, list[dict]] = {}
    for ln in lines:
        m = re.search(r'"word": "((?:[^"\\]|\\.)*)", "lang": "[^"]*", "lang_code"', ln)
        if not m:
            continue
        w = json.loads('"' + m.group(1) + '"')
        if w in wanted:
            e = json.loads(ln)
            if e.get('word') == w:
                by.setdefault(w, []).append(e)
    out = {}
    for w, es in by.items():
        r = kaikki_register(es)
        if r:
            out[w] = r
    return out


# ---------- CEFR-J (inglês) ----------
CEFR = {'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1': 5, 'C2': 6}


def cefrj_levels(rows: Iterable[dict]) -> dict[str, int]:
    """headword → menor nível (a palavra pode aparecer com mais de uma classe). Aceita "a/an" e variantes."""
    out: dict[str, int] = {}
    for r in rows:
        lv = CEFR.get((r.get('CEFR') or '').strip().upper())
        if not lv:
            continue
        for w in re.split(r'[/,]', r.get('headword') or ''):
            w = w.strip().lower()
            if w and (w not in out or lv < out[w]):
                out[w] = lv
    return out
