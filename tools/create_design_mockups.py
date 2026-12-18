from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "submission" / "video" / "concept-mockups"
OUT.mkdir(parents=True, exist_ok=True)

S = ROOT / "submission" / "screenshots"
V = ROOT / "submission" / "video"
A = ROOT / "public" / "assets"
C = ROOT / "src" / "art" / "characters"

FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

PURPLE = "#4B1F5E"
PURPLE2 = "#6C348B"
ORANGE = "#FFB34D"
GREEN = "#44D20D"
PEACH = "#FFE1C1"


def font(size, bold=True):
    return ImageFont.truetype(FONT_B if bold else FONT_R, size)


def load(path):
    return Image.open(path).convert("RGBA")


def fit(path, size):
    im = load(path)
    im.thumbnail(size, Image.Resampling.LANCZOS)
    return im


def paste_center(base, im, box):
    x, y, w, h = box
    im.thumbnail((w, h), Image.Resampling.LANCZOS)
    base.alpha_composite(im, (int(x + (w - im.width) / 2), int(y + (h - im.height) / 2)))


def rounded(draw, box, fill, outline="#E28C35", width=3, radius=16):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def centered(draw, xy, text, f, fill=PURPLE, stroke=0, stroke_fill="#FFF4E7"):
    draw.text(xy, text, font=f, fill=fill, anchor="mm", stroke_width=stroke, stroke_fill=stroke_fill)


def wrap(draw, text, f, max_width):
    words = text.split()
    lines, line = [], ""
    for word in words:
        test = word if not line else line + " " + word
        if draw.textbbox((0, 0), test, font=f)[2] <= max_width:
            line = test
        else:
            if line:
                lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def text_block(draw, text, box, f, fill=PURPLE, gap=4, align="center"):
    x1, y1, x2, y2 = box
    lines = wrap(draw, text, f, x2 - x1)
    line_h = f.size + gap
    total = len(lines) * line_h - gap
    y = y1 + max(0, (y2 - y1 - total) / 2)
    for line in lines:
        draw.text(((x1 + x2) / 2, y), line, font=f, fill=fill, anchor="ma")
        y += line_h


def candy(base, level, box):
    paste_center(base, load(A / "items" / f"{level}.png"), box)


def patch_tile(base, xy, cell=66):
    x, y = xy
    d = ImageDraw.Draw(base)
    d.rounded_rectangle((x, y, x + cell, y + cell), radius=17, fill="#B7C2AE", outline="#788A79", width=2)
    # Soft inner highlight keeps the tile consistent with the board's raised cells.
    d.rounded_rectangle((x + 3, y + 3, x + cell - 3, y + cell - 3), radius=14, outline="#D4DCCE", width=2)
    paste_center(base, load(C / "monsterlemon.webp"), (x + 12, y + 6, cell - 24, 40))
    # Weakness bubble and cupcake.
    d.ellipse((x + 41, y + 2, x + 63, y + 24), fill="#FFFFFF", outline="#4B1F5E", width=2)
    candy(base, 5, (x + 43, y + 4, 18, 18))
    # Two visible HP pips.
    heart = fit(A / "ui" / "heart.png", (14, 14))
    base.alpha_composite(heart, (x + 18, y + 49))
    base.alpha_composite(heart, (x + 35, y + 49))


def goal_chip(base, value, portrait=True):
    d = ImageDraw.Draw(base)
    if portrait:
        box = (12, 606, 378, 640)
        rounded(d, box, "#FFF3BF", "#F2A71B", 3, 16)
        candy(base, 5, (20, 609, 28, 28))
        centered(d, (211, 623), f"Sweeten {value}/2", font(16), PURPLE)
    else:
        box = (806, 314, 1187, 370)
        rounded(d, box, "#E7F8DE", "#39B54A", 3, 18)
        candy(base, 5, (817, 320, 40, 43))
        d.text((872, 329), f"Sweeten {value}/2", font=font(23), fill=PURPLE, anchor="lm")


def save(base, name):
    path = OUT / name
    base.convert("RGB").save(path, quality=95)
    return path


# 1. Two Sour Patches on the phone board.
img = load(S / "phone-390x844-board.png")
patch_tile(img, (97, 242))
patch_tile(img, (229, 308))
goal_chip(img, 0)
save(img, "01-sour-patches-on-board.png")

# 2. One patch clears as a cupcake is created beside it.
img = load(S / "phone-390x844-board.png")
patch_tile(img, (97, 242))
d = ImageDraw.Draw(img)
# Warm peach tile replacing the cleared patch; nearby new cupcake is the merge result.
d.rounded_rectangle((229, 308, 295, 374), radius=16, fill="#FFD9B5", outline="#F3A149", width=2)
candy(img, 5, (235, 310, 56, 56))
# Sugar confetti and sparkle burst.
for x, y, color, r in [(223, 308, "#FFD43B", 4), (293, 302, "#FF6EA9", 3), (301, 342, "#9A6BFF", 4), (224, 361, "#59D5B7", 3), (263, 298, "#FFFFFF", 3)]:
    d.ellipse((x-r, y-r, x+r, y+r), fill=color)
for x, y in [(223, 333), (299, 319), (253, 379)]:
    d.line((x-6, y, x+6, y), fill="#FFF8CF", width=3)
    d.line((x, y-6, x, y+6), fill="#FFF8CF", width=3)
rounded(d, (35, 108, 355, 143), "#D7F5C9", "#43B64B", 3, 16)
centered(d, (195, 125), "Sugarvale restored +1%", font(15), "#2A8A32")
goal_chip(img, 1)
save(img, "02-sour-patch-cleared.png")

# 3. Tutorial step four, preserving the real first-run guide and Skip button.
img = load(S / "final-phone-first-load.png")
patch_tile(img, (163, 243))
d = ImageDraw.Draw(img)
# Glowing arrow points to the empty neighboring cell.
glow = Image.new("RGBA", img.size, (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse((225, 242, 292, 310), fill=(255, 230, 98, 110))
glow = glow.filter(ImageFilter.GaussianBlur(10))
img.alpha_composite(glow)
d = ImageDraw.Draw(img)
d.line((260, 334, 260, 302), fill="#FFD84B", width=7)
d.polygon([(250, 307), (270, 307), (260, 294)], fill="#FFD84B", outline=PURPLE)
# Repaint the existing guide banner and add Granny Pearl's portrait.
rounded(d, (11, 647, 320, 704), "#FFF4C6", "#F1A81E", 3, 26)
paste_center(img, load(C / "granny.webp"), (18, 651, 49, 48))
text_block(d, "Guide 4/4: Merge next to the monster to sweeten it", (70, 651, 310, 699), font(12), PURPLE, 2)
# Ensure the existing Skip control remains visible and high contrast.
rounded(d, (325, 650, 377, 700), "#FFFFFF", "#F3C46A", 2, 25)
centered(d, (351, 675), "Skip", font(12), PURPLE)
save(img, "03-tutorial-step-4-sweeten-monster.png")

# 4. Quest screen with goals, star legend, upcoming candies and hint control.
img = load(V / "walkthrough-07-quest-board.png")
d = ImageDraw.Draw(img)
# Clear the old character prompt while retaining the right panel frame and HUD.
d.rounded_rectangle((782, 178, 1210, 626), radius=24, fill="#FFF6E9", outline="#F4BD76", width=2)
rounded(d, (800, 190, 1192, 290), "#FFFFFF", "#E8A345", 3, 20)
centered(d, (996, 212), "LEVEL GOALS", font(17), PURPLE)
candy(img, 3, (821, 229, 56, 52))
d.text((886, 243), "Make 1 Wrapped Candy", font=font(17), fill=PURPLE, anchor="lm")
rounded(d, (817, 305, 1178, 363), "#E5F7DE", "#43B64B", 3, 18)
candy(img, 5, (829, 311, 42, 46))
d.text((881, 334), "Sweeten 0/2", font=font(23), fill=PURPLE, anchor="lm")
rounded(d, (817, 377, 1178, 427), "#FFF2C5", "#F0B341", 2, 14)
centered(d, (997, 402), "3 stars: finish with 3+ spawns left", font(14), PURPLE)
d.text((817, 450), "Next sweets", font=font(17), fill=PURPLE, anchor="la")
rounded(d, (817, 470, 1178, 538), "#FFFFFF", "#F1C88F", 2, 15)
candy(img, 1, (854, 476, 58, 55))
candy(img, 2, (978, 476, 58, 55))
d.text((918, 505), "→", font=font(24), fill=PURPLE, anchor="mm")
# Replace the retry affordance with a round hint control next to Spawn.
d.ellipse((1151, 637, 1197, 683), fill="#FF5D9B", outline="#EBA64F", width=3)
centered(d, (1174, 655), "?", font(25), "#FFFFFF")
ad = fit(A / "ui" / "ad.png", (19, 19))
img.alpha_composite(ad, (1182, 665))
centered(d, (1174, 697), "Hint", font(12), PURPLE)
save(img, "04-quest-goals-and-hint.png")

# 5. Sour King boss encounter with HP, defender slots, weakness, timing and tap button.
img = load(V / "battle-02-defender-pick.png")
d = ImageDraw.Draw(img)
# Rebuild the modal over the battle picker, retaining the same backdrop and purple title treatment.
d.rounded_rectangle((378, 51, 902, 676), radius=28, fill="#FFF6E8", outline="#F2A23E", width=7)
d.rounded_rectangle((389, 61, 891, 112), radius=22, fill="#8245C8", outline="#52236F", width=3)
d.rectangle((389, 87, 891, 112), fill="#8245C8")
centered(d, (640, 87), "SOUR KING", font(25), "#FFFFFF", 1, PURPLE)
paste_center(img, load(C / "sourking.webp"), (430, 124, 120, 117))
d.text((575, 139), "Boss HP", font=font(18), fill=PURPLE, anchor="lm")
rounded(d, (574, 157, 845, 184), "#E6D8E9", "#4B1F5E", 2, 14)
d.rounded_rectangle((578, 161, 770, 180), radius=10, fill="#F45275")
d.text((578, 198), "1,280 / 1,800", font=font(15), fill=PURPLE, anchor="la")
d.text((575, 232), "Weak to", font=font(16), fill=PURPLE, anchor="lm")
candy(img, 5, (662, 214, 48, 46))
d.ellipse((707, 215, 754, 262), fill="#FFD45E", outline="#B77B25", width=2)
centered(d, (730, 239), "x2", font(18), PURPLE)
centered(d, (640, 283), "Choose three defenders", font(16), PURPLE)
levels = [6, 5, 4]
for i, level in enumerate(levels):
    x = 414 + i * 163
    rounded(d, (x, 302, x + 150, 410), "#FFFFFF", "#8C52C9", 3, 17)
    candy(img, level, (x + 13, 310, 58, 62))
    d.text((x + 78, 330), f"{2**(level-1)}", font=font(17), fill=PURPLE, anchor="lm")
    d.text((x + 78, 355), "damage", font=font(12, False), fill="#6E5577", anchor="lm")
    d.ellipse((x + 59, 385, x + 89, 415), fill="#FBD65F", outline="#BA832A", width=2)
    centered(d, (x + 74, 400), "x2" if i == 1 else "", font(11), PURPLE)
centered(d, (640, 444), "Tap rhythm to break the Sour King's guard", font(14), PURPLE)
rounded(d, (425, 463, 855, 492), "#E7D9EC", "#6F398A", 2, 14)
d.rounded_rectangle((430, 468, 649, 487), radius=9, fill="#F0A73A")
rounded(d, (526, 515, 756, 574), "#42D50D", "#248F10", 4, 24)
centered(d, (641, 544), "Tap now!", font(21), "#FFFFFF", 1, "#276C13")
rounded(d, (572, 594, 708, 647), "#F45A5B", "#B63037", 3, 22)
centered(d, (640, 620), "Retreat", font(18), "#FFFFFF", 1, "#8F2732")
save(img, "05-sour-king-boss-battle.png")

# 6. Main menu restoration progress, bakery colored and remaining locations gray.
img = load(S / "portrait-720x1080-menu.png")
d = ImageDraw.Draw(img)
# Update the town restoration percentage in its existing location and add a clear progress bar.
d.rounded_rectangle((245, 706, 478, 737), radius=12, fill="#FFE7C8")
centered(d, (360, 721), "Sugarvale restored: 18%", font(18), PURPLE)
rounded(d, (232, 744, 488, 768), "#E4D5C6", "#9D8877", 2, 12)
d.rounded_rectangle((236, 748, 277, 764), radius=8, fill="#47D20D")
# Slight cool-gray wash on unrestored town background; foreground characters and bakery stay colorful.
wash = Image.new("RGBA", img.size, (0, 0, 0, 0))
wd = ImageDraw.Draw(wash)
wd.rounded_rectangle((0, 0, 125, 340), radius=28, fill=(143, 150, 158, 56))
wd.rounded_rectangle((592, 0, 720, 340), radius=28, fill=(143, 150, 158, 56))
img.alpha_composite(wash)
save(img, "06-sugarvale-restoration-18-percent.png")

# 7. Grandma Pearl's optional rewarded help offer over a nearly full board.
img = load(V / "walkthrough-11-full-board.png")
shade = Image.new("RGBA", img.size, (47, 28, 55, 115))
img.alpha_composite(shade)
d = ImageDraw.Draw(img)
rounded(d, (360, 142, 920, 584), "#FFF7EA", "#F2A13E", 7, 30)
d.rounded_rectangle((372, 154, 908, 220), radius=24, fill="#8245C8", outline="#55246E", width=3)
d.rectangle((372, 188, 908, 220), fill="#8245C8")
centered(d, (640, 187), "Need a hand?", font(27), "#FFFFFF", 1, PURPLE)
paste_center(img, load(C / "granny.webp"), (394, 243, 152, 155))
text_block(d, "Need a little more room to keep merging?", (563, 260, 870, 345), font(18), PURPLE, 5)
rounded(d, (430, 421, 850, 497), "#42D50D", "#248F10", 4, 26)
ad = fit(A / "ui" / "ad.png", (34, 34))
img.alpha_composite(ad, (480, 439))
centered(d, (652, 459), "+3 spawns", font(23), "#FFFFFF", 1, "#276C13")
rounded(d, (536, 515, 746, 560), "#FFFFFF", "#D5BBA1", 2, 20)
centered(d, (641, 537), "No thanks", font(17), PURPLE)
save(img, "07-rewarded-help-nearly-full-board.png")

# 8. Landscape readability mockup: crop the real desktop board and panel, enlarge both, retain 16:9.
src = load(S / "desktop-1920x1080-board.png")
bg = src.resize((1920, 1080), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(14))
bg = Image.blend(bg, Image.new("RGBA", bg.size, "#FFE7C7"), 0.28)
# Real board frame and real right-hand UI panel are independently enlarged into a clean two-column layout.
board = src.crop((372, 116, 1082, 964)).resize((884, 1055), Image.Resampling.LANCZOS)
panel = src.crop((1087, 8, 1540, 1070)).resize((606, 1055), Image.Resampling.LANCZOS)
bg.alpha_composite(board, (38, 13))
bg.alpha_composite(panel, (1120, 13))
# Clear but restrained header to explain this is the landscape readability concept.
d = ImageDraw.Draw(bg)
d.rounded_rectangle((898, 52, 1082, 128), radius=18, fill="#FFF6E8", outline="#E8A343", width=3)
centered(d, (990, 77), "16:9", font(20), PURPLE)
centered(d, (990, 105), "Readable UI", font(14), PURPLE)
save(bg, "08-landscape-readable-16x9.png")

print(f"Created {len(list(OUT.glob('*.png')))} concept screenshots in {OUT}")
