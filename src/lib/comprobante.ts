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
export type Emision = { enlace?: string; error?: string; sunat?: 'aceptado' | 'en_proceso' | 'rechazado' | 'revisar' }
/** Lee la respuesta de Nubefact. Tener PDF no significa que SUNAT lo aceptó. */
export function leerNubefact(ok: boolean, estado: number, x: any): Emision & { codigo?: number } {
  if (!ok || !x || x.errors) { const codigo = Number(x?.codigo) || undefined; return { codigo, error: String(x?.errors ?? `Nubefact respondió ${estado}`).slice(0, 300), ...(codigo && codigo >= 20 && codigo < 23 ? { sunat: 'revisar' as const } : {}) } }
  const enlace = x.enlace_del_pdf || x.enlace || undefined, cod = String(x.sunat_responsecode ?? '').trim()
  if (x.aceptada_por_sunat === true) return { enlace, sunat: 'aceptado' }
  if (cod && cod !== '0') return { enlace, sunat: 'rechazado', error: `SUNAT ${cod}: ${x.sunat_description || 'comprobante rechazado'}`.slice(0, 300) }
  return { enlace, sunat: 'en_proceso' }
}
async function pedir(cuerpo: object, ruta: string, token: string) {
  try { const r = await fetch(ruta, { method: 'POST', headers: { authorization: `Token token="${token}"`, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(20_000) }); return leerNubefact(r.ok, r.status, await r.json().catch(() => null)) } catch { return { error: 'Nubefact no respondió. Se puede intentar otra vez.' } as ReturnType<typeof leerNubefact> }
}
/** Emite un comprobante ya numerado. Si pudo haberse enviado antes, primero pregunta: así un corte de red nunca crea dos. */
export async function emitir(c: { tipo: 'boleta' | 'factura'; serie: string; numero: number; pedido: Ped }, antes: boolean, ruta = process.env.NUBEFACT_RUTA!, token = process.env.NUBEFACT_TOKEN!): Promise<Emision> {
  const j = armarComprobante(c.pedido, c.tipo, c.serie, c.numero), malo = revisarComprobante(j), consulta = { operacion: 'consultar_comprobante', tipo_de_comprobante: j.tipo_de_comprobante, serie: c.serie, numero: c.numero }
  const limpio = ({ codigo: _, ...r }: ReturnType<typeof leerNubefact>): Emision => r
  if (antes) { const r = await pedir(consulta, ruta, token); if (r.codigo !== 24) return limpio(r) }
  if (malo.length) return { error: malo.join(' '), sunat: 'revisar' }
  const r = await pedir(j, ruta, token); return limpio(r.codigo === 23 ? await pedir(consulta, ruta, token) : r)
}
