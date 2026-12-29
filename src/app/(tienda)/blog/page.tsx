import Link from 'next/link'
import { foto } from '@/lib/reglas'
import datos from '../../../../datos/catalogo.json'
export const metadata = { title: 'Blog' }
export default function Blog() { return <div className="contenedor pagina"><h1>Blog</h1><div className="categorias">{datos.blog.map(b => <Link key={b.slug} href={`/blog/${b.slug}`}><img src={foto(b.imagen)} alt="" /><span>{b.titulo}<small>{b.autor}</small></span></Link>)}</div></div> }
