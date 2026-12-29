"""Pasa los cuadros de salida/ a web/cuadros/ en WebP. Solo convierte los nuevos. Uso: python convertir.py"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
A = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(A, '..', 'web')
def uno(t):
    d, f = t; o = os.path.join(W, 'cuadros', d, f[:-3] + 'webp'); s = os.path.join(A, 'salida', d, f)
    if os.path.exists(o) and os.path.getmtime(o) >= os.path.getmtime(s): return 0
    with Image.open(s) as im: im.save(o, quality=66 if d == 'h' else 62, method=6)
    return 1
for d in 'hv':
    os.makedirs(os.path.join(W, 'cuadros', d), exist_ok=True); fs = sorted(f for f in os.listdir(os.path.join(A, 'salida', d)) if f.endswith('.jpg'))
    with ThreadPoolExecutor(3) as p: n = sum(p.map(uno, [(d, f) for f in fs]))
    c = os.path.join(W, 'cuadros', d); print(d, n, 'nuevos,', len(os.listdir(c)), 'en total,', round(sum(os.path.getsize(os.path.join(c, f)) for f in os.listdir(c)) / 1e6, 1), 'MB')
    # imágenes fijas: arranque, compartir y movimiento reducido
    for i, n in ((0, 'inicio'), (143, 'portada'), (270, 'oficio')):
        s = os.path.join(A, 'salida', d, f'{i:04d}.jpg')
        if not os.path.exists(s) and i == 270: s = os.path.join(A, 'salida', d, '0272.jpg')
        if os.path.exists(s): Image.open(s).save(os.path.join(W, 'img', f'{n}-{d}.jpg'), quality=80, progressive=True, optimize=True)
