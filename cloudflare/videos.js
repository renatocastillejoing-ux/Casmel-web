// Safari (iPhone) solo reproduce videos si el servidor los entrega por partes, y los archivos estáticos de Cloudflare no lo hacen
export default {
  async fetch(pedido, env) {
    const rango = /^bytes=(\d*)-(\d*)$/.exec(pedido.headers.get('range') ?? '')
    const limpio = new Request(pedido); limpio.headers.delete('range')
    const r = await env.ASSETS.fetch(limpio)
    if (r.status !== 200 || !r.headers.get('content-type')?.startsWith('video/')) return r
    const h = new Headers(r.headers); h.set('accept-ranges', 'bytes')
    if (pedido.method !== 'GET' || !rango || (!rango[1] && !rango[2])) return new Response(r.body, { headers: h })
    const datos = await r.arrayBuffer(), n = datos.byteLength
    const a = rango[1] ? +rango[1] : Math.max(0, n - +rango[2]), b = rango[1] && rango[2] ? Math.min(+rango[2], n - 1) : n - 1
    if (a > b) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${n}` } })
    h.set('content-range', `bytes ${a}-${b}/${n}`); h.set('content-length', b - a + 1)
    return new Response(datos.slice(a, b + 1), { status: 206, headers: h })
  },
}
