'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { agregar } from '@/lib/carrito'
import type { Pedido } from '@/lib/tipos'
/** Vuelve a cargar la compra con el precio de hoy. */
export default function Repetir({ items }: { items: Pedido['items'] }) {
  const router = useRouter(), [n, setN] = useState('')
  return <><button className="boton" onClick={async () => {
    const vs = items.filter(i => i.variante); const r = await fetch('/api/carrito', { method: 'POST', body: JSON.stringify(vs.map(i => ({ id: i.variante, cantidad: i.cantidad }))) }).then(x => x.json()).catch(() => null)
    if (!r?.items?.length) { setN('Estos productos ya no están disponibles. Escríbenos y te ayudamos.'); return }
    r.items.forEach(agregar); router.push('/carrito') }}>Comprar de nuevo</button>{n && <p className="error" role="alert">{n}</p>}</>
}
