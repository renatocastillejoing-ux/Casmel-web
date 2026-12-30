"""Pasa los cuadros de salida/servicios a web/servicios: un video por servicio, su imagen inicial y la final.
Uso: python servicios_video.py [carpeta de cuadros]. Si solo está la mitad de los cuadros, arma el video a 12 por segundo."""
import os, subprocess, sys, tempfile
from PIL import Image
A = os.path.dirname(os.path.abspath(__file__)); S = sys.argv[1] if len(sys.argv) > 1 else os.path.join(A, 'salida', 'servicios'); W = os.path.join(A, '..', 'web', 'servicios'); N = 144; os.makedirs(W, exist_ok=True)
for i in range(1, 8):
    f = lambda k: os.path.join(S, f'{i}-{k:04d}.jpg').replace('\\', '/')
    paso = next((p for p in (1, 2) if all(os.path.exists(f(k)) for k in range(0, N, p))), None)
    if not paso: print(i, 'incompleto'); continue
    with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False) as t: t.write(''.join(f"file '{f(k)}'\nduration {paso / 24:.6f}\n" for k in range(0, N, paso)))
    o = os.path.join(W, f'{i}.mp4'); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', t.name, '-vf', f'fps={24 // paso},scale=1080:810:in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-movflags', '+faststart', '-an', o], check=True); os.remove(t.name)
    ult = max(k for k in range(N) if os.path.exists(f(k)))
    for k, n in ((0, ''), (ult, '-fin')): Image.open(f(k)).save(os.path.join(W, f'{i}{n}.jpg'), quality=80, progressive=True, optimize=True)
    print(i, f'{24 // paso} por segundo', round(os.path.getsize(o) / 1e6, 1), 'MB')
