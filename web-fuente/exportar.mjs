// npm run exportar: saca geometría y movimientos de las escenas a blender/datos (usa Chrome instalado)
import { spawn } from 'node:child_process'; import { createServer } from 'node:http'; import { readFile, writeFile, mkdtemp } from 'node:fs/promises'; import { join, extname } from 'node:path'; import { tmpdir } from 'node:os'
const W = join(import.meta.dirname, 'exportar')
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2' }
const srv = createServer(async (r, s) => { try { const p = decodeURIComponent(r.url.split('?')[0]); const f = await readFile(join(W, p === '/' ? 'index.html' : p)); const h = { 'content-type': T[extname(p) || '.html'], 'accept-ranges': 'bytes' }; const m = /bytes=(\d+)-(\d*)/.exec(r.headers.range || ''); if (m) { const a = +m[1], b = m[2] ? +m[2] : f.length - 1; s.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${f.length}` }); s.end(f.subarray(a, b + 1)) } else { s.writeHead(200, h); s.end(f) } } catch { s.writeHead(404); s.end() } }).listen(0)
const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${await mkdtemp(join(tmpdir(), 'ver-'))}`, '--no-first-run', '--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
const u = await new Promise((ok) => { let t = ''; ch.stderr.on('data', (d) => { t += d; const m = t.match(/ws:\/\/\S+/); m && ok(m[0]) }) })
const ws = new WebSocket(u); await new Promise((r) => (ws.onopen = r)); let n = 0; const P = new Map()
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { P.get(m.id)?.(m.result ?? m.error); return } if (m.method === 'Runtime.exceptionThrown') console.log('ERROR', m.params.exceptionDetails.exception?.description); if (m.method === 'Runtime.consoleAPICalled') console.log('consola', m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) console.log(m.params.response.status, m.params.response.url) }
const c = (method, params = {}, sessionId) => new Promise((ok) => { P.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params, sessionId })) })
const { targetId } = await c('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await c('Target.attachToTarget', { targetId, flatten: true })
await c('Runtime.enable', {}, s); await c('Network.enable', {}, s); await c('Page.enable', {}, s)
const ev = async (x) => { const r = await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) console.log('EV', r.exceptionDetails.exception?.description); return r.result?.value }
const zz = (t) => new Promise((r) => setTimeout(r, t)), T0 = Date.now()
const medida = (a, h) => c('Emulation.setDeviceMetricsOverride', { width: a, height: h, deviceScaleFactor: 1, mobile: false }, s)
await medida(1600, 900); await c('Page.navigate', { url: `http://localhost:${srv.address().port}/` }, s)
for (let k = 0; k < 60 && !(await ev('!!window.exportar')); k++) await zz(200)
const D = join(import.meta.dirname, '../blender/datos/')
const tam = await ev('exportar().then(r=>{window.R=r;return Object.entries(r).map(([k,v])=>[k,v.length]).join()})'); console.log(tam)
for (const k of ['mov', 'portada', 'corte']) { const L = await ev(`R.${k}.length`); let t = ''; for (let i = 0; i < L; i += 8e6) t += await ev(`R.${k}.slice(${i},${i + 8e6})`); await writeFile(D + (k === 'mov' ? 'movimientos.json' : k + '.glb'), k === 'mov' ? t : Buffer.from(t, 'base64')) }
console.log('total', Date.now() - T0)
ch.kill(); srv.close(); process.exit(0)
