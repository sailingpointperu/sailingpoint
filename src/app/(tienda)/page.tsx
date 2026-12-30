import Link from 'next/link'
import Carrusel from '@/components/Carrusel'
import Fila from '@/components/Fila'
import { Estrellas } from '@/components/iconos'
import Instagram from '@/components/Instagram'
import { TarjetaBarco, TarjetaMarca } from '@/components/Buscar'
import Tarjeta from '@/components/Tarjeta'
import { getCatalogo } from '@/lib/db'
import { ordenarPosts, semanaDe } from '@/lib/instagram'
import { marcasDe } from '@/lib/marcas'
import { foto, tarjeta, usd } from '@/lib/reglas'
import datos from '../../../datos/catalogo.json'
export default async function Inicio() {
  const cat = await getCatalogo(), ps = cat.productos
  const destacados = ps.filter(p => p.destacado !== null).sort((a, b) => a.destacado! - b.destacado!).map(tarjeta)
  const nuevos = ps.filter(p => p.variantes.some(v => v.hay)).sort((a, b) => b.creado.localeCompare(a.creado)).slice(0, 12).map(tarjeta)
  const ig = cat.banners.filter(b => b.grupo === 'instagram'), sec = cat.banners.find(b => b.grupo === 'secundario'), historia = datos.blog.find(b => b.slug === 'sailing-point-origins')
  const resenas = cat.resenas.filter(r => r.texto.length > 15).sort((a, b) => Number(b.destacada) - Number(a.destacada) || b.fecha.localeCompare(a.fecha)).slice(0, 8)
  return <>
    <h1 className="oculto">Sailing Point, tienda de vela ligera en Perú</h1>
    <Carrusel banners={cat.banners.filter(b => b.grupo === 'principal')} />
    {destacados.length > 0 && <section className="portada"><h2 className="oculto">Productos destacados</h2><Fila nombre="Productos destacados" clase="destacados">{destacados.map((p, i) => <Link key={p.id} href={`/producto/${p.slug}`} className="destacado">
      <span className="destacado-foto"><img src={foto(p.imagen)} alt="" loading={i < 3 ? 'eager' : 'lazy'} />{p.antes && p.desde && <em>-{Math.round((1 - p.desde / p.antes) * 100)} %</em>}</span>
      <span className="destacado-pie"><b>{p.nombre}</b><span>{p.cotizar || p.desde === null ? 'Cotizar' : <>{p.varios && 'Desde '}<strong>{usd(p.desde)}</strong>{p.antes && <s>{usd(p.antes)}</s>}</>}</span></span></Link>)}</Fila></section>}
    <section className="portada"><div className="titulo"><h2>¿Qué deporte de mar practicas?</h2><Link href="/barco">Ver todos</Link></div><Fila nombre="¿Qué deporte de mar practicas?" clase="fila-barcos" sola>{cat.barcos.map(b => <TarjetaBarco key={b.slug} b={b} />)}</Fila></section>
    <section className="portada"><div className="titulo"><h2>Búsqueda por marca</h2><Link href="/marca">Ver todas</Link></div><Fila nombre="Búsqueda por marca" clase="fila-marcas">{marcasDe(ps).filter(m => m.logo).map(m => <TarjetaMarca key={m.slug} m={m} />)}</Fila></section>
    <section className="portada"><div className="titulo"><h2>Reseñas de nuestros clientes</h2><Link href="/resenas">Ver las {cat.resenas.length}</Link></div>
      <Fila nombre="Reseñas" clase="opiniones">{resenas.map(r => <blockquote key={r.id}><p>{r.texto}</p><Estrellas n={r.estrellas} /><footer>{r.nombre}</footer></blockquote>)}</Fila></section>
    {sec && <Link href={sec.enlace} className="portada secundario"><picture>{sec.imagen_movil && <source media="(max-width:700px)" srcSet={foto(sec.imagen_movil)} />}<img src={foto(sec.imagen)} alt={sec.titulo || 'Ver ofertas'} loading="lazy" /></picture></Link>}
    <section className="portada"><div className="titulo"><h2>Novedades</h2><Link href="/productos?orden=nuevo">Ver más</Link></div><Fila nombre="Novedades" clase="novedades">{nuevos.map(p => <Tarjeta key={p.id} p={p} />)}</Fila></section>
    {ig.length > 0 && <Instagram perfil={cat.ajustes.instagram} posts={ordenarPosts(ig.map(b => ({ id: b.id, titulo: b.titulo, enlace: b.enlace, imagen: foto(b.imagen), video: b.video })), semanaDe(Date.now()))} />}
    {historia && <section className="portada historia"><div><h2>{historia.titulo}</h2><p>{historia.contenido.replace(/\s+/g, ' ').slice(0, 170).replace(/\s\S*$/, '')}…</p><Link className="boton claro" href={`/blog/${historia.slug}`}>Conoce al equipo</Link></div><img src={foto(historia.imagen)} alt="El equipo de Sailing Point" loading="lazy" /></section>}
  </>
}
