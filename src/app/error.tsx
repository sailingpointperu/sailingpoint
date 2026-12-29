'use client'
export default function Falla({ reset }: { reset: () => void }) { return <div className="vacio pantalla"><h1>Algo falló</h1><p>Vuelve a intentarlo. Si sigue igual, escríbenos por WhatsApp.</p><button className="boton" onClick={reset}>Reintentar</button></div> }
