"""Ajusta o estimador de nível por idioma (ridge sobre traços padronizados) e mede no teste.
Uso: python3 scripts/cefr/fit.py features.jsonl > src/lib/cefr/calib.ts (o relatório vai para stderr)."""
import json, sys, math
import numpy as np
rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
# de: + 'rare' (proporção fora das 2.000 formas mais frequentes do pacote W10), P3 2026-12-03
FEATS = {'base': ['lmsl', 'mwl', 'longR', 'mattr', 'lcommas'], 'de': ['lmsl', 'mwl', 'longR', 'mattr', 'lcommas', 'rare'], 'ja': ['lmsl', 'mwl', 'longR', 'lcommas', 'kanjiR', 'kanjiLvl', 'kanjiHard']}
def vec(f, names):
    d = dict(f); d['lmsl'] = math.log(max(1, f['msl'])); d['lcommas'] = math.log1p(f['commas'])
    return [d.get(n, 0.0) for n in names]
def spearman(a, b):
    ra = np.argsort(np.argsort(a)); rb = np.argsort(np.argsort(b)); return float(np.corrcoef(ra, rb)[0, 1])
def metr(y, p):
    y = np.array(y); p = np.array(p)
    return {'n': int(len(y)), 'exact': round(float(np.mean(y == p)), 3), 'adj': round(float(np.mean(abs(y - p) <= 1)), 3), 'mae': round(float(np.mean(abs(y - p))), 3)}
def auc(y, s):
    y = np.array(y); s = np.array(s); pos = s[y >= 4]; neg = s[y <= 2]
    if not len(pos) or not len(neg): return None
    return round(float(np.mean([(p > n) + 0.5 * (p == n) for p in pos for n in neg])), 3)
POOL = ['ar', 'de', 'en', 'fr', 'ru']   # escritas alfabéticas; vira o modelo "emprestado" dos outros idiomas
out, rep = {}, []
for lang in sorted(set(r['lang'] for r in rows)) + ['_pool']:
    names = FEATS.get(lang, FEATS['base'])
    R = [r for r in rows if (r['lang'] in POOL if lang == '_pool' else r['lang'] == lang)]
    tr = [r for r in R if r['split'] == 'train']; te = [r for r in R if r['split'] == 'test']
    X = np.array([vec(r['f'], names) for r in tr]); y = np.array([r['level'] for r in tr], float)
    mu = X.mean(0); sd = X.std(0) + 1e-9; Z = (X - mu) / sd
    lam = 1.0
    A = np.c_[np.ones(len(Z)), Z]; I = np.eye(A.shape[1]); I[0, 0] = 0
    w = np.linalg.solve(A.T @ A + lam * I, A.T @ y)
    lo, hi = int(y.min()), int(y.max())
    Xt = (np.array([vec(r['f'], names) for r in te]) - mu) / sd
    raw = np.c_[np.ones(len(Xt)), Xt] @ w
    pred = np.clip(np.rint(raw), lo, hi).astype(int); yt = [r['level'] for r in te]
    maj = int(np.bincount(y.astype(int)).argmax())
    # baseline: só comprimento de frase
    j = names.index('lmsl'); a1 = np.c_[np.ones(len(Z)), Z[:, j]]; w1 = np.linalg.lstsq(a1, y, rcond=None)[0]
    p1 = np.clip(np.rint(np.c_[np.ones(len(Xt)), Xt[:, j]] @ w1), lo, hi).astype(int)
    m = metr(yt, pred); m['rho'] = round(spearman(yt, raw), 3); m['auc'] = auc(yt, raw)
    b = metr(yt, [maj] * len(yt)); b1 = metr(yt, p1); b1['rho'] = round(spearman(yt, p1 + 0.0), 3)
    rep.append((lang, m, b, b1))
    out[lang] = {'feats': names, 'mu': [round(x, 5) for x in mu], 'sd': [round(x, 5) for x in sd], 'w': [round(x, 5) for x in w], 'lo': lo, 'hi': hi, 'test': m, 'baseline': {'majority': b, 'msl_only': b1}}
print('// Gerado por scripts/cefr/fit.py a partir de scripts/cefr/prepare.py (não editar à mão).')
print('// Por idioma: traços, média e desvio do treino, pesos ridge (intercepto primeiro) e métricas no teste.')
print('// _pool: modelo ajustado em ar, de, en, fr, ru, usado como calibração emprestada nos outros alfabéticos.')
print('export interface Calib { feats: string[]; mu: number[]; sd: number[]; w: number[]; lo: number; hi: number; test: { n: number; exact: number; adj: number; mae: number; rho: number; auc: number | null } }')
print('export const CALIB: Record<string, Calib> = ' + json.dumps({k: {kk: vv for kk, vv in v.items() if kk != 'baseline'} for k, v in out.items()}, ensure_ascii=False))
print('export const BASELINES = ' + json.dumps({k: v['baseline'] for k, v in out.items()}, ensure_ascii=False))
for lang, m, b, b1 in rep:
    print(f"{lang}: modelo {m} | maioria {b} | só frase {b1}", file=sys.stderr)
