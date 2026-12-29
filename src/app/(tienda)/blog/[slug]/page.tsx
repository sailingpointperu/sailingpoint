import { notFound } from 'next/navigation'
import Texto from '@/components/Texto'
import { foto } from '@/lib/reglas'
import datos from '../../../../../datos/catalogo.json'
type P = { params: Promise<{ slug: string }> }
export const generateStaticParams = () => datos.blog.map(({ slug }) => ({ slug }))
export default async function Nota({ params }: P) { const { slug } = await params, b = datos.blog.find(x => x.slug === slug); if (!b) notFound(); return <article className="contenedor pagina angosta"><h1>{b.titulo}</h1><p>{b.autor}</p><img src={foto(b.imagen)} alt="" /><Texto t={b.contenido} /></article> }
