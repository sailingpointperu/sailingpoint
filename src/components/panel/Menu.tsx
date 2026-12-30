'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
const M: [string, string][] = [['/panel', 'Inicio'], ['/panel/pedidos', 'Pedidos'], ['/panel/ordenes', 'Órdenes a pedido'], ['/panel/cotizaciones', 'Cotizaciones'], ['/panel/productos', 'Productos'], ['/panel/stock', 'Stock'], ['/panel/clientes', 'Clientes'], ['/panel/consultas', 'Consultas'], ['/panel/reclamos', 'Reclamos'], ['/panel/asistente', 'Asistente'], ['/panel/comprobantes', 'Comprobantes'], ['/panel/correos', 'Correos'], ['/panel/cupones', 'Cupones'], ['/panel/banners', 'Banners'], ['/panel/resenas', 'Reseñas'], ['/panel/analisis', 'Análisis'], ['/panel/reportes', 'Reportes'], ['/panel/busquedas', 'Búsquedas'], ['/panel/ajustes', 'Configuración']]
export default function Menu({ nombre, admin, salir }: { nombre: string; admin: boolean; salir: () => Promise<void> }) {
  const r = usePathname(), [ab, setAb] = useState(false); useEffect(() => setAb(false), [r])
  return <aside className="lado"><div className="lado-cab"><img src="/logo.webp" alt="" width="40" height="40" /><b>Sailing Point</b><button className="b hamb" aria-expanded={ab} onClick={() => setAb(!ab)}>Menú</button></div>
    <nav className={ab ? 'abierto' : ''} aria-label="Panel">{M.filter(([h]) => admin || h !== '/panel/analisis').map(([h, t]) => <Link key={h} href={h} aria-current={(h === '/panel' ? r === h : r.startsWith(h)) ? 'page' : undefined}>{t}</Link>)}
      <Link href="/" target="_blank">Ver tienda ↗</Link><form action={salir}><button>Salir ({nombre})</button></form></nav></aside>
}
