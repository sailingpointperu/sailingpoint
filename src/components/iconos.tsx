export const I = ({ d, t = 20, lleno = false }: { d: string; t?: number; lleno?: boolean }) => <svg width={t} height={t} viewBox="0 0 24 24" fill={lleno ? 'currentColor' : 'none'} stroke={lleno ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
export const Lupa = ({ t = 20 }: { t?: number }) => <I t={t} d="M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM21 21l-5-5" />
export const Bolsa = () => <I t={24} d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.2L20.5 8H6M9.5 20.5h.01M17 20.5h.01" />
export const Persona = () => <I t={23} d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20.5c.8-3.6 4-5.5 8-5.5s7.200 1.900 8 5.500" />
export const Izq = () => <I d="m15 5-7 7 7 7" />
export const Der = () => <I d="m9 5 7 7-7 7" />
export const Barras = () => <I t={26} d="M3.500 6.500h17M3.500 12h17M3.500 17.500h17" />
export const Equis = ({ t = 20 }: { t?: number }) => <I t={t} d="M6 6l12 12M18 6 6 18" />
export const Chispa = () => <I t={22} d="M12 3l1.900 5.600L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900zM19 16v5M16.500 18.500h5" />
export const Wsp = ({ t = 30 }: { t?: number }) => <I t={t} lleno d="M12 2a10 10 0 0 0-8.600 15.100L2 22l5-1.300A10 10 0 1 0 12 2Zm0 18.200c-1.500 0-3-.4-4.200-1.200l-.3-.2-3 .8.8-2.900-.2-.3A8.200 8.200 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.200-.3.200-.5.100a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.300-.4.700-1.300.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300 3 3 0 0 0-.9 2.200c0 1.300.9 2.500 1.100 2.700.1.200 1.900 2.900 4.500 4 1.700.7 2.300.8 3.200.6.500-.1 1.500-.6 1.700-1.200.2-.6.200-1.100.200-1.200-.1-.1-.3-.2-.5-.3Z" />
export const Estrellas = ({ n = 5 }: { n?: number }) => <span className="estrellas" role="img" aria-label={`${n} de 5 estrellas`}>{[1, 2, 3, 4, 5].map(i => <svg key={i} width="18" height="18" viewBox="0 0 24 24" fill={i <= Math.round(n) ? '#ffbe3d' : '#d9e1e4'} aria-hidden="true"><path d="m12 2 3 6.600 7 .8-5.200 4.800 1.500 7L12 17.600 5.700 21.200l1.500-7L2 9.400l7-.8z" /></svg>)}</span>
export const Pausa = () => <I d="M9 6v12M15 6v12" />
export const Seguir = () => <I d="M8 5.500v13l10.500-6.500z" />
export const LogoInstagram = () => <I t={28} d="M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM17.200 6.800h.01" />
