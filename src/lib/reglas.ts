import type { Producto, Tarjeta, Zona, Tramo } from './tipos'

export const usd = (n: number) => 'US$ ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** Mensaje cuando no alcanza el stock. `maximo` llega vacío si quedan más de 5: no mostramos el número exacto. */
export const sinStock = (maximo: number | null, ya = 0, metros = false) => maximo === 0 ? 'Se agotó.' : maximo === null ? 'No tenemos esa cantidad. Prueba con menos o escríbenos por WhatsApp.' : `Solo ${maximo === 1 ? 'queda' : 'quedan'} ${maximo}${metros ? (maximo === 1 ? ' metro' : ' metros') : ''}${ya ? ` y ya tienes ${ya} en tu carrito` : ''}.`
export const soles = (n: number, tc: number) => 'S/ ' + (n * tc).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const LIMITE_BOLETA = 700
export const TOPE_YAPE = 2000
export const foto = (id: string | null | undefined, chica = false) => !id ? '/sin-foto.svg' : id.startsWith('http') ? id : `/media/${id}${chica ? '-s' : ''}.webp`
export const ESTADOS = { pendiente: 'Pendiente', pagado: 'Pagado', en_ruta: 'En ruta', entregado: 'Entregado', cancelado: 'Cancelado' } as const
export const MEDIOS: Record<string, string> = { tarjeta: 'Tarjeta', yape: 'Yape', qr: 'Plin / QR', transferencia: 'Transferencia', efectivo: 'Efectivo', link: 'Link de pago' }

/** null = el equipo pone la tarifa antes de cobrar. La base repite este cálculo: aquí solo se muestra. */
export function costoEnvio(zonas: Zona[], distrito: string, subtotal: number): number | null {
  const z = zonas.find(z => z.distrito === distrito)
  if (!z) return null
  return z.gratisDesde !== null && subtotal >= z.gratisDesde ? 0 : z.tarifa
}
export function rucValido(ruc: string) {
  if (!/^(10|15|16|17|20)\d{9}$/.test(ruc)) return false
  const suma = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((s, f, i) => s + f * Number(ruc[i]), 0)
  return (11 - (suma % 11)) % 10 === Number(ruc[10])
}
/** Igual que precio_por() en la base: nunca sube el precio vigente. */
export const precioPor = (base: number, tramos: Tramo[] | undefined, n: number) => Math.min(base, ...(tramos ?? []).filter(t => t.desde <= n).map(t => Number(t.precio)))
export const unidad = (i: { precio: number; cantidad: number; porCantidad?: Tramo[] }) => precioPor(i.precio, i.porCantidad, i.cantidad)
export const precioDe = (v: { precio: number | null; oferta: number | null }) => v.oferta ?? v.precio

/** La llegada más cercana entre varias opciones agotadas. */
export const proxima = (vs: { llega?: string }[]) => vs.flatMap(v => v.llega ?? []).sort()[0] ?? null
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const diaMes = (f: string) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]}`
export const vuelve = (f: string) => `Nuevamente en stock a partir del ${diaMes(f)}`
export function tarjeta(p: Producto): Tarjeta {
  const conPrecio = p.variantes.filter(v => v.precio !== null)
  const min = conPrecio.reduce<(typeof conPrecio)[number] | null>((a, v) => (!a || precioDe(v)! < precioDe(a)! ? v : a), null)
  const nombres = (tipo: 'color' | 'text') => p.opciones.filter(o => o.tipo === tipo).flatMap(o => o.valores.filter(x => p.variantes.some(v => v.hay && v.opciones[o.id] === x.id)).map(x => x.nombre))
  return {
    id: p.id, slug: p.slug, nombre: p.nombre, marca: p.marca, barcos: p.barcos, subcategoria: p.subcategoria, homologado: p.homologado, segunda: p.segunda, cotizar: p.cotizar, porMetro: p.porMetro, creado: p.creado,
    imagen: p.imagenes[0] ?? null, imagen2: p.imagenes[1] ?? null, desde: min && precioDe(min), antes: min?.oferta != null ? min.precio : null,
    varios: new Set(conPrecio.map(precioDe)).size > 1, hay: p.variantes.some(v => v.hay), tallas: nombres('text'), colores: nombres('color'), unica: p.variantes.length === 1 ? p.variantes[0].id : null, llega: !p.cotizar && !p.variantes.some(v => v.hay) ? proxima(p.variantes) : null,
  }
}
export const detalleVariante = (p: Producto, opciones: Record<string, string>) => p.opciones.map(o => o.valores.find(v => v.id === opciones[o.id])?.nombre).filter(Boolean).join(' · ')
export const whatsapp = (numero: string, texto: string) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
export const fechaLima = (iso: string, hora = false) => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', ...(hora ? { hour: '2-digit', minute: '2-digit' } : {}) }).format(new Date(iso))
