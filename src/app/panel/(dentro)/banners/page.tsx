import Accion from '@/components/panel/Accion'
import Banner, { FotoBarco } from '@/components/panel/Banner'
import { equipo } from '@/lib/panel'
export const metadata = { title: 'Banners' }
export default async function P() { const { db } = await equipo(), [{ data }, { data: barcos }] = await Promise.all([db.from('banners').select('*').order('grupo', { ascending: false }).order('orden').order('id'), db.from('barcos').select('*').order('orden')])
  return <><h1>Banners</h1>{(data ?? []).map(b => <section key={b.id} className="caja"><Banner b={b} /><Accion clase="b rojo" confirma="¿Quitar este banner?" orden={{ quitar: 'banners', id: b.id }}>Quitar</Accion></section>)}<section className="caja"><h2>Nuevo banner</h2><Banner b={null} /></section><section className="caja"><h2>Fotos de «Búsqueda por barco»</h2><p>Mejor verticales, con el barco navegando.</p><div className="dos">{(barcos ?? []).map(b => <FotoBarco key={b.slug} b={b} />)}</div></section></> }
