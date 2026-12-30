import { rucValido } from './reglas'
type Ped = { numero: number; nombre: string; correo: string; subtotal: number; envio: number | null; descuento: number; total: number; tipo_cambio: number; comprobante: { tipo: string; documento?: string; numero?: string; razon?: string; direccion?: string }; pedido_items: { nombre: string; detalle: string; precio: number; cantidad: number }[] }
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100, IGV = 1.18
const DOC: Record<string, string> = { RUC: '6', DNI: '1', CE: '4', Pasaporte: '7' }
/** Arma el JSON que pide Nubefact. Los precios ya incluyen IGV; el descuento se reparte y el último centavo cae en la última línea. */
export function armarComprobante(p: Ped, tipo: 'boleta' | 'factura', serie: string, numero: number, hoy = new Date()) {
  const lineas = [...p.pedido_items.map(i => ({ u: 'NIU', d: [i.nombre, i.detalle].filter(Boolean).join(' - '), c: Number(i.cantidad), t: r2(i.precio * i.cantidad) })), ...(Number(p.envio) > 0 ? [{ u: 'ZZ', d: 'Servicio de envío', c: 1, t: r2(Number(p.envio)) }] : [])]
  const bruto = r2(lineas.reduce((s, l) => s + l.t, 0)), total = r2(Number(p.total)); let queda = total
  const items = lineas.map((l, k) => { const t = k === lineas.length - 1 ? r2(queda) : r2(bruto ? l.t * total / bruto : 0); queda -= t; const sub = r2(t / IGV)
    return { unidad_de_medida: l.u, codigo: '', descripcion: l.d.slice(0, 250), cantidad: l.c, valor_unitario: Number((t / l.c / IGV).toFixed(10)), precio_unitario: Number((t / l.c).toFixed(10)), subtotal: sub, tipo_de_igv: 1, igv: r2(t - sub), total: t, anticipo_regularizacion: false } })
  const grav = r2(items.reduce((s, i) => s + i.subtotal, 0)), c = p.comprobante, doc = (c.numero ?? '').trim()
  return { operacion: 'generar_comprobante', tipo_de_comprobante: tipo === 'factura' ? 1 : 2, serie, numero, sunat_transaction: 1,
    cliente_tipo_de_documento: tipo === 'factura' ? '6' : doc ? DOC[c.documento ?? 'DNI'] ?? '-' : '-', cliente_numero_de_documento: doc || '-', cliente_denominacion: (tipo === 'factura' ? c.razon : p.nombre) || 'CLIENTE VARIOS', cliente_direccion: tipo === 'factura' ? (c.direccion ?? '').slice(0, 100) : '', cliente_email: p.correo,
    fecha_de_emision: new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' }).format(hoy).replace(/\//g, '-'), moneda: 2, tipo_de_cambio: Number(p.tipo_cambio), porcentaje_de_igv: 18, total_gravada: grav, total_igv: r2(total - grav), total,
    enviar_automaticamente_a_la_sunat: true, enviar_automaticamente_al_cliente: false, codigo_unico: `SPW-${p.numero}-${tipo}`, items }
}
/** Lo que SUNAT rechazaría, detectado antes de enviar. */
export function revisarComprobante(j: ReturnType<typeof armarComprobante>) {
  const e: string[] = [], s = r2(j.items.reduce((a, i) => a + i.total, 0))
  if (s !== j.total) e.push(`Las líneas suman ${s} y el total es ${j.total}.`); if (r2(j.total_gravada + j.total_igv) !== j.total) e.push('Base más IGV no da el total.')
  if (j.tipo_de_comprobante === 1 && !rucValido(j.cliente_numero_de_documento)) e.push('El RUC no es válido.'); if (j.tipo_de_comprobante === 1 && j.cliente_direccion.trim().length < 5) e.push('Falta la dirección fiscal.'); if (j.cliente_tipo_de_documento === '1' && !/^\d{8}$/.test(j.cliente_numero_de_documento)) e.push('El DNI debe tener 8 dígitos.')
  if (j.tipo_de_comprobante === 2 && j.cliente_tipo_de_documento === '-' && j.total * j.tipo_de_cambio > 700) e.push('Supera S/ 700: falta el documento.'); if (j.total <= 0) e.push('El total es cero.'); return e
}
export async function enviarNubefact(j: ReturnType<typeof armarComprobante>, ruta = process.env.NUBEFACT_RUTA!, token = process.env.NUBEFACT_TOKEN!): Promise<{ enlace?: string; error?: string }> {
  const malo = revisarComprobante(j); if (malo.length) return { error: malo.join(' ') }
  try { const r = await fetch(ruta, { method: 'POST', headers: { authorization: `Token token="${token}"`, 'content-type': 'application/json' }, body: JSON.stringify(j), signal: AbortSignal.timeout(30_000) }), x = await r.json().catch(() => null)
    if (!r.ok || !x || x.errors) return { error: String(x?.errors ?? `Nubefact respondió ${r.status}`).slice(0, 300) }; return { enlace: x.enlace_del_pdf || x.enlace } } catch { return { error: 'Nubefact no respondió. Inténtalo otra vez.' } }
}
