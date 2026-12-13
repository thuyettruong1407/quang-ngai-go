"""Generate our island/sun mark from vector-like shapes (Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parents[1] / 'public/icons'
out.mkdir(exist_ok=True)
for filename, size in [('icon-192', 192), ('icon-512', 512), ('maskable-512', 512), ('apple-touch-icon', 180)]:
    img = Image.new('RGB', (1024, 1024), '#315d4b')
    d = ImageDraw.Draw(img)
    d.ellipse((530, 285, 700, 455), fill='#f5e6a8')
    d.polygon([(205, 600), (420, 330), (535, 490), (596, 423), (815, 600)], fill='#7cb89a')
    d.rounded_rectangle((225, 630, 790, 670), radius=20, fill='#fffaf2')
    d.rounded_rectangle((340, 700, 685, 735), radius=18, fill='#f4b183')
    img.resize((size, size), Image.Resampling.LANCZOS).save(out / f'{filename}.png', optimize=True)