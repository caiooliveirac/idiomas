#!/usr/bin/env python3
"""
Construtor determinístico dos ativos 2D/texturas pintadas do Protótipo B (HD-2D).

Gera texturas estilizadas em guache (sem foto) em formato WebP, converte os
fundos pintados de scripts/world/candidatas/b/src_art/ para WebP otimizado e
emite public/world/candidatas/b/manifest.json com bytes e SHA-256 de todos os
sprites e texturas.

Uso:
  PYTHONPATH=~/.config/blender/4.0/scripts/addons/modules python3 scripts/world/candidatas/b/build_assets.py
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import random
import sys
from pathlib import Path

USER_MODS = os.path.expanduser("~/.config/blender/4.0/scripts/addons/modules")
if os.path.isdir(USER_MODS) and USER_MODS not in sys.path:
    sys.path.insert(0, USER_MODS)

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parents[4]
SRC_ART = Path(__file__).resolve().parent / "src_art"
OUT_ROOT = REPO_ROOT / "public" / "world" / "candidatas" / "b"
TEX_DIR = OUT_ROOT / "textures"
SPRITE_DIR = OUT_ROOT / "sprites"


def save_webp(img: Image.Image, path: Path, quality: int = 88) -> dict:
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, format="WEBP", quality=quality, method=6)
    raw = path.read_bytes()
    return {
        "file": str(path.relative_to(OUT_ROOT)).replace("\\", "/"),
        "bytes": len(raw),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "width": img.width,
        "height": img.height,
    }


def add_brush_grain(img: Image.Image, strength: float = 7.0, seed: int = 1) -> Image.Image:
    """Adiciona pincelada suave orgânica estilo guache, sem ruído fotográfico."""
    rng = np.random.default_rng(seed)
    arr = np.array(img, dtype=np.float32)
    h, w = arr.shape[:2]
    # Ruído em baixa frequência (pinceladas largas) + textura fina de papel
    small = rng.normal(0.0, strength, (max(4, h // 8), max(4, w // 8), 1)).astype(np.float32)
    broad_img = Image.fromarray(np.clip(small[:, :, 0] + 128, 0, 255).astype(np.uint8), mode="L").resize((w, h), Image.Resampling.BILINEAR)
    broad = (np.array(broad_img, dtype=np.float32) - 128.0)[:, :, None]
    fine = rng.normal(0.0, strength * 0.35, (h, w, 1)).astype(np.float32)
    delta = broad + fine
    if arr.shape[2] == 4:
        arr[:, :, :3] = np.clip(arr[:, :, :3] + delta, 0, 255)
    else:
        arr = np.clip(arr + delta, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), mode=img.mode)


def make_cobble_plaza(size: int = 1024) -> Image.Image:
    """Paralelepípedo de Freiburg pintado à mão (arenito suave, juntas violeta #5B5277, tileável)."""
    rng = random.Random(43501)
    # Fundo de rejunte quente-violeta (nunca preto puro)
    img = Image.new("RGB", (size, size), (94, 82, 99))
    draw = ImageDraw.Draw(img)

    rows = 16
    row_h = size / rows
    palette = [
        (178, 152, 138),  # arenito rosado claro
        (162, 141, 134),  # pedra quente média
        (188, 165, 144),  # ocre-pedra iluminado
        (146, 132, 134),  # ardósia lavanda
        (171, 138, 126),  # toque arenito Freiburg
        (158, 146, 136),  # cinza-quente
    ]

    for r in range(rows):
        y0 = r * row_h
        cols = 11 if r % 2 == 0 else 12
        col_w = size / cols
        shift = (r % 2) * (col_w * 0.45)
        for c in range(-1, cols + 1):
            x0 = c * col_w + shift
            # Ligeira variação orgânica (mantém tileável usando coordenadas módulo nos extremos)
            key = (r, c % cols)
            rr = random.Random(hash(key) ^ 0x452B)
            base = palette[rr.randrange(len(palette))]
            tint = rr.uniform(0.92, 1.09)
            col = tuple(int(min(242, max(65, ch * tint))) for ch in base)
            hi = tuple(int(min(252, ch * 1.15 + 10)) for ch in col)
            sh = tuple(int(max(55, ch * 0.78)) for ch in col)

            pad_x = rr.uniform(3.2, 5.2)
            pad_y = rr.uniform(3.5, 5.2)
            rect = [x0 + pad_x, y0 + pad_y, x0 + col_w - pad_x, y0 + row_h - pad_y]
            rad = rr.uniform(7, 12)
            # Sombra inferior da pedra
            draw.rounded_rectangle([rect[0], rect[1] + 2.5, rect[2], rect[3] + 2.5], radius=rad, fill=sh)
            # Corpo da pedra
            draw.rounded_rectangle(rect, radius=rad, fill=col)
            # Chanfro superior iluminado pelo sol quente
            draw.rounded_rectangle([rect[0] + 2, rect[1] + 2, rect[2] - 3, rect[1] + (rect[3] - rect[1]) * 0.42], radius=rad * 0.65, fill=hi)
            # Contorno sutil pintado
            draw.rounded_rectangle(rect, radius=rad, outline=(86, 72, 86), width=2)

    img = add_brush_grain(img, strength=5.5, seed=101)
    return img


def make_sandstone(size: int = 512) -> Image.Image:
    """Alvenaria de arenito vermelho de Freiburg (#A8564A) chanfrada e pintada à mão."""
    img = Image.new("RGB", (size, size), (108, 60, 58))
    draw = ImageDraw.Draw(img)
    rows = 8
    rh = size / rows
    tones = [(174, 92, 78), (164, 84, 72), (186, 104, 86), (154, 78, 69), (180, 96, 80)]

    for r in range(rows):
        y0 = r * rh
        cols = 4
        cw = size / cols
        shift = (r % 2) * (cw * 0.5)
        for c in range(-1, cols + 1):
            rr = random.Random(r * 97 + (c % cols) * 31 + 17)
            x0 = c * cw + shift
            base = tones[rr.randrange(len(tones))]
            s = rr.uniform(0.93, 1.07)
            col = tuple(int(min(235, ch * s)) for ch in base)
            hi = tuple(int(min(248, ch * 1.16 + 10)) for ch in col)
            sh = tuple(int(max(50, ch * 0.76)) for ch in col)
            rect = [x0 + 3, y0 + 3, x0 + cw - 3, y0 + rh - 3]
            draw.rounded_rectangle(rect, radius=5, fill=col)
            draw.line([(rect[0] + 3, rect[1] + 3), (rect[2] - 3, rect[1] + 3)], fill=hi, width=3)
            draw.line([(rect[0] + 3, rect[3] - 2), (rect[2] - 3, rect[3] - 2)], fill=sh, width=3)
            draw.rounded_rectangle(rect, radius=5, outline=(96, 52, 52), width=2)

    return add_brush_grain(img, strength=7.0, seed=202)


def make_plaster(size: int = 512) -> Image.Image:
    """Reboco neutro quente pintado em guache (tintável por fachada: ocre, creme, sálvia, rosa)."""
    img = Image.new("RGB", (size, size), (244, 237, 224))
    draw = ImageDraw.Draw(img)
    rng = random.Random(303)
    # Pinceladas sutis sobrepostas
    for _ in range(280):
        x = rng.uniform(0, size)
        y = rng.uniform(0, size)
        rw = rng.uniform(24, 96)
        rh = rng.uniform(14, 48)
        v = rng.randint(228, 250)
        c = (v, int(v * 0.97), int(v * 0.92))
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                if -rw <= x + ox <= size + rw and -rh <= y + oy <= size + rh:
                    draw.ellipse([x + ox - rw / 2, y + oy - rh / 2, x + ox + rw / 2, y + oy + rh / 2], fill=c)
    img = img.filter(ImageFilter.GaussianBlur(radius=4))
    return add_brush_grain(img, strength=5.0, seed=304)


def make_roof_tiles(size: int = 512) -> Image.Image:
    """Telhas Biberschwanz (rabo de castor) de Freiburg em terracota (#B5523B ±10%)."""
    img = Image.new("RGB", (size, size), (112, 48, 44))
    draw = ImageDraw.Draw(img)
    rows = 12
    cols = 10
    rh = size / rows
    cw = size / cols
    tones = [(186, 84, 58), (174, 76, 54), (198, 96, 66), (166, 70, 52), (190, 88, 60)]

    for r in range(-1, rows + 1):
        y0 = r * rh
        shift = (r % 2) * (cw * 0.5)
        for c in range(-1, cols + 2):
            rr = random.Random((r % rows) * 131 + (c % cols) * 19 + 7)
            x0 = c * cw + shift
            base = tones[rr.randrange(len(tones))]
            mul = rr.uniform(0.90, 1.10)
            col = tuple(int(min(240, ch * mul)) for ch in base)
            hi = tuple(int(min(252, ch * 1.14 + 6)) for ch in col)
            sh = (82, 40, 46)
            # Sombra profunda sob a borda da telha superior
            draw.rounded_rectangle([x0 + 1.5, y0 + 4, x0 + cw - 1.5, y0 + rh * 1.24], radius=cw * 0.44, fill=sh)
            draw.rounded_rectangle([x0 + 1.5, y0 - 2, x0 + cw - 1.5, y0 + rh * 1.14], radius=cw * 0.44, fill=col)
            # Chanfro superior suave em faixa (sem ponto circular!)
            draw.rounded_rectangle([x0 + 4, y0 + 2, x0 + cw - 4, y0 + rh * 0.48], radius=cw * 0.25, fill=hi)
            draw.rounded_rectangle([x0 + 1.5, y0 - 2, x0 + cw - 1.5, y0 + rh * 1.14], radius=cw * 0.44, outline=(96, 44, 44), width=2)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.6))
    return add_brush_grain(img, strength=6.5, seed=405)


def make_vitrines_atlas() -> Image.Image:
    """Atlas 1024x512 com 4 vitrines luminosas pintadas à mão: Bäckerei, Bibliothek, Apotheke, Gasthaus."""
    w, h = 1024, 512
    img = Image.new("RGB", (w, h), (62, 42, 34))
    draw = ImageDraw.Draw(img)

    def draw_arched_glow(ox: int, oy: int, pw: int, ph: int, top_col, bot_col):
        for y in range(ph):
            t = y / max(1, ph - 1)
            c = tuple(int(top_col[i] * (1 - t) + bot_col[i] * t) for i in range(3))
            draw.line([(ox, oy + y), (ox + pw - 1, oy + y)], fill=c)

    # 1) Bäckerei Hug (0..512, 0..256): brilho âmbar dourado, prateleiras de pães e Brezeln!
    draw_arched_glow(0, 0, 512, 256, (255, 224, 138), (206, 134, 62))
    # Prateleiras de madeira
    for sy in (92, 162, 226):
        draw.rectangle([20, sy, 492, sy + 14], fill=(108, 66, 40), outline=(66, 38, 24), width=2)
    # Pães redondos e baguetes na prateleira superior e média
    for sx in range(48, 460, 62):
        draw.pieslice([sx, 48, sx + 52, 108], 180, 360, fill=(214, 138, 56), outline=(112, 62, 26), width=3)
        draw.line([(sx + 16, 62), (sx + 28, 74)], fill=(252, 218, 146), width=3)
        draw.line([(sx + 28, 62), (sx + 40, 74)], fill=(252, 218, 146), width=3)
    # Brezeln dourados na prateleira do meio
    for sx in range(56, 460, 74):
        draw.ellipse([sx, 118, sx + 48, 158], outline=(182, 100, 34), width=9)
        draw.line([(sx + 8, 148), (sx + 40, 126)], fill=(182, 100, 34), width=7)
        draw.line([(sx + 8, 126), (sx + 40, 148)], fill=(182, 100, 34), width=7)
        for dx, dy in [(14, 125), (34, 125), (24, 148)]:
            draw.ellipse([sx + dx - 2, dy - 2, sx + dx + 2, dy + 2], fill=(255, 246, 226))
    # Pãezinhos dourados recheados na base + reflexo quente de vidro
    for sx in range(44, 468, 44):
        draw.pieslice([sx, 184, sx + 38, 228], 180, 360, fill=(224, 152, 68), outline=(120, 68, 28), width=3)
        draw.line([(sx + 10, 198), (sx + 24, 198)], fill=(254, 222, 152), width=2)
    # Reflexo diagonal suave no vidro
    glass_overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glass_overlay, "RGBA")
    for ox, oy in [(0, 0), (512, 0), (0, 256), (512, 256)]:
        gd.polygon([(ox + 28, oy), (ox + 96, oy), (ox + 18, oy + 256), (ox, oy + 256)], fill=(255, 248, 224, 34))
        gd.polygon([(ox + 120, oy), (ox + 150, oy), (ox + 68, oy + 256), (ox + 38, oy + 256)], fill=(255, 248, 224, 22))
    # Grade de madeira da vitrine
    for gx in (170, 340):
        draw.rectangle([gx - 5, 0, gx + 5, 256], fill=(74, 46, 32))
    draw.rectangle([0, 110, 512, 120], fill=(74, 46, 32))

    # 2) Stadtbibliothek (512..1024, 0..256): estantes quentes cheias de livros coloridos!
    draw_arched_glow(512, 0, 512, 256, (238, 198, 122), (132, 86, 52))
    book_cols = [(154, 58, 50), (62, 98, 86), (186, 134, 58), (82, 74, 114), (126, 72, 54), (72, 108, 68)]
    rng = random.Random(501)
    for row_y in (18, 92, 168):
        draw.rectangle([528, row_y + 62, 1008, row_y + 74], fill=(92, 56, 36), outline=(54, 32, 22), width=2)
        bx = 536
        while bx < 992:
            bw = rng.randint(14, 24)
            bh = rng.randint(44, 60)
            bc = book_cols[rng.randrange(len(book_cols))]
            draw.rectangle([bx, row_y + 62 - bh, bx + bw - 2, row_y + 62], fill=bc, outline=(46, 28, 22), width=2)
            draw.line([(bx + 3, row_y + 62 - bh + 8), (bx + bw - 5, row_y + 62 - bh + 8)], fill=(238, 206, 132), width=2)
            bx += bw
    for gx in (682, 852):
        draw.rectangle([gx - 5, 0, gx + 5, 256], fill=(74, 46, 32))
    draw.rectangle([512, 124, 1024, 134], fill=(74, 46, 32))

    # 3) Apotheke (0..512, 256..512): frascos de botica âmbar/verde/creme e cruz verde suave
    draw_arched_glow(0, 256, 512, 256, (236, 232, 188), (146, 168, 132))
    for sy in (344, 422, 488):
        draw.rectangle([20, sy, 492, sy + 12], fill=(96, 68, 48), outline=(56, 38, 26), width=2)
    jar_cols = [(72, 138, 108), (198, 146, 64), (242, 232, 206), (118, 152, 124), (176, 98, 66)]
    for row_idx, sy in enumerate((344, 422, 488)):
        for i, jx in enumerate(range(44, 460, 48)):
            jc = jar_cols[(i + row_idx * 2) % len(jar_cols)]
            jh = 38 + ((i * 7 + row_idx) % 3) * 8
            draw.rounded_rectangle([jx, sy - jh, jx + 30, sy], radius=6, fill=jc, outline=(52, 44, 38), width=2)
            draw.rectangle([jx + 7, sy - jh - 8, jx + 23, sy - jh], fill=(122, 82, 52))
            draw.rectangle([jx + 5, sy - jh // 2 - 6, jx + 25, sy - jh // 2 + 6], fill=(248, 240, 218))
    for gx in (170, 340):
        draw.rectangle([gx - 5, 256, gx + 5, 512], fill=(64, 78, 62))
    draw.rectangle([0, 378, 512, 388], fill=(64, 78, 62))

    # 4) Gasthaus / Janelas residenciais aquecidas (512..1024, 256..512)
    draw_arched_glow(512, 256, 512, 256, (254, 214, 136), (156, 102, 66))
    # Cortinas e brilho acolhedor de lanterna interna
    draw.polygon([(512, 256), (620, 256), (576, 512), (512, 512)], fill=(176, 94, 76))
    draw.polygon([(1024, 256), (916, 256), (960, 512), (1024, 512)], fill=(176, 94, 76))
    draw.ellipse([718, 306, 818, 406], fill=(255, 242, 188))
    for gx in (682, 852):
        draw.rectangle([gx - 5, 256, gx + 5, 512], fill=(82, 54, 38))
    draw.rectangle([512, 378, 1024, 388], fill=(82, 54, 38))

    img = Image.alpha_composite(img.convert("RGBA"), glass_overlay).convert("RGB")
    return add_brush_grain(img, strength=4.5, seed=509)


def add_outer_ink(img: Image.Image, ink=(46, 34, 28), radius: int = 5) -> Image.Image:
    """Adiciona contorno a tinta sépia apenas na silhueta externa de um sprite RGBA pintado."""
    arr = np.array(img, dtype=np.float32)
    alpha = arr[:, :, 3]
    dil = Image.fromarray(alpha.astype(np.uint8), mode="L").filter(ImageFilter.MaxFilter(radius))
    dil = dil.filter(ImageFilter.GaussianBlur(radius=0.8))
    oa = np.clip(np.array(dil, dtype=np.float32) / 255.0, 0.0, 1.0)
    fa = np.clip(alpha / 255.0, 0.0, 1.0)
    out_a = fa + oa * (1.0 - fa)
    safe = np.where(out_a > 1e-4, out_a, 1.0)
    ink_arr = np.array(ink, dtype=np.float32)
    rgb = (arr[:, :, :3] * fa[:, :, None] + ink_arr[None, None, :] * (oa * (1.0 - fa))[:, :, None]) / safe[:, :, None]
    out = np.zeros_like(arr, dtype=np.uint8)
    out[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[:, :, 3] = np.clip(out_a * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def draw_leaf(draw: ImageDraw.ImageDraw, x: float, y: float, length: float, width: float, angle: float, col: tuple[int, int, int, int]) -> None:
    """Desenha uma pincelada de folha pontiaguda orientada."""
    ca, sa = math.cos(angle), math.sin(angle)
    pts = [
        (x + ca * length, y + sa * length),
        (x - sa * width, y + ca * width),
        (x - ca * length * 0.75, y - sa * length * 0.75),
        (x + sa * width, y - ca * width),
    ]
    draw.polygon(pts, fill=col)


def make_foliage_card(kind: str = "linden", size: int = 512) -> Image.Image:
    """Folhagem pintada em cachos com folhas pinceladas (sem bolinhas, contorno só na silhueta)."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")
    rng = random.Random(601 if kind == "linden" else 602)

    cx, cy = size * 0.5, size * 0.52
    if kind == "linden":
        # 1) Base macia de sombra sálvia-azulada em cachos
        lobes = [
            (0.0, 0.14, 0.24, (58, 86, 66)),
            (-0.22, 0.10, 0.20, (66, 94, 68)),
            (0.22, 0.11, 0.20, (62, 92, 66)),
            (-0.26, -0.04, 0.20, (86, 118, 68)),
            (0.26, -0.05, 0.19, (94, 124, 70)),
            (0.0, -0.02, 0.25, (104, 136, 72)),
            (-0.15, -0.17, 0.19, (138, 166, 78)),
            (0.15, -0.18, 0.18, (148, 174, 82)),
            (0.0, -0.25, 0.17, (172, 192, 90)),
        ]
        for dx, dy, rad, col in lobes:
            x, y, r = cx + dx * size, cy + dy * size, rad * size
            draw.ellipse([x - r, y - r, x + r, y + r], fill=(*col, 255))
        # 2) Centenas de folhas pinceladas sobre os lobos (bordas orgânicas de árvore pintada!)
        for dx, dy, rad, col in lobes:
            x, y, r = cx + dx * size, cy + dy * size, rad * size
            for _ in range(72):
                ang = rng.uniform(0, math.tau)
                dist = rng.uniform(0.12, 1.12) * r
                lx = x + math.cos(ang) * dist
                ly = y + math.sin(ang) * dist
                l_shift = rng.uniform(0.86, 1.15)
                lc = tuple(int(min(242, max(40, ch * l_shift))) for ch in col)
                draw_leaf(draw, lx, ly, rng.uniform(14, 28), rng.uniform(7, 14), ang + rng.uniform(-0.5, 0.5), (*lc, 255))
        # 3) Folhas banhadas de sol dourado no topo da copa
        for _ in range(95):
            ang = rng.uniform(-math.pi * 0.92, -math.pi * 0.08)
            dist = rng.uniform(0.04, 0.34) * size
            lx = cx + math.cos(ang) * dist * 1.15
            ly = cy - 0.10 * size + math.sin(ang) * dist * 0.85
            fc = rng.choice([(198, 208, 102), (218, 218, 114), (176, 194, 88)])
            draw_leaf(draw, lx, ly, rng.uniform(11, 22), rng.uniform(6, 11), ang + rng.uniform(-0.6, 0.6), (*fc, 245))
    else:
        tiers = [
            (0.76, 0.40, (48, 78, 64)),
            (0.58, 0.33, (58, 92, 70)),
            (0.41, 0.25, (72, 110, 76)),
            (0.25, 0.17, (94, 134, 84)),
        ]
        for ty, hw, col in tiers:
            y = size * ty
            w = size * hw
            pts = [(cx, y - w * 0.92), (cx - w, y + w * 0.28), (cx + w, y + w * 0.28)]
            draw.polygon(pts, fill=(*col, 255))
            for _ in range(95):
                t = rng.uniform(0.05, 1.0)
                lx = cx + rng.uniform(-w * t * 1.08, w * t * 1.08)
                ly = (y - w * 0.88) + t * (w * 1.18)
                l_shift = rng.uniform(0.84, 1.18)
                lc = tuple(int(min(220, max(32, ch * l_shift))) for ch in col)
                draw_leaf(draw, lx, ly, rng.uniform(12, 24), rng.uniform(5, 10), math.pi * 0.5 + rng.uniform(-0.7, 0.7), (*lc, 255))

    return add_outer_ink(add_brush_grain(img, strength=4.5, seed=609), ink=(48, 38, 34), radius=7)


def make_geraniums_card(w: int = 512, h: int = 256) -> Image.Image:
    """Floreira exuberante de gerânios vermelhos de Freiburg (#E04B3A) em pincelada guache."""
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")
    rng = random.Random(707)

    # Massa de folhas verdes orgânicas (sem contorno duro interno)
    for _ in range(180):
        x = rng.uniform(32, w - 32)
        y = rng.uniform(74, h - 28)
        col = rng.choice([(62, 104, 58), (76, 120, 64), (52, 88, 56), (92, 136, 70)])
        draw_leaf(draw, x, y, rng.uniform(22, 42), rng.uniform(12, 22), rng.uniform(0, math.tau), (*col, 255))

    # Cachos de pétalas de gerânio vermelho-coral
    for _ in range(38):
        bx = rng.uniform(48, w - 48)
        by = rng.uniform(40, h - 68)
        for _ in range(8):
            ang = rng.uniform(0, math.tau)
            dist = rng.uniform(4, 18)
            px = bx + math.cos(ang) * dist
            py = by + math.sin(ang) * dist
            fc = rng.choice([(224, 75, 58), (240, 98, 74), (196, 52, 46), (248, 130, 96)])
            draw_leaf(draw, px, py, rng.uniform(10, 16), rng.uniform(7, 11), ang, (*fc, 255))
        draw.ellipse([bx - 4, by - 4, bx + 4, by + 4], fill=(252, 220, 128, 255))

    return add_outer_ink(add_brush_grain(img, strength=4.0, seed=709), ink=(52, 34, 30), radius=5)


def main() -> None:
    TEX_DIR.mkdir(parents=True, exist_ok=True)
    textures_meta: dict[str, dict] = {}

    # 1) Texturas pintadas procedurais (100% determinísticas e reexecutáveis)
    generators = [
        ("cobble-plaza", make_cobble_plaza, 88, "procedural-guache", "CC0 1.0 (Projeto Idiomas · Protótipo B)"),
        ("sandstone", make_sandstone, 88, "procedural-guache", "CC0 1.0 (Projeto Idiomas · Protótipo B)"),
        ("plaster", make_plaster, 88, "procedural-guache", "CC0 1.0 (Projeto Idiomas · Protótipo B)"),
        ("roof-tiles", make_roof_tiles, 88, "procedural-guache", "CC0 1.0 (Projeto Idiomas · Protótipo B)"),
        ("vitrines", make_vitrines_atlas, 90, "procedural-guache", "CC0 1.0 (Projeto Idiomas · Protótipo B)"),
        ("foliage-linden", lambda: make_foliage_card("linden"), 90, "procedural-guache", "CC0 1.0 (Projeto Idiomas · Protótipo B)"),
        ("foliage-pine", lambda: make_foliage_card("pine"), 90, "procedural-guache", "CC0 1.0 (Projeto Idiomas · Protótipo B)"),
        ("geraniums", make_geraniums_card, 90, "procedural-guache", "CC0 1.0 (Projeto Idiomas · Protótipo B)"),
    ]
    for tid, fn, q, origin, lic in generators:
        img = fn()
        info = save_webp(img, TEX_DIR / f"{tid}.webp", quality=q)
        info.update({"id": tid, "origin": origin, "license": lic})
        textures_meta[tid] = info
        print(f"[tex] {tid:16s} -> {info['file']} ({info['bytes'] // 1024} KB)")

    # 2) Panorama do Freiburger Münster + Interior da Bäckerei Hug (gerados em src_art/)
    painted_sources = [
        ("panorama-freiburg", SRC_ART / "panorama-freiburg.jpg", (1280, 720), 86, "pintura-conceito-ia", "Gerado para Projeto Idiomas · Protótipo B (0 créditos Meshy)"),
        ("interior-baeckerei", SRC_ART / "interior-baeckerei.jpg", (1024, 576), 86, "pintura-conceito-ia", "Gerado para Projeto Idiomas · Protótipo B (0 créditos Meshy)"),
    ]
    for tid, src_path, target_size, q, origin, lic in painted_sources:
        if not src_path.exists():
            raise FileNotFoundError(f"Arte pintada ausente: {src_path}")
        img = Image.open(src_path).convert("RGB").resize(target_size, Image.Resampling.LANCZOS)
        info = save_webp(img, TEX_DIR / f"{tid}.webp", quality=q)
        info.update({"id": tid, "origin": origin, "license": lic})
        textures_meta[tid] = info
        print(f"[art] {tid:16s} -> {info['file']} ({info['bytes'] // 1024} KB)")

    # 3) Consolida com o índice de sprites renderizados no Blender
    sprites_index = SPRITE_DIR / "sprites-index.json"
    sprites_list = []
    if sprites_index.exists():
        raw_idx = json.loads(sprites_index.read_text(encoding="utf-8"))
        for entry in raw_idx.get("sprites", []):
            sprites_list.append({
                **entry,
                "file": f"sprites/{entry['file']}",
                "origin": "blender-cycles-render",
                "license": "CC0 1.0 (Projeto Idiomas · scripts/world/candidatas/b/render_sprites.py)",
            })

    total_bytes = sum(t["bytes"] for t in textures_meta.values()) + sum(s["bytes"] for s in sprites_list)
    manifest = {
        "version": 1,
        "candidate": "b",
        "style": "HD-2D Híbrido (cenário 3D pintado + sprites 2D pré-renderizados 8 direções)",
        "totalBytes": total_bytes,
        "sprites": sprites_list,
        "textures": list(textures_meta.values()),
    }
    manifest_path = OUT_ROOT / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[ok] Manifesto salvo em {manifest_path} ({total_bytes / 1024:.1f} KB total)")


if __name__ == "__main__":
    main()
