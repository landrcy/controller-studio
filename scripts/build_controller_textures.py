#!/usr/bin/env python3
"""Generate photorealistic hardware & electronics PBR texture packs for Pro Wireless Controller Studio
from our real matte-black gold-trace PCB macro and tactile industrial surfaces (pure Python + Pillow)."""
import math
import os
import random
import shutil
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ART_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/0660c3f6-ec87-40e8-84ff-77c829070fad"
HDR_SRC = "/home/antigravity/landrcy/camera-studio/public/assets/photo_studio_01_1k.hdr"
OUT_DIR = "/home/antigravity/landrcy/controller-studio/public/assets"
TEX_DIR = os.path.join(OUT_DIR, "textures")
os.makedirs(TEX_DIR, exist_ok=True)
if os.path.exists(HDR_SRC):
    shutil.copy2(HDR_SRC, os.path.join(OUT_DIR, "photo_studio_01_1k.hdr"))


def load_font(size: int, bold: bool = True):
    for p in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def derive_nor_rough(img: Image.Image, strength: float, r_min: float, r_max: float, invert: bool = True):
    w, h = img.size
    gray = img.convert("L")
    smooth = gray.filter(ImageFilter.GaussianBlur(0.45))
    gp = list(smooth.getdata())
    rp = list(gray.getdata())
    lo, hi = min(gp), max(gp)
    span = max(1.0, float(hi - lo))
    nh = [(p - lo) / span for p in gp]
    nor = bytearray(w * h * 3)
    rgh = bytearray(w * h)
    idx = 0
    k = 0
    for y in range(h):
        ym = ((y - 1) % h) * w
        yc = y * w
        yp = ((y + 1) % h) * w
        for x in range(w):
            xm = (x - 1) % w
            xp = (x + 1) % w
            gx = (nh[yc + xp] - nh[yc + xm]) * 0.5 * strength
            gy = (nh[yp + x] - nh[ym + x]) * 0.5 * strength
            nx, ny, nz = -gx, -gy, 1.0
            inv = 1.0 / math.sqrt(nx * nx + ny * ny + nz * nz)
            nor[idx] = max(0, min(255, int((nx * inv * 0.5 + 0.5) * 255)))
            nor[idx + 1] = max(0, min(255, int((ny * inv * 0.5 + 0.5) * 255)))
            nor[idx + 2] = max(0, min(255, int((nz * inv * 0.5 + 0.5) * 255)))
            idx += 3
            lum = rp[k] / 255.0
            if invert:
                lum = 1.0 - lum
            rgh[k] = max(0, min(255, int((r_min + lum * (r_max - r_min)) * 255)))
            k += 1
    return Image.frombytes("RGB", (w, h), bytes(nor)), Image.frombytes("L", (w, h), bytes(rgh))


def save_pack(name: str, diff: Image.Image, strength: float, r_min: float, r_max: float):
    nor, rgh = derive_nor_rough(diff, strength, r_min, r_max)
    diff.save(os.path.join(TEX_DIR, f"{name}_diff.jpg"), quality=93)
    nor.save(os.path.join(TEX_DIR, f"{name}_nor.jpg"), quality=92)
    rgh.save(os.path.join(TEX_DIR, f"{name}_rough.jpg"), quality=90)
    print(f"Built controller PBR pack: {name}")


def main():
    # 1. Real Matte-Black Gold-Trace Multilayer PCB (directly from macro photo reference!)
    pcb_src = Image.open(os.path.join(ART_DIR, "pcb_circuit_macro_1798096725896.jpg")).convert("RGB")
    pcb = pcb_src.resize((512, 512), Image.Resampling.LANCZOS)
    pcb = ImageEnhance.Contrast(pcb).enhance(1.16)
    pcb = ImageEnhance.Sharpness(pcb).enhance(1.25)
    save_pack("pcb_gold", pcb, 2.2, 0.16, 0.54)

    # 2. Matte Pearl-White Micro-Textured ABS Shell (flagship DualSense tactile grain)
    rng = random.Random(2026)
    S = 512
    w_abs = Image.new("RGB", (S, S))
    px = w_abs.load()
    for y in range(S):
        for x in range(S):
            g = int(rng.gauss(0, 3.2))
            v = max(214, min(244, 232 + g))
            px[x, y] = (v, v + 1, min(255, v + 3))
    w_abs = w_abs.filter(ImageFilter.GaussianBlur(0.35))
    save_pack("shell_white", w_abs, 0.85, 0.34, 0.52)

    # 3. Satin-Matte Charcoal Black Polymer Trim & Micro-Stippled Rubber Grip
    grip = Image.new("RGB", (S, S))
    gpx = grip.load()
    for y in range(S):
        for x in range(S):
            stip = math.sin(x * 0.95) * math.sin(y * 0.95) * 7.5 + rng.gauss(0, 2.5)
            v = max(20, min(58, int(36 + stip)))
            gpx[x, y] = (v, v + 1, v + 3)
    save_pack("rubber_grip", grip, 2.4, 0.56, 0.86)

    # 4. Hairline Brushed Anodized Titanium Triggers, Bumpers & Stick Collars
    ti = Image.new("RGB", (S, S))
    tpx = ti.load()
    for y in range(S):
        row = 178 + int(rng.gauss(0, 5.5))
        for x in range(S):
            v = max(145, min(215, row + int(rng.gauss(0, 2.2))))
            tpx[x, y] = (v, v + 2, min(255, v + 5))
    save_pack("brushed_titanium", ti, 0.8, 0.16, 0.32)

    # 5. Wound Copper Voice-Coil & Motor Windings
    cop = Image.new("RGB", (256, 256))
    cpx = cop.load()
    for y in range(256):
        wire = math.sin((y / 256.0) * 42 * math.tau) * 32
        for x in range(256):
            v = 185 + wire + rng.gauss(0, 3)
            cpx[x, y] = (max(100, min(245, int(v * 1.15))), max(56, min(175, int(v * 0.68))), max(24, min(90, int(v * 0.34))))
    save_pack("copper_coil", cop, 3.0, 0.18, 0.38)

    # 6. Flagship Li-Po Rechargeable Battery Cell Label (3.65V 1560mAh)
    bw, bh = 512, 256
    bat = Image.new("RGB", (bw, bh), (30, 34, 42))
    bd = ImageDraw.Draw(bat)
    bd.rectangle((10, 10, bw - 10, bh - 10), outline=(92, 102, 118), width=4)
    bd.rectangle((22, 22, bw - 22, 74), fill=(44, 50, 62))
    f_lg = load_font(34, True)
    f_md = load_font(22, True)
    f_sm = load_font(17, False)
    bd.text((38, 30), "LI-ION POLYMER  ·  PRO CELL", fill=(235, 240, 248), font=f_lg)
    bd.text((38, 96), "3.65V  ===  1560mAh  (5.7Wh)", fill=(56, 189, 248), font=f_md)
    bd.text((38, 134), "MODEL LIP-1560X · INTEGRATED NTC THERMISTOR", fill=(168, 178, 194), font=f_sm)
    bd.text((38, 166), "DO NOT PUNCTURE OR INCINERATE  ·  CE  UL  FC", fill=(132, 142, 158), font=f_sm)
    bd.rectangle((38, 206, 474, 222), fill=(56, 189, 248))
    bat.save(os.path.join(TEX_DIR, "battery_label_diff.jpg"), quality=94)

    # 7. Crystal Resin Face Button Symbols (Triangle, Circle, Cross, Square)
    shapes = [("btn_tri", "tri"), ("btn_cir", "cir"), ("btn_crs", "crs"), ("btn_sqr", "sqr")]
    for fname, kind in shapes:
        img = Image.new("RGB", (256, 256), (26, 30, 38))
        d = ImageDraw.Draw(img)
        d.ellipse((14, 14, 242, 242), fill=(22, 26, 34), outline=(66, 74, 88), width=6)
        col = (210, 218, 232)
        if kind == "tri":
            d.polygon([(128, 62), (192, 176), (64, 176)], outline=col, width=14)
        elif kind == "cir":
            d.ellipse((68, 68, 188, 188), outline=col, width=14)
        elif kind == "crs":
            d.line((76, 76, 180, 180), fill=col, width=15)
            d.line((180, 76, 76, 180), fill=col, width=15)
        elif kind == "sqr":
            d.rectangle((74, 74, 182, 182), outline=col, width=14)
        img.save(os.path.join(TEX_DIR, f"{fname}.jpg"), quality=94)
    print("Built all Pro Controller Studio PBR textures!")


if __name__ == "__main__":
    main()
