"""Cerros de la costa: relieve por crestas y erosión de agua simulada con gotas. Guarda datos/cerros.npz.
Uso: python cerros.py   (sirve el Python que trae Blender)"""
import numpy as np, os, time
AQUI = os.path.dirname(os.path.abspath(__file__)); PASO = 2.5
def _h(i, j, s): n = np.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return n - np.floor(n)
def ruido(x, y, s=0):
    i, j = np.floor(x), np.floor(y); f, g = x - i, y - j; a = f ** 3 * (f * (f * 6 - 15) + 10); b = g ** 3 * (g * (g * 6 - 15) + 10)
    return (_h(i, j, s) * (1 - a) + _h(i + 1, j, s) * a) * (1 - b) + (_h(i, j + 1, s) * (1 - a) + _h(i + 1, j + 1, s) * a) * b
def perlin(x, y, s=0):
    i, j = np.floor(x), np.floor(y); f, g = x - i, y - j; a = f ** 3 * (f * (f * 6 - 15) + 10); b = g ** 3 * (g * (g * 6 - 15) + 10)
    def r(p, q): t = _h(i + p, j + q, s) * 6.2832; return np.cos(t) * (f - p) + np.sin(t) * (g - q)
    return ((r(0, 0) * (1 - a) + r(1, 0) * a) * (1 - b) + (r(0, 1) * (1 - a) + r(1, 1) * a) * b) * 1.45
def suaviza(H, n=1):
    for _ in range(n): P = np.pad(H, 1, mode='edge'); H = (P[1:-1, 1:-1] * 4 + P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:]) / 8
    return H
def relieve(X, D):
    wx, wd = X + 70 * (ruido(X * .005, D * .005, 9) - .5) + 18 * (ruido(X * .02, D * .02, 12) - .5), D + 70 * (ruido(X * .005 + 40, D * .005, 10) - .5) + 18 * (ruido(X * .02 + 9, D * .02, 13) - .5)
    s, a, f, pz = 0, 0.55, 0.0036, 1.0
    for i in range(7): g = 0.6 + i * 0.9; m = perlin((wx * np.cos(g) - wd * np.sin(g)) * f + 13.7 * i, (wx * np.sin(g) + wd * np.cos(g)) * f + 5.1 * i, i); q = (1 - np.clip(np.abs(m), 0, 1)) ** 1.6; s = s + a * q * pz; pz = np.clip(q * 1.3, 0, 1); a *= 0.5; f *= 2.05
    env = np.clip((D - 545) / 430, 0, 1) ** 1.2 * (0.35 + 0.65 * ruido(X * 0.0028 + 3, X * 0 + 1.5, 2))
    return env * s * 400
def erosiona(H, gotas=420000, vida=70, lote=30000, sem=3):
    rg = np.random.default_rng(sem); ny, nx = H.shape; F = np.zeros_like(H)
    for _ in range(gotas // lote):
        x, y = rg.uniform(1, nx - 3, lote), rg.uniform(1, ny - 3, lote); dx = dy = np.zeros(lote); v = np.ones(lote); w = np.ones(lote); s = np.zeros(lote); vivo = np.ones(lote, bool)
        for _ in range(vida):
            i, j = x.astype(int), y.astype(int); u, t = x - i, y - j; a, b, c, d = H[j, i], H[j, i + 1], H[j + 1, i], H[j + 1, i + 1]; h = a * (1 - u) * (1 - t) + b * u * (1 - t) + c * (1 - u) * t + d * u * t
            gx, gy = (b - a) * (1 - t) + (d - c) * t, (c - a) * (1 - u) + (d - b) * u; dx, dy = dx * .12 - gx * .88, dy * .12 - gy * .88; L = np.hypot(dx, dy) + 1e-9; dx, dy = dx / L, dy / L
            X2, Y2 = np.clip(x + dx, 1, nx - 3), np.clip(y + dy, 1, ny - 3); vivo &= (X2 == x + dx) & (Y2 == y + dy); i2, j2 = X2.astype(int), Y2.astype(int); u2, t2 = X2 - i2, Y2 - j2
            h2 = H[j2, i2] * (1 - u2) * (1 - t2) + H[j2, i2 + 1] * u2 * (1 - t2) + H[j2 + 1, i2] * (1 - u2) * t2 + H[j2 + 1, i2 + 1] * u2 * t2; dh = h2 - h
            cap = np.maximum(-dh, 0.03) * v * w * 5; dep = np.where(dh > 0, np.minimum(dh, s), np.where(s > cap, (s - cap) * .12, 0)); ero = np.where((dh <= 0) & (s <= cap), np.minimum((cap - s) * .16, -dh * .5), 0); q = (dep - ero) * vivo
            Q = np.zeros_like(H)
            for jj, ii, k in ((j, i, (1 - u) * (1 - t)), (j, i + 1, u * (1 - t)), (j + 1, i, (1 - u) * t), (j + 1, i + 1, u * t)): np.add.at(Q, (jj, ii), q * k); np.add.at(F, (jj, ii), w * vivo * k)
            H += np.clip(Q, -.10, .10)   # muchas gotas a la vez en un punto no pueden cavar un pozo
            s = s - dep * vivo + ero * vivo; v = np.sqrt(np.clip(v * v - dh * 1.5, 0.05, 60)); w = w * .985; x, y = X2, Y2
    return H, F
if __name__ == '__main__':
    t = time.time(); xs, ds = np.arange(-1150, 1150, PASO), np.arange(530, 1400, PASO); X, D = np.meshgrid(xs, ds); H = relieve(X, D); H = suaviza(H, 1); H, F = erosiona(H); H = suaviza(H, 1); F = np.log1p(suaviza(F, 1)); F /= F.max()
    np.savez_compressed(os.path.join(AQUI, 'datos', 'cerros.npz'), H=(H * 50).round().clip(-32000, 32000).astype(np.int16), F=(F * 255).astype(np.uint8), x0=xs[0], d0=ds[0], paso=PASO); print('CERROS', H.shape, round(float(H.max())), 'm', round(time.time() - t), 's')
