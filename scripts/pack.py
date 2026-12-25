#!/usr/bin/env python3
"""Sau `npm run build`: tạo BATELECTRIC-standalone.html (1 tệp, mở bằng cách bấm đúp) và dist/artifact.html."""
import base64, glob, io, re, sys
from PIL import Image
root = sys.argv[1] if len(sys.argv) > 1 else '.'
js = open(glob.glob(f'{root}/dist/assets/index-*.js')[0], encoding='utf8').read()
css = open(glob.glob(f'{root}/dist/assets/index-*.css')[0], encoding='utf8').read()
im = Image.open(f'{root}/public/logo-emblem.png').convert('RGBA').resize((96, 96), Image.LANCZOS)
buf = io.BytesIO(); im.save(buf, 'PNG', optimize=True)
logo = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
js = js.replace('`./logo-emblem.png`', '`' + logo + '`')
assert logo in js
head = ('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">'
        f'<meta name="theme-color" content="#0d0d0f"><title>BATELECTRIC</title><link rel="icon" href="{logo}"><style>{css}</style></head>')
open(f'{root}/BATELECTRIC-standalone.html', 'w', encoding='utf8').write(head + f'<body><div id="root"></div><script type="module">{js}</script></body></html>')
art = f'<title>BATELECTRIC</title>\n<style>{css}\n\n:root{{padding:0!important;--sat:0px;--sar:0px;--sab:0px;--sal:0px}}</style>\n<div id="root"></div>\n<script type="module">{js}</script>\n'
open(f'{root}/dist/artifact.html', 'w', encoding='utf8').write(art)
print('ok', len(art))
