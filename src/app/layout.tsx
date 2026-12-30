import type { Metadata, Viewport } from 'next'
import { Inter, Poppins } from 'next/font/google'
import { ABIERTA, WEB } from '@/lib/web'
import './estilos.css'
const inter = Inter({ subsets: ['latin'], variable: '--inter' })
const poppins = Poppins({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--poppins' })
export const metadata: Metadata = {
  metadataBase: new URL(WEB),
  title: { default: 'Sailing Point | Tienda de vela ligera en Perú', template: '%s | Sailing Point' },
  description: 'Ropa, velas, cabos, poleas y repuestos para Optimist, ILCA, Sunfish y más. Envíos en Lima y a todo el Perú.',
  robots: ABIERTA ? undefined : { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: '#1f5866' }
export default function Raiz({ children }: { children: React.ReactNode }) { return <html lang="es-PE" className={`${inter.variable} ${poppins.variable}`}><body>{children}</body></html> }
