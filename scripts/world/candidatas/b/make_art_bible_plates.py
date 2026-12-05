#!/usr/bin/env python3
"""
Gera pranchas visuais para a Art Bible do Protótipo B (docs/arte/candidatas/b/img/):
  1) sprites-elenco-8dir.jpg — prancha do elenco completo (10 personagens × frente, 3/4, caminhada, costas)
  2) paleta-e-texturas.jpg   — paleta Freiburg HD-2D + amostra de todas as texturas pintadas
  3) certo-vs-errado.jpg     — comparativo visual real (antes rejeitado vs Protótipo B ao vivo)
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

USER_MODS = os.path.expanduser("~/.config/blender/4.0/scripts/addons/modules")
if os.path.isdir(USER_MODS) and USER_MODS not in sys.path:
    sys.path.insert(0, USER_MODS)

from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[4]
PUB_B = REPO_ROOT / "public" / "world" / "candidatas" / "b"
IMG_OUT = REPO_ROOT / "docs" / "arte" / "candidatas" / "b" / "img"
EV_B = REPO_ROOT / "docs" / "evidencias" / "issue-435" / "b"


def font(size: int):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def build_sprite_lineup_plate() -> None:
    cast = [
        ("avatar", "Viajante (Avatar)"),
        ("frau_hug", "Frau Hug · Bäckerei"),
        ("frau_yilmaz", "Frau Yilmaz · Markt"),
        ("dr_weber", "Dr. Weber · Klinik"),
        ("lena", "Lena · Gründerz."),
        ("frau_keller", "Frau Keller"),
        ("frau_lindner", "Frau Lindner · Bibl."),
        ("jonas", "Jonas · Radio"),
        ("townsfolk_m", "Morador (base M)"),
        ("townsfolk_f", "Moradora (base F)"),
    ]
    # Mostra 5 colunas × 2 linhas de cartões; cada cartão traz 4 poses: Frente (r0,c0), 3/4 Passo (r1,c4), Perfil Passo (r2,c6), Costas (r4,c0)
    card_w, card_h = 264, 178
    pad = 16
    header_h = 72
    W = 5 * card_w + 6 * pad
    H = header_h + 2 * card_h + 3 * pad
    bg = Image.new("RGB", (W, H), (244, 234, 214))
    draw = ImageDraw.Draw(bg)

    # Cabeçalho
    draw.rectangle([0, 0, W, header_h - 6], fill=(54, 38, 32))
    draw.text((24, 16), "PROTÓTIPO B · ELENCO DE FREIBURG EM SPRITES 8 DIREÇÕES (128×128 px · CONTORNO SÉPIA)", fill=(255, 240, 208), font=font(20))
    draw.text((24, 44), "Cada folha 1024×1024 WebP contém 8 ângulos × 8 quadros (4 parado com piscada + 4 caminhada) · Câmera ortográfica 24° · Sol #FFD9A0 · Sombra #5B5277", fill=(224, 204, 176), font=font(13))

    poses = [(0, 0), (1, 4), (2, 6), (4, 0)]  # (row, col)
    for idx, (sid, label) in enumerate(cast):
        p = PUB_B / "sprites" / f"{sid}.webp"
        if not p.exists():
            continue
        sheet = Image.open(p).convert("RGBA")
        col_i = idx % 5
        row_i = idx // 5
        x0 = pad + col_i * (card_w + pad)
        y0 = header_h + pad + row_i * (card_h + pad)

        draw.rounded_rectangle([x0, y0, x0 + card_w, y0 + card_h], radius=12, fill=(252, 246, 234), outline=(146, 114, 92), width=2)
        draw.rounded_rectangle([x0 + 6, y0 + 6, x0 + card_w - 6, y0 + 34], radius=7, fill=(74, 52, 44))
        draw.text((x0 + 14, y0 + 12), label, fill=(255, 243, 214), font=font(14))

        for pi, (rr, cc) in enumerate(poses):
            cell = sheet.crop((cc * 128, rr * 128, (cc + 1) * 128, (rr + 1) * 128)).resize((62, 62), Image.Resampling.LANCZOS)
            px = x0 + 8 + pi * 62
            py = y0 + 46
            # Sombra elíptica de contato na prancha
            draw.ellipse([px + 12, py + 50, px + 50, py + 62], fill=(214, 198, 186))
            bg.paste(cell, (px, py), cell)

        draw.text((x0 + 14, y0 + 122), "Frente   3/4    Perfil   Costas", fill=(104, 82, 70), font=font(12))
        draw.text((x0 + 14, y0 + 146), f"{sid}.webp · {p.stat().st_size // 1024} KB", fill=(138, 108, 86), font=font(12))

    IMG_OUT.mkdir(parents=True, exist_ok=True)
    bg.save(IMG_OUT / "sprites-elenco-8dir.jpg", quality=90)
    print("[plate] sprites-elenco-8dir.jpg")


def build_palette_and_textures_plate() -> None:
    W, H = 1280, 620
    bg = Image.new("RGB", (W, H), (245, 236, 218))
    draw = ImageDraw.Draw(bg)
    draw.rectangle([0, 0, W, 62], fill=(54, 38, 32))
    draw.text((22, 18), "PROTÓTIPO B · PALETA DE FREIBURG E TEXTURAS PINTADAS EM GUACHE (0 FOTO)", fill=(255, 240, 208), font=font(20))

    swatches = [
        ("#A8564A", "Arenito Freiburg"),
        ("#E2B36B", "Reboco Ocre"),
        ("#F1E3C6", "Reboco Creme"),
        ("#B9C99E", "Sálvia Apotheke"),
        ("#4E6B4F", "Verde Veneziana"),
        ("#B5523B", "Telha Terracota"),
        ("#5A3B2B", "Madeira Enxaimel"),
        ("#4FA3A5", "Água Bächle"),
        ("#E04B3A", "Gerânio Acento"),
        ("#5B5277", "Sombra Violeta"),
        ("#2C1D18", "Tinta Contorno"),
    ]
    sw_w = (W - 44) // len(swatches)
    for i, (hx, name) in enumerate(swatches):
        x = 22 + i * sw_w
        y = 78
        rgb = tuple(int(hx[j : j + 2], 16) for j in (1, 3, 5))
        draw.rounded_rectangle([x, y, x + sw_w - 8, y + 72], radius=8, fill=rgb, outline=(72, 54, 46), width=2)
        draw.text((x + 2, y + 78), hx, fill=(52, 38, 34), font=font(12))
        draw.text((x + 2, y + 94), name[:14], fill=(96, 76, 66), font=font(11))

    tex_items = [
        ("cobble-plaza.webp", "Paralelepípedo"),
        ("sandstone.webp", "Arenito Vermelho"),
        ("roof-tiles.webp", "Telha Biberschwanz"),
        ("vitrines.webp", "Atlas de Vitrines"),
        ("foliage-linden.webp", "Copa de Tília"),
        ("geraniums.webp", "Gerânios"),
    ]
    tw = 192
    for i, (fname, title) in enumerate(tex_items):
        p = PUB_B / "textures" / fname
        if not p.exists():
            continue
        x = 22 + i * (tw + 16)
        y = 220
        im = Image.open(p).convert("RGBA")
        # Fundo creme quadriculado leve para mostrar transparência das folhagens
        tile = Image.new("RGB", (tw, tw), (222, 214, 198))
        im_fit = im.resize((tw, tw), Image.Resampling.LANCZOS)
        tile.paste(im_fit, (0, 0), im_fit)
        bg.paste(tile, (x, y))
        draw.rectangle([x, y, x + tw, y + tw], outline=(76, 54, 46), width=2)
        draw.text((x, y + tw + 8), title, fill=(52, 38, 34), font=font(14))
        draw.text((x, y + tw + 26), f"{p.stat().st_size // 1024} KB WebP", fill=(112, 88, 74), font=font(12))

    # Miniaturas do panorama do Münster e interior da Bäckerei Hug na faixa inferior
    for idx, (fname, title) in enumerate([("panorama-freiburg.webp", "Horizonte · Freiburger Münster"), ("interior-baeckerei.webp", "Interior · Bäckerei Hug")]):
        p = PUB_B / "textures" / fname
        if not p.exists():
            continue
        im = Image.open(p).convert("RGB").resize((260, 120), Image.Resampling.LANCZOS)
        x = 22 + idx * 620
        y = 472
        bg.paste(im, (x, y))
        draw.rectangle([x, y, x + 260, y + 120], outline=(76, 54, 46), width=2)
        draw.text((x + 276, y + 36), title, fill=(52, 38, 34), font=font(16))
        draw.text((x + 276, y + 62), f"{fname} · {p.stat().st_size // 1024} KB WebP", fill=(112, 88, 74), font=font(13))

    bg.save(IMG_OUT / "paleta-e-texturas.jpg", quality=90)
    print("[plate] paleta-e-texturas.jpg")


def build_certo_errado_plate() -> None:
    antes = REPO_ROOT / "docs" / "arte" / "conceitos" / "antes.jpg"
    depois = EV_B / "01-freiburg-praca-desktop-1280.jpg"
    if not (antes.exists() and depois.exists()):
        print("[skip] certo-vs-errado.jpg aguardando capturas reais")
        return

    pw, ph = 600, 360
    W, H = pw * 2 + 54, ph + 148
    bg = Image.new("RGB", (W, H), (244, 234, 214))
    draw = ImageDraw.Draw(bg)
    draw.rectangle([0, 0, W, 58], fill=(54, 38, 32))
    draw.text((22, 16), "ERRADO (REJEITADO) × CERTO (PROTÓTIPO B · ?arte=b NO NAVEGADOR REAL)", fill=(255, 240, 208), font=font(19))

    im_a = Image.open(antes).convert("RGB").resize((pw, ph), Image.Resampling.LANCZOS)
    im_b = Image.open(depois).convert("RGB").resize((pw, ph), Image.Resampling.LANCZOS)

    bg.paste(im_a, (18, 76))
    bg.paste(im_b, (pw + 36, 76))
    draw.rectangle([18, 76, 18 + pw, 76 + ph], outline=(168, 54, 44), width=4)
    draw.rectangle([pw + 36, 76, pw + 36 + pw, 76 + ph], outline=(62, 118, 74), width=4)

    draw.rectangle([18, 76, 268, 108], fill=(168, 54, 44))
    draw.text((28, 84), "ERRADO · Estética anterior", fill=(255, 244, 232), font=font(15))
    draw.text((18, 76 + ph + 10), "× Chão fotográfico esticado, fonte preta, bonecos rígidos sem silhueta", fill=(128, 42, 36), font=font(13))
    draw.text((18, 76 + ph + 30), "× Casas caixotes com foto colada, sem Bächle, sem Münster no horizonte", fill=(128, 42, 36), font=font(13))

    draw.rectangle([pw + 36, 76, pw + 318, 108], fill=(54, 108, 66))
    draw.text((pw + 46, 84), "CERTO · Protótipo B (HD-2D)", fill=(255, 248, 234), font=font(15))
    draw.text((pw + 36, 76 + ph + 10), "✓ Paralelepípedo e fachadas pintadas, arenito vermelho, Bächle e Münster", fill=(42, 86, 52), font=font(13))
    draw.text((pw + 36, 76 + ph + 30), "✓ Sprites 8 direções com contorno sépia, oclusão Z-buffer e luz coerente", fill=(42, 86, 52), font=font(13))

    bg.save(IMG_OUT / "certo-vs-errado.jpg", quality=90)
    print("[plate] certo-vs-errado.jpg")


if __name__ == "__main__":
    build_sprite_lineup_plate()
    build_palette_and_textures_plate()
    build_certo_errado_plate()
