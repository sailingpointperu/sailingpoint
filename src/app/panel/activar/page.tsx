import Entrar from '@/components/panel/Entrar'
export default async function P({ searchParams }: { searchParams: Promise<{ correo?: string }> }) { return <Entrar nuevo correoInicial={String((await searchParams).correo ?? '')} /> }
