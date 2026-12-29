// Sirve la carpeta ../web para verla en el navegador: node servir.mjs [puerto]
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const RAIZ = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '../web'))
const PUERTO = +(process.env.PORT || process.argv[2] || 4173)
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2' }
createServer(async (q, r) => {
  try {
    const ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname)
    const f = normalize(join(RAIZ, ruta.endsWith('/') ? ruta + 'index.html' : ruta))
    if (!f.startsWith(RAIZ + sep)) throw 0
    const d = await readFile(f), h = { 'content-type': TIPO[extname(f)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-store' }
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '')
    if (!m) { r.writeHead(200, h); return r.end(d) }
    const a = +m[1], b = m[2] ? Math.min(+m[2], d.length - 1) : d.length - 1
    r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${d.length}` }); r.end(d.subarray(a, b + 1))
  } catch { r.writeHead(404); r.end('No encontrado') }
}).listen(PUERTO, '127.0.0.1', () => console.log(`Web de CASMEL en http://localhost:${PUERTO}`))
