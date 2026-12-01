#!/usr/bin/env python3
"""Convert a Claude Design artboard (.dc.html) into a plain variant page for the site.

usage: python3 tools/convert.py <X-home.dc.html> <variant-key> <default-accent>
writes public/variants/<key>/index.html

- strips the x-dc / helmet / DC logic wrappers, keeps helmet <link>/<style> in <head>
- {{accent}} holes -> var(--accent); SVG fill/stroke attributes become inline style
- adds the shared runtime and the variant's own hero.js
"""
import re, sys, pathlib

src, key, accent = sys.argv[1], sys.argv[2], sys.argv[3]
root = pathlib.Path(__file__).resolve().parent.parent
s = pathlib.Path(src).read_text()

title = re.search(r'<title>(.*?)</title>', s, re.S).group(1).strip()
helmet = re.search(r'<helmet>([\s\S]*?)</helmet>', s).group(1)
body = re.search(r'</helmet>([\s\S]*?)</x-dc>', s).group(1)

# accent in SVG presentation attributes -> inline style (attributes can't take var())
def attr_to_style(m):
    tag = m.group(0)
    props = []
    for a in ('fill', 'stroke'):
        mm = re.search(r'\s%s="\{\{\s*accent\s*\}\}"' % a, tag)
        if mm:
            props.append(f'{a}: var(--accent)')
            tag = tag.replace(mm.group(0), '')
    if not props:
        return tag
    if ' style="' in tag:
        return tag.replace(' style="', ' style="' + '; '.join(props) + '; ', 1)
    return tag[:-2] + f' style="{"; ".join(props)}"/>' if tag.endswith('/>') else tag[:-1] + f' style="{"; ".join(props)}">'
body = re.sub(r'<(?:rect|path|circle|polygon|line|svg|g)\b[^>]*\{\{\s*accent\s*\}\}[^>]*>', attr_to_style, body)
body = re.sub(r'\{\{\s*accent\s*\}\}', 'var(--accent)', body)
# DC event holes on <main> are re-implemented in hero.js
body = re.sub(r'\s+on[A-Z][a-zA-Z]+="\{\{[^}]*\}\}"', '', body)
assert '{{' not in body, 'unconverted hole left: ' + body[body.find('{{'):body.find('{{') + 60]

m = re.search(r'<main\b[^>]*style="[^"]*?background:\s*([^;"]+)', body)
page_bg = m.group(1).strip() if m else '#0b0b0c'

out = f'''<!doctype html>
<html lang="en" data-variant="{key}" data-accent="{accent}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<style>
:root {{ --accent: {accent}; }}
html, body {{ margin: 0; background: {page_bg}; }}
body > main {{ margin: 0 auto; }}
</style>
{helmet.strip()}
<script src="../shared/runtime.js"></script>
</head>
<body>
{body.strip()}
<script src="./hero.js" defer></script>
</body>
</html>
'''
# image paths: artboards live in project/ with ./img/, variants live one level deeper
out = out.replace('./img/', '../img/')
dst = root / 'public' / 'variants' / key / 'index.html'
dst.parent.mkdir(parents=True, exist_ok=True)
dst.write_text(out)
hero = dst.parent / 'hero.js'
if not hero.exists():
    hero.write_text('// hero motion for this variant: see ../shared/runtime.js for helpers\n')
print('wrote', dst, len(out), 'bytes; bg', page_bg)
