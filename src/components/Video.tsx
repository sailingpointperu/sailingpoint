'use client'
import { useState } from 'react'
/** YouTube solo se carga cuando la persona quiere ver el video. */
export default function Video({ id, nombre }: { id: string; nombre: string }) { const [ve, setVe] = useState(false)
  return ve ? <div className="video"><iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={`Video de ${nombre}`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /></div> : <button type="button" className="video" aria-label={`Ver video de ${nombre}`} onClick={() => setVe(true)}><img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" /><b aria-hidden="true">▶</b></button> }
