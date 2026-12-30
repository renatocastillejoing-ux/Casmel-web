"""Pone la vegetación sobre los cuadros de la portada. La cámara es fija: basta un cuadro con plantas y el mismo sin ellas.
Uso: python plantas.py <carpeta sin plantas> <cuadro con plantas> <carpeta final>"""
import sys, os, glob, numpy as np
from PIL import Image, ImageFilter
base, con, fin = sys.argv[1:4]; os.makedirs(fin, exist_ok=True)
A = Image.open(con).convert('RGB'); B = Image.open(os.path.join(base, '0288.jpg')).convert('RGB'); a, b = (np.asarray(x.filter(ImageFilter.GaussianBlur(0.6)), np.float32) for x in (A, B))
d = np.abs(a - b).max(-1); d[:int(d.shape[0] * (0.55 if d.shape[1] > d.shape[0] else 0.42))] = 0   # por encima de los árboles solo hay obra y cielo
m = Image.fromarray((d > 9).astype(np.uint8) * 255).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.3)); m.save(os.path.join(fin, 'mascara.png'))
for f in sorted(glob.glob(os.path.join(base, '*.jpg'))): Image.composite(A, Image.open(f).convert('RGB'), m).save(os.path.join(fin, os.path.basename(f)), quality=95)
