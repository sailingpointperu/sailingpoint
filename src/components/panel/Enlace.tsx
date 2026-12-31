'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import Accion, { ejecutar } from './Accion'
import Elegir from './Elegir'
/** Qué producto de la web corresponde a una línea de importación. Vale para todas las líneas con el mismo código. */
export default function Enlace({ clave, nombre, aMano }: { clave: string; nombre: string | null; aMano: boolean }) {
  const router = useRouter(), [abierto, setAbierto] = useState(false), [e, setE] = useState('')
  if (!abierto) return <>{nombre ?? (aMano ? 'No va en la web' : '—')} <button type="button" className="enlace" onClick={() => setAbierto(true)}>{nombre || aMano ? 'Cambiar' : 'Enlazar'}</button></>
  return <><Elegir etiqueta="Producto de la web" alElegir={async o => { const r = await ejecutar({ fn: 'equipo_enlazar', args: { p_clave: clave, p_variante: o.id } }); if (r.ok) { setAbierto(false); router.refresh() } else setE(r.error ?? 'No se pudo guardar.') }} />{e && <em className="error" role="alert">{e}</em>}
    <span onClick={() => setTimeout(() => setAbierto(false), 1500)}><Accion orden={{ fn: 'equipo_enlazar', args: { p_clave: clave, p_variante: null } }}>No va en la web</Accion></span></>
}
