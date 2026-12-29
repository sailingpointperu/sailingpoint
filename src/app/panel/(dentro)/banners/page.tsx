import Accion from '@/components/panel/Accion'
import Banner from '@/components/panel/Banner'
import { equipo } from '@/lib/panel'
export const metadata = { title: 'Banners' }
export default async function P() { const { db } = await equipo(), { data } = await db.from('banners').select('*').order('grupo').order('orden').order('id')
  return <><h1>Banners</h1>{(data ?? []).map(b => <section key={b.id} className="caja"><Banner b={b} /><Accion clase="b rojo" confirma="¿Quitar este banner?" orden={{ quitar: 'banners', id: b.id }}>Quitar</Accion></section>)}<section className="caja"><h2>Nuevo banner</h2><Banner b={null} /></section></> }
