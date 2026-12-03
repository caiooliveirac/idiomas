# Uso (fora do app, no Mac: o Google Drive oficial estourou a cota; espelho no Hugging Face):
#   curl -LO https://huggingface.co/datasets/mgor/EDNet/resolve/main/kt1/train-00000-of-00011.parquet
#   (questions.csv vem de https://bit.ly/ednet-content)
#   python ednet-prep.py train-00000-of-00011.parquet questions.csv ednet-sub.csv 450000 && python eval-kt.py ednet-sub.csv
# EdNet (Riiid): CC BY-NC 4.0. Os dados não entram no repo.
# EdNet KT1 (um shard do espelho mgor/EDNet) -> CSV no formato do ASSISTments que docs/specs/W09/eval-kt.py lê.
import sys, pandas as pd, numpy as np
shard, questions, out, target = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
d = pd.read_parquet(shard, columns=['timestamp', 'question_id', 'subject_id', 'is_correct'])
q = pd.read_csv(questions, usecols=['question_id', 'tags'])
q['skill'] = q.tags.astype(str).str.split(';').str[0]
d = d.merge(q[['question_id', 'skill']], on='question_id', how='inner')
users = np.array(sorted(d.subject_id.unique().tolist())); rng = np.random.default_rng(0); rng.shuffle(users)
cnt = d.groupby('subject_id').size()
keep, n = [], 0
for u in users:
    keep.append(u); n += cnt[u]
    if n >= target: break
d = d[d.subject_id.isin(set(keep))].sort_values(['timestamp'])
o = pd.DataFrame({'order_id': np.arange(len(d)), 'user_id': d.subject_id.values, 'skill_name': d.skill.values,
                  'correct': d.is_correct.astype(int).values, 'original': 1, 'hint_count': 0})
o.to_csv(out, index=False)
print('usuarios', len(keep), 'respostas', len(o), 'habilidades', o.skill_name.nunique(), 'acerto', round(o.correct.mean(), 3))
