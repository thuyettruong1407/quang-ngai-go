"""Convert a new illustration without overwriting existing artwork."""
import argparse
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageOps

parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path)
parser.add_argument('output', type=Path)
args = parser.parse_args()
if args.output.suffix.lower() != '.webp':
    parser.error('Output must be a new .webp file')
with Image.open(args.source) as source:
    image = ImageOps.exif_transpose(source)
    for width in (1280, 960, 720, 540):
        image.thumbnail((width, width), Image.Resampling.LANCZOS)
        for quality in (82, 72, 62):
            buffer = BytesIO()
            image.save(buffer, 'WEBP', quality=quality, method=6)
            if buffer.tell() <= 80 * 1024:
                with args.output.open('xb') as output:
                    output.write(buffer.getvalue())
                print(f'{image.width}x{image.height}, {buffer.tell()} bytes')
                raise SystemExit(0)
    parser.error('Cannot meet the 80 KiB budget; crop the source and retry')