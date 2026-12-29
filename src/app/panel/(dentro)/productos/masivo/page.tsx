import Masivo from '@/components/panel/Masivo'
import { equipo, todas } from '@/lib/panel'
export const metadata = { title: 'Editor masivo' }
export default async function P() { const { db } = await equipo(); return <><h1>Editor masivo</h1><Masivo filas={await todas(db)} /></> }
