"""Build small canvas palette previews and a typed catalog from /color."""

from pathlib import Path
import json
import re
import unicodedata

from PIL import Image


ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "color"
PUBLIC = ROOT / "apps/video/public/color-palettes"
CATALOG = ROOT / "apps/video/src/lib/creative-space/video-palettes.ts"
PROMPTS = ROOT / "apps/video/src/lib/creative-space/video-palette-prompts.ts"

document = next(SOURCE.glob("*.txt")).read_text(encoding="utf-8")
blocks = re.findall(
    r"(?m)^(\d{2}) (.+?) color palette\n(#[^\n]+)\n\n(Color palette lock:[^\n]+)",
    document,
)
images = sorted(SOURCE.glob("[0-9][0-9]_*.png"))
assert len(blocks) == len(images) == 37

PUBLIC.mkdir(parents=True, exist_ok=True)
palettes = []
for index, ((number, title, colors_line, prompt), image) in enumerate(zip(blocks, images), 1):
    assert number == image.name[:2] == f"{index:02d}"
    chinese, english = image.stem.split("_", 2)[1:]
    assert unicodedata.normalize("NFC", title) == unicodedata.normalize("NFC", f"{chinese} {english}")
    colors = re.findall(r"#[0-9A-Fa-f]{6}\b", colors_line)
    assert 3 <= len(colors) <= 6
    assert [color.upper() for color in colors] == [color.upper() for color in re.findall(r"#[0-9A-Fa-f]{6}\b", prompt)]
    with Image.open(image) as original:
        preview = original.convert("RGB")
        preview.thumbnail((720, 405), Image.Resampling.LANCZOS)
        preview.save(PUBLIC / f"{number}.webp", "WEBP", quality=82, method=6)
    palettes.append({
        "id": number,
        "zh": chinese,
        "en": english,
        "image": f"/color-palettes/{number}.webp",
        "colors": colors,
        "prompt": prompt,
    })

CATALOG.write_text(
    "// Generated from /color by scripts/build-video-palettes.py.\n"
    "export const VIDEO_PALETTES = "
    + json.dumps([{key: value for key, value in palette.items() if key != "prompt"} for palette in palettes], ensure_ascii=False, indent=2)
    + " as const;\n\n"
    "export function videoPalette(id?: string) {\n"
    "  return VIDEO_PALETTES.find((palette) => palette.id === id);\n"
    "}\n",
    encoding="utf-8",
)
PROMPTS.write_text(
    "// Generated from /color by scripts/build-video-palettes.py. Import on the server only.\n"
    "export const VIDEO_PALETTE_PROMPTS = "
    + json.dumps({palette["id"]: palette["prompt"] for palette in palettes}, ensure_ascii=False, indent=2)
    + " as const;\n\n"
    "export function videoPalettePrompt(id?: string): string | undefined {\n"
    "  return id ? (VIDEO_PALETTE_PROMPTS as Record<string, string>)[id] : undefined;\n"
    "}\n\n"
    "export function applyVideoPalette(prompt: string, id?: string): string {\n"
    "  const addition = videoPalettePrompt(id);\n"
    "  return addition ? `${prompt}\\n${addition}` : prompt;\n"
    "}\n",
    encoding="utf-8",
)
print(f"Built {len(palettes)} palettes and {sum(p.stat().st_size for p in PUBLIC.glob('*.webp')) // 1024} KiB of previews")
