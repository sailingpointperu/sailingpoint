'use client'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { medir, rutaMedible } from '@/lib/medir'
/** Google Analytics sin anuncios. La dirección se limpia antes de cada visita. */
export default function Medicion({ id }: { id: string }) {
  const ruta = rutaMedible(usePathname()), antes = useRef('')
  useEffect(() => { const url = location.origin + ruta, g = (window as any).gtag; g?.('set', { page_location: url + (antes.current ? '' : campana()), page_referrer: antes.current || limpio(document.referrer) }); medir('page_view', { page_title: ruta === '/pedido' ? 'Pedido' : document.title }); antes.current = url }, [ruta])
  return <><script dangerouslySetInnerHTML={{ __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('set',{page_location:location.origin+location.pathname.replace(/^\\/pedido\\/.*/,'/pedido')});gtag('config','${id}',{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false})` }} /><script async src={`https://www.googletagmanager.com/gtag/js?id=${id}`} /></>
}
const campana = () => { const q = new URLSearchParams([...new URLSearchParams(location.search)].filter(([k]) => k.startsWith('utm_') || k === 'gclid')).toString(); return q && '?' + q }
const limpio = (r: string) => { try { const u = new URL(r); return u.origin + rutaMedible(u.pathname) } catch { return '' } }
