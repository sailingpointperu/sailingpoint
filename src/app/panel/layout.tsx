import type { Metadata } from 'next'
import './panel.css'
export const metadata: Metadata = { title: { default: 'Panel', template: '%s | Panel Sailing Point' }, robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'
export default function L({ children }: { children: React.ReactNode }) { return <div className="panel">{children}</div> }
