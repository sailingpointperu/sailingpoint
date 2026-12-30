import Link from 'next/link'
import { Estrellas } from '@/components/iconos'
import Google from '@/components/Google'
import { getCatalogo } from '@/lib/db'
import { foto } from '@/lib/reglas'
export const metadata = { title: 'Reseñas' }
export default async function Resenas() { const { resenas, ajustes } = await getCatalogo(), prom = resenas.reduce((s, r) => s + r.estrellas, 0) / (resenas.length || 1)
  return <div className="contenedor pagina"><h1>Reseñas</h1><p className="promedio"><b>{prom.toFixed(1).replace('.0', '')}/5</b><Estrellas n={prom} /> {resenas.length} reseñas de compradores</p>{ajustes.google_resenas?.startsWith('https://') && <Google url={ajustes.google_resenas} />}
    <div className="resenas">{resenas.map(r => <blockquote key={r.id}><Estrellas n={r.estrellas} />{r.texto && <p>{r.texto}</p>}{r.imagenes.map(i => <img key={i} src={foto(i, true)} alt="Foto del cliente" loading="lazy" />)}<footer>{r.nombre} · {new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(r.fecha))}</footer>
      <ul>{r.productos.slice(0, 3).map((p, i) => <li key={i}>{p.slug ? <Link href={`/producto/${p.slug}`}>{p.nombre}</Link> : p.nombre}</li>)}{r.productos.length > 3 && <li>y {r.productos.length - 3} más</li>}</ul></blockquote>)}</div></div> }
