"""
Script pour générer tous les assets nécessaires pour Google Play Store
"""
from PIL import Image, ImageDraw, ImageFont
import os

FONT_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
FONT_REGULAR = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
OUTPUT_DIR = "/app/frontend/assets/images"

PRIMARY = (37, 99, 235)
WHITE = (255, 255, 255)
LIGHT_BLUE = (239, 246, 255)
GREEN = (22, 163, 74)
AMBER = (251, 191, 36)
GRAY = (203, 213, 225)


def draw_document_icon(draw, cx, cy, size):
    """Dessine l'icône de document/facture"""
    doc_w = int(size * 0.38)
    doc_h = int(size * 0.44)
    doc_x = cx - doc_w // 2
    doc_y = cy - int(size * 0.30)
    corner_fold = int(size * 0.10)
    doc_radius = int(size * 0.04)

    # Document blanc arrondi
    draw.rounded_rectangle([doc_x, doc_y, doc_x + doc_w, doc_y + doc_h], radius=doc_radius, fill=WHITE)

    # Coin plié
    fold_points = [
        (doc_x + doc_w - corner_fold, doc_y),
        (doc_x + doc_w, doc_y + corner_fold),
        (doc_x + doc_w - corner_fold, doc_y + corner_fold),
    ]
    draw.polygon(fold_points, fill=LIGHT_BLUE)
    draw.line([(doc_x + doc_w - corner_fold, doc_y), (doc_x + doc_w, doc_y + corner_fold)], fill=PRIMARY, width=max(1, size // 200))

    # Lignes de texte simulées
    line_y_start = doc_y + int(doc_h * 0.22)
    line_margin_x = int(doc_w * 0.15)
    line_height = int(doc_h * 0.08)
    line_spacing = int(doc_h * 0.13)

    for i in range(4):
        ly = line_y_start + i * line_spacing
        lw_factor = [0.7, 0.55, 0.65, 0.4][i]
        lx1 = doc_x + line_margin_x
        lx2 = doc_x + line_margin_x + int((doc_w - 2 * line_margin_x) * lw_factor)
        line_color = PRIMARY if i == 0 else GRAY
        draw.rounded_rectangle([lx1, ly, lx2, ly + line_height], radius=max(1, line_height // 2), fill=line_color)

    # Coche verte
    check_cx = doc_x + doc_w - int(doc_w * 0.25)
    check_cy = doc_y + doc_h - int(doc_h * 0.18)
    check_r = int(size * 0.045)
    draw.ellipse([check_cx - check_r, check_cy - check_r, check_cx + check_r, check_cy + check_r], fill=GREEN)
    cs = int(check_r * 0.5)
    draw.line([(check_cx - cs, check_cy), (check_cx - cs // 3, check_cy + cs), (check_cx + cs, check_cy - cs)], fill=WHITE, width=max(1, size // 180))

    # Symbole Euro
    euro_cx = cx + int(size * 0.12)
    euro_cy = doc_y + doc_h + int(size * 0.01)
    euro_r = int(size * 0.08)
    draw.ellipse([euro_cx - euro_r, euro_cy - euro_r, euro_cx + euro_r, euro_cy + euro_r], fill=AMBER)
    try:
        euro_font = ImageFont.truetype(FONT_BOLD, int(euro_r * 1.4))
        bbox = draw.textbbox((0, 0), "€", font=euro_font)
        ew, eh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.text((euro_cx - ew // 2, euro_cy - eh // 2 - bbox[1]), "€", fill=WHITE, font=euro_font)
    except:
        pass


def generate_app_icon(size=1024):
    """Icône principale de l'app (icon.png) - carré avec coins arrondis"""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Fond bleu arrondi
    padding = int(size * 0.02)
    radius = int(size * 0.22)
    draw.rounded_rectangle([padding, padding, size - padding, size - padding], radius=radius, fill=PRIMARY)

    # Overlay léger
    overlay = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.rounded_rectangle([padding, padding, size - padding, size - padding], radius=radius, fill=(255, 255, 255, 20))
    img = Image.alpha_composite(img, overlay)
    draw = ImageDraw.Draw(img)

    cx, cy = size // 2, size // 2

    # Document icon
    draw_document_icon(draw, cx, cy - int(size * 0.05), size)

    # Texte FACTURIUM
    try:
        font_size = int(size * 0.095)
        font = ImageFont.truetype(FONT_BOLD, font_size)
        text = "FACTURIUM"
        bbox = draw.textbbox((0, 0), text, font=font)
        tw = bbox[2] - bbox[0]
        draw.text((cx - tw // 2, int(size * 0.72)), text, fill=WHITE, font=font)

        sub_font = ImageFont.truetype(FONT_REGULAR, int(font_size * 0.35))
        sub_text = "FACTURATION"
        sub_bbox = draw.textbbox((0, 0), sub_text, font=sub_font)
        stw = sub_bbox[2] - sub_bbox[0]
        draw.text((cx - stw // 2, int(size * 0.72) + int(font_size * 1.15)), sub_text, fill=(191, 219, 254), font=sub_font)
    except:
        pass

    return img


def generate_adaptive_icon(size=1024):
    """Android adaptive icon foreground - icône centrée avec safe zone (66%)"""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Safe zone: 66% du centre (la zone visible est environ 66% du total)
    # L'icône doit être dans la zone centrale safe
    safe_padding = int(size * 0.17)  # ~17% de chaque côté
    safe_size = size - 2 * safe_padding

    cx, cy = size // 2, size // 2

    # Document icon (plus petit car dans la safe zone)
    icon_scale = safe_size / size
    
    # Dessiner l'icône document
    doc_w = int(size * 0.30)
    doc_h = int(size * 0.36)
    doc_x = cx - doc_w // 2
    doc_y = cy - int(size * 0.22)
    corner_fold = int(size * 0.08)
    doc_radius = int(size * 0.03)

    draw.rounded_rectangle([doc_x, doc_y, doc_x + doc_w, doc_y + doc_h], radius=doc_radius, fill=WHITE)

    fold_points = [
        (doc_x + doc_w - corner_fold, doc_y),
        (doc_x + doc_w, doc_y + corner_fold),
        (doc_x + doc_w - corner_fold, doc_y + corner_fold),
    ]
    draw.polygon(fold_points, fill=LIGHT_BLUE)
    draw.line([(doc_x + doc_w - corner_fold, doc_y), (doc_x + doc_w, doc_y + corner_fold)], fill=PRIMARY, width=max(1, size // 250))

    # Lignes sur le document
    line_y_start = doc_y + int(doc_h * 0.22)
    line_margin_x = int(doc_w * 0.15)
    line_height = int(doc_h * 0.07)
    line_spacing = int(doc_h * 0.13)

    for i in range(4):
        ly = line_y_start + i * line_spacing
        lw_factor = [0.7, 0.55, 0.65, 0.4][i]
        lx1 = doc_x + line_margin_x
        lx2 = doc_x + line_margin_x + int((doc_w - 2 * line_margin_x) * lw_factor)
        line_color = PRIMARY if i == 0 else GRAY
        draw.rounded_rectangle([lx1, ly, lx2, ly + line_height], radius=max(1, line_height // 2), fill=line_color)

    # Coche verte
    check_cx = doc_x + doc_w - int(doc_w * 0.25)
    check_cy = doc_y + doc_h - int(doc_h * 0.18)
    check_r = int(size * 0.035)
    draw.ellipse([check_cx - check_r, check_cy - check_r, check_cx + check_r, check_cy + check_r], fill=GREEN)

    # Euro
    euro_cx = cx + int(size * 0.10)
    euro_cy = doc_y + doc_h + int(size * 0.01)
    euro_r = int(size * 0.06)
    draw.ellipse([euro_cx - euro_r, euro_cy - euro_r, euro_cx + euro_r, euro_cy + euro_r], fill=AMBER)
    try:
        ef = ImageFont.truetype(FONT_BOLD, int(euro_r * 1.3))
        bbox = draw.textbbox((0, 0), "€", font=ef)
        ew = bbox[2] - bbox[0]
        draw.text((euro_cx - ew // 2, euro_cy - (bbox[3] - bbox[1]) // 2 - bbox[1]), "€", fill=WHITE, font=ef)
    except:
        pass

    # Texte FACTURIUM en bas
    try:
        font_size = int(size * 0.075)
        font = ImageFont.truetype(FONT_BOLD, font_size)
        text = "FACTURIUM"
        bbox = draw.textbbox((0, 0), text, font=font)
        tw = bbox[2] - bbox[0]
        draw.text((cx - tw // 2, cy + int(size * 0.22)), text, fill=WHITE, font=font)
    except:
        pass

    return img


def generate_splash(width=1284, height=2778):
    """Splash screen haute résolution"""
    img = Image.new('RGBA', (width, height), PRIMARY)
    draw = ImageDraw.Draw(img)

    # Overlay subtil
    overlay = Image.new('RGBA', (width, height), (255, 255, 255, 10))
    img = Image.alpha_composite(img, overlay)
    draw = ImageDraw.Draw(img)

    cx, cy = width // 2, height // 2 - int(height * 0.05)
    icon_size = int(min(width, height) * 0.35)

    # Document icon
    doc_w = int(icon_size * 0.55)
    doc_h = int(icon_size * 0.65)
    doc_x = cx - doc_w // 2
    doc_y = cy - int(icon_size * 0.45)
    corner_fold = int(icon_size * 0.12)
    doc_radius = int(icon_size * 0.05)

    draw.rounded_rectangle([doc_x, doc_y, doc_x + doc_w, doc_y + doc_h], radius=doc_radius, fill=WHITE)

    fold_points = [
        (doc_x + doc_w - corner_fold, doc_y),
        (doc_x + doc_w, doc_y + corner_fold),
        (doc_x + doc_w - corner_fold, doc_y + corner_fold),
    ]
    draw.polygon(fold_points, fill=LIGHT_BLUE)

    # Lignes
    for i in range(4):
        ly = doc_y + int(doc_h * 0.22) + i * int(doc_h * 0.13)
        lw_factor = [0.7, 0.55, 0.65, 0.4][i]
        margin = int(doc_w * 0.12)
        lh = int(doc_h * 0.06)
        draw.rounded_rectangle(
            [doc_x + margin, ly, doc_x + margin + int((doc_w - 2 * margin) * lw_factor), ly + lh],
            radius=max(1, lh // 2),
            fill=PRIMARY if i == 0 else GRAY
        )

    # Coche
    ccx = doc_x + doc_w - int(doc_w * 0.22)
    ccy = doc_y + doc_h - int(doc_h * 0.16)
    cr = int(icon_size * 0.04)
    draw.ellipse([ccx - cr, ccy - cr, ccx + cr, ccy + cr], fill=GREEN)

    # Euro
    ecx = cx + int(icon_size * 0.18)
    ecy = doc_y + doc_h + int(icon_size * 0.02)
    er = int(icon_size * 0.07)
    draw.ellipse([ecx - er, ecy - er, ecx + er, ecy + er], fill=AMBER)
    try:
        ef = ImageFont.truetype(FONT_BOLD, int(er * 1.3))
        bbox = draw.textbbox((0, 0), "€", font=ef)
        draw.text((ecx - (bbox[2] - bbox[0]) // 2, ecy - (bbox[3] - bbox[1]) // 2 - bbox[1]), "€", fill=WHITE, font=ef)
    except:
        pass

    # Texte FACTURIUM
    try:
        font_size = int(width * 0.1)
        font = ImageFont.truetype(FONT_BOLD, font_size)
        text = "FACTURIUM"
        bbox = draw.textbbox((0, 0), text, font=font)
        tw = bbox[2] - bbox[0]
        text_y = cy + int(icon_size * 0.35)
        draw.text((cx - tw // 2, text_y), text, fill=WHITE, font=font)

        sub_size = int(font_size * 0.3)
        sub_font = ImageFont.truetype(FONT_REGULAR, sub_size)
        sub_text = "Facturation professionnelle"
        sub_bbox = draw.textbbox((0, 0), sub_text, font=sub_font)
        stw = sub_bbox[2] - sub_bbox[0]
        draw.text((cx - stw // 2, text_y + int(font_size * 1.3)), sub_text, fill=(191, 219, 254), font=sub_font)
    except:
        pass

    return img


def generate_favicon(size=48):
    """Favicon pour le web"""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Fond bleu arrondi
    r = int(size * 0.18)
    draw.rounded_rectangle([1, 1, size - 1, size - 1], radius=r, fill=PRIMARY)

    # Mini document
    dw = int(size * 0.4)
    dh = int(size * 0.5)
    dx = (size - dw) // 2
    dy = int(size * 0.15)
    draw.rectangle([dx, dy, dx + dw, dy + dh], fill=WHITE)

    # Lignes
    for i in range(3):
        ly = dy + int(dh * 0.25) + i * int(dh * 0.22)
        lw = int(dw * [0.7, 0.5, 0.6][i])
        draw.rectangle([dx + 3, ly, dx + 3 + lw, ly + 2], fill=PRIMARY if i == 0 else GRAY)

    # Texte F
    try:
        f = ImageFont.truetype(FONT_BOLD, int(size * 0.22))
        bbox = draw.textbbox((0, 0), "F", font=f)
        fw = bbox[2] - bbox[0]
        draw.text((size // 2 - fw // 2, int(size * 0.7)), "F", fill=WHITE, font=f)
    except:
        pass

    return img


def generate_splash_icon(size=288):
    """Splash icon (petite version pour expo-splash-screen)"""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    cx, cy = size // 2, size // 2 - int(size * 0.08)

    # Document
    doc_w = int(size * 0.45)
    doc_h = int(size * 0.55)
    doc_x = cx - doc_w // 2
    doc_y = cy - doc_h // 2
    doc_radius = int(size * 0.03)
    corner = int(size * 0.08)

    draw.rounded_rectangle([doc_x, doc_y, doc_x + doc_w, doc_y + doc_h], radius=doc_radius, fill=WHITE)

    fold = [(doc_x + doc_w - corner, doc_y), (doc_x + doc_w, doc_y + corner), (doc_x + doc_w - corner, doc_y + corner)]
    draw.polygon(fold, fill=LIGHT_BLUE)

    # Lignes
    for i in range(3):
        ly = doc_y + int(doc_h * 0.2) + i * int(doc_h * 0.17)
        lw = int((doc_w * 0.7) * [0.9, 0.6, 0.75][i])
        margin = int(doc_w * 0.12)
        lh = max(3, int(doc_h * 0.06))
        draw.rounded_rectangle([doc_x + margin, ly, doc_x + margin + lw, ly + lh], radius=lh // 2, fill=PRIMARY if i == 0 else GRAY)

    # Coche
    cr = int(size * 0.03)
    ccx = doc_x + doc_w - int(doc_w * 0.2)
    ccy = doc_y + doc_h - int(doc_h * 0.15)
    draw.ellipse([ccx - cr, ccy - cr, ccx + cr, ccy + cr], fill=GREEN)

    # Euro  
    er = int(size * 0.05)
    ecx = cx + int(size * 0.14)
    ecy = doc_y + doc_h + int(size * 0.01)
    draw.ellipse([ecx - er, ecy - er, ecx + er, ecy + er], fill=AMBER)

    # Texte
    try:
        f = ImageFont.truetype(FONT_BOLD, int(size * 0.09))
        text = "FACTURIUM"
        bbox = draw.textbbox((0, 0), text, font=f)
        tw = bbox[2] - bbox[0]
        draw.text((cx - tw // 2, cy + int(size * 0.38)), text, fill=WHITE, font=f)
    except:
        pass

    return img


# === GÉNÉRATION ===
os.makedirs(OUTPUT_DIR, exist_ok=True)

print("Génération des assets...")

# 1. App Icon (1024x1024) - requis par Google Play
icon = generate_app_icon(1024)
icon.save(f"{OUTPUT_DIR}/icon.png", "PNG", optimize=True)
print(f"  icon.png: {icon.size}")

# 2. Adaptive Icon Foreground (1024x1024)
adaptive = generate_adaptive_icon(1024)
adaptive.save(f"{OUTPUT_DIR}/adaptive-icon.png", "PNG", optimize=True)
print(f"  adaptive-icon.png: {adaptive.size}")

# 3. Favicon (48x48)
fav = generate_favicon(48)
fav.save(f"{OUTPUT_DIR}/favicon.png", "PNG", optimize=True)
print(f"  favicon.png: {fav.size}")

# 4. Splash screen haute résolution
splash = generate_splash(1284, 2778)
splash.save(f"{OUTPUT_DIR}/splash-image.png", "PNG", optimize=True)
print(f"  splash-image.png: {splash.size}")

# 5. Splash icon (pour le plugin expo-splash-screen)
splash_icon = generate_splash_icon(288)
splash_icon.save(f"{OUTPUT_DIR}/splash-icon.png", "PNG", optimize=True)
print(f"  splash-icon.png: {splash_icon.size}")

# 6. Feature graphic pour Google Play (1024x500)
feature = Image.new('RGBA', (1024, 500), PRIMARY)
fd = ImageDraw.Draw(feature)
overlay = Image.new('RGBA', (1024, 500), (255, 255, 255, 15))
feature = Image.alpha_composite(feature, overlay)
fd = ImageDraw.Draw(feature)
try:
    title_font = ImageFont.truetype(FONT_BOLD, 72)
    sub_font = ImageFont.truetype(FONT_REGULAR, 28)
    
    title = "FACTURIUM"
    bbox = fd.textbbox((0, 0), title, font=title_font)
    tw = bbox[2] - bbox[0]
    fd.text((512 - tw // 2, 160), title, fill=WHITE, font=title_font)
    
    sub = "Facturation professionnelle française"
    bbox2 = fd.textbbox((0, 0), sub, font=sub_font)
    sw = bbox2[2] - bbox2[0]
    fd.text((512 - sw // 2, 260), sub, fill=(191, 219, 254), font=sub_font)
    
    desc = "Devis · Factures · Clients · PDF Factur-X · Export FEC"
    bbox3 = fd.textbbox((0, 0), desc, font=sub_font)
    dw = bbox3[2] - bbox3[0]
    fd.text((512 - dw // 2, 310), desc, fill=(191, 219, 254, 200), font=sub_font)
except:
    pass
feature.save(f"{OUTPUT_DIR}/feature-graphic.png", "PNG", optimize=True)
print(f"  feature-graphic.png: {feature.size}")

print("\nTous les assets ont été générés avec succès !")
