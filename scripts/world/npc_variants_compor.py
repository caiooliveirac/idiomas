import bpy, sys, numpy as np, os
d = sys.argv[sys.argv.index('--') + 1]
def load(n):
    im = bpy.data.images.load(os.path.join(d, n)); w, h = im.size
    a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)
def save(a, n):
    h, w = a.shape[:2]; im = bpy.data.images.new(n, w, h, alpha=True); im.pixels.foreach_set(a.ravel())
    im.filepath_raw = os.path.join(d, n); im.file_format = 'JPEG'; im.save()
t = {p: load(f'{p}-tile-0.png') for p in ('baker', 'base_m', 'base_old', 'base_young')}
top = np.concatenate([t['baker'], t['base_m']], 1); bot = np.concatenate([t['base_old'], t['base_young']], 1)
save(np.concatenate([bot, top], 0), 'grade-bases.jpg')          # de baixo para cima
rows = [load(f'{p}-linha.png') for p in ('base_m', 'base_old', 'base_young')]
save(np.concatenate(rows[::-1], 0), 'grade-variantes-bases.jpg')
