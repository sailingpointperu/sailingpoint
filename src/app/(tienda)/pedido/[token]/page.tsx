import { notFound } from 'next/navigation'
import PedidoVista from '@/components/PedidoVista'
import { getCatalogo, publico } from '@/lib/db'
export const metadata = { title: 'Tu pedido', robots: { index: false } }
export const dynamic = 'force-dynamic'
export default async function P({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params; if (!/^[0-9a-f-]{36}$/.test(token)) notFound()
  const [{ data }, cat] = await Promise.all([publico().rpc('ver_pedido', { p_token: token }), getCatalogo()]); if (!data) notFound()
  return <div className="contenedor pagina angosta"><PedidoVista p={data} ajustes={cat.ajustes as any} /></div>
}
