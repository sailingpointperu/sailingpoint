import { notFound } from 'next/navigation'
import Texto from '@/components/Texto'
import { getCatalogo } from '@/lib/db'
import { usd } from '@/lib/reglas'
import paginas from '../../../../../datos/paginas.json'
type P = { params: Promise<{ slug: string }> }
export const generateStaticParams = () => paginas.map(({ slug }) => ({ slug }))
export async function generateMetadata({ params }: P) { const { slug } = await params; return { title: paginas.find(p => p.slug === slug)?.titulo } }
export default async function Info({ params }: P) { const { slug } = await params, p = paginas.find(x => x.slug === slug); if (!p) notFound(); const { zonas } = await getCatalogo()
  const grupos = [...new Set(zonas.map(z => z.tarifa))].sort((a, b) => a - b)
  return <article className="contenedor pagina angosta"><h1>{p.titulo}</h1><Texto t={p.texto} />{slug === 'envios-y-pagos' && <><h2>Tarifas por distrito</h2><table><tbody>{grupos.map(g => { const zs = zonas.filter(z => z.tarifa === g); return <tr key={g}><th>{usd(g)}</th><td>{zs.map(z => z.distrito).join(', ')}{zs[0].gratisDesde && <b> · Gratis desde {usd(zs[0].gratisDesde)}</b>}</td></tr> })}<tr><th>Por calcular</th><td>Otros distritos y provincias: haces tu pedido sin pagar, calculamos el envío y te mandamos un enlace para pagar todo junto</td></tr></tbody></table></>}</article> }
