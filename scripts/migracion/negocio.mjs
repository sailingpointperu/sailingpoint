// Carga inicial del negocio con las MISMAS reglas de integraciones/conexion-web.gs.
// Uso: node negocio.mjs <hojas.json> <url supabase> [solo-ver]   (claves en WEB_PUBLICA y WEB_CLAVE)
// hojas.json es un volcado local de los Sheets: nunca va al repositorio.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
const [, , archivo, url, ver] = process.argv, H = JSON.parse(readFileSync(archivo), (k, v) => v && typeof v === 'object' && v.$d ? new Date(v.$d) : v)
const g = vm.createContext({ Date }); vm.runInContext(readFileSync(new URL('../../integraciones/conexion-web.gs', import.meta.url), 'utf8'), g)
const plano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), slug = t => plano(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
/** Productos ocultos en Tiendada: entran ocultos. Suunto y Fia quedan fuera (regla de la wiki). */
function ocultos(v) {
  const h = v[0], t = v.slice(1).filter(r => r[0]).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))), vars = Map.groupBy(t.filter(r => r.type === 'VARIANT'), r => r.productId)
  const pr = r => { const a = g.num_(r.price), b = g.num_(r.offerPrice); return { precio: a, oferta: b && a && b < a ? b : null, codigo: g.texto_(r.sku) ?? g.texto_(r['CÓDIGO COTIZADOR']), stock: Math.max(0, Math.round(g.num_(r.stock) ?? 0)) } }
  return t.filter(r => r.type === 'MAIN_PRODUCT' && r.enabled !== 'YES' && !/suunto|\bfia\b/i.test(r.name + ' ' + r.PROVEEDOR)).map(r => { const vs = vars.get(r.productId) ?? [], id = i => 'O' + (i + 1)
    return { id: r.productId, slug: slug(r.name) + '-' + r.productId.slice(-5).toLowerCase(), nombre: r.name.trim(), descripcion: r.description ?? '', marca: g.texto_(r.PROVEEDOR), segunda: /segunda|\(2da\)/i.test(r.name + ' ' + r.categories),
      opciones: vs.length ? [{ id: 'opcion', nombre: 'Opción', tipo: 'text', valores: vs.map((x, i) => ({ id: id(i), nombre: String(x.variant ?? 'Única'), color: null })) }] : [],
      variantes: vs.length ? vs.map((x, i) => ({ id: x.variantId, opciones: { opcion: id(i) }, ...pr(x) })) : [{ id: r.productId, opciones: {}, ...pr(r) }] } })
}
const e = n => H['esquema/' + n], ind = { analisis: e('Análisis - Rentabilidad'), web: e('Web Analy') }; for (const k of Object.keys(H)) if (/^esquema\/Rentabilidad/.test(k)) ind[k.slice(8)] = H[k]
const D = { productos_ocultos: ocultos(H['cotizador/Maestro web']), lista: g.filasLista_(H['cotizador/Productos']), cotizaciones: g.filasCotizaciones_(H['cotizador/Historial']), cotizacion_items: g.filasItems_(H['cotizador/Historial_detalle'], H['cotizador/Historial']), analisis: g.filasAnalisis_(H['cotizador/Análisis']),
  clientes: g.filasClientes_(H['crm/Clientes']), ordenes: g.filasOrdenes_(H['ordenes/Respuestas de formulario 1']), ventas: g.filasVentas_(H['ventas/Pedidos']), ventas_costos: g.filasCostosVentas_(H['esquema/Datos ventas']), indicadores: g.filasIndicadores_(ind) }
for (const [tipo, filas] of Object.entries(D)) {
  const id = tipo === 'ordenes' ? 'codigo' : tipo === 'cotizaciones' ? 'numero' : 'id', rep = filas.length - new Set(filas.map(f => f[id])).size
  if (ver) { const l = {}; for (const f of filas) for (const [k, v] of Object.entries(f)) if (v !== null && v !== undefined && v !== '') l[k] = (l[k] ?? 0) + 1; console.log(tipo, filas.length, 'repetidos:', rep, JSON.stringify(l)); continue }
  const inicio = new Date().toISOString(); let o = 0
  for (let i = 0; i < filas.length; i += 400) { const r = await fetch(url + '/rest/v1/rpc/importar_negocio', { method: 'POST', headers: { apikey: process.env.WEB_PUBLICA, 'content-type': 'application/json' }, body: JSON.stringify({ p_clave: process.env.WEB_CLAVE, p_tipo: tipo, p_filas: filas.slice(i, i + 400), p_inicio: inicio, p_fin: i + 400 >= filas.length }) }); const x = await r.json(); if (!r.ok) { console.error(tipo, r.status, x.message, x.details ?? ''); process.exit(1) } o += x.omitidas }
  console.log(tipo, filas.length, o ? `(${o} con cambios del panel, no tocados)` : '')
}
