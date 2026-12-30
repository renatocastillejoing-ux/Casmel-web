// Descarga los modelos de plantas y piedras (Poly Haven, licencia CC0) a blender/modelos/. No van en el repositorio por su peso.
// Uso: node modelos.mjs
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
const IDS = ['wild_rooibos_bush', 'searsia_lucida', 'grass_bermuda_01', 'grass_medium_01', 'jacaranda_tree', 'namaqualand_boulder_03', 'namaqualand_stones_01']
const raiz = path.join(import.meta.dirname, 'modelos'), op = { headers: { 'User-Agent': 'asset-browser/1.0' } }
await Promise.all(IDS.map(async (id) => {
  const b = (await (await fetch(`https://api.polyhaven.com/files/${id}`, op)).json()).blend['1k'].blend
  for (const [n, f] of [[`${id}.blend`, b], ...Object.entries(b.include || {})]) {
    const d = path.resolve(raiz, id, n)
    if (!d.startsWith(raiz + path.sep) || new URL(f.url).hostname !== 'dl.polyhaven.org') throw new Error('ruta no esperada: ' + n)
    if (fs.existsSync(d) && fs.statSync(d).size === f.size) continue
    const x = Buffer.from(await (await fetch(f.url, op)).arrayBuffer())
    if (crypto.createHash('md5').update(x).digest('hex') !== f.md5) throw new Error('descarga dañada: ' + n)
    fs.mkdirSync(path.dirname(d), { recursive: true }); fs.writeFileSync(d, x)
  }
  console.log('listo', id)
}))
