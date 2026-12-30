'use client'
import { useEffect, useState } from 'react'
/** El aviso vive fuera del formulario, que se vuelve a cargar al guardar. */
export const avisar = (t: string) => window.dispatchEvent(new CustomEvent('panel:aviso', { detail: t }))
export default function Avisos() {
  const [t, setT] = useState('')
  useEffect(() => { let r: ReturnType<typeof setTimeout>; const f = (e: Event) => { setT((e as CustomEvent<string>).detail); clearTimeout(r); r = setTimeout(() => setT(''), 4000) }; window.addEventListener('panel:aviso', f); return () => { window.removeEventListener('panel:aviso', f); clearTimeout(r) } }, [])
  return <div className="aviso-panel" role="status">{t && <span>✓ {t}</span>}</div>
}
