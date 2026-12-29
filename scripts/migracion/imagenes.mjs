// Baja las fotos de Tiendada y guarda dos tamaños en webp. Salta las que ya existen.
// Uso: node scripts/migracion/imagenes.mjs <lista.json>
import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import sharp from 'sharp'
const ids = JSON.parse(readFileSync(process.argv[2]))
const cat = JSON.parse(readFileSync('datos/catalogo.json'))
const grandes = new Set(cat.banners.map(b => b.imagen))
const dir = 'public/media'; mkdirSync(dir, { recursive: true })
const cola = ids.filter(i => !existsSync(`${dir}/${i}-s.webp`)); let ok = 0; const mal = []
const uno = async id => {
  for (let n = 0; n < 4; n++) try {
    const r = await fetch(`https://sailingpointperu.tiendada.com/api/scrooge/file/${id}`, { signal: AbortSignal.timeout(40000) })
    if (!r.ok) throw new Error(r.status)
    const b = Buffer.from(await r.arrayBuffer())
    const w = grandes.has(id) ? 1920 : 1000
    await sharp(b).rotate().resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(`${dir}/${id}.webp`)
    await sharp(b).rotate().resize({ width: 420, height: 420, fit: 'inside', withoutEnlargement: true }).webp({ quality: 72 }).toFile(`${dir}/${id}-s.webp`)
    return ok++
  } catch (e) { if (n === 3) mal.push([id, String(e)]) }
}
await Promise.all(Array.from({ length: 12 }, async () => { while (cola.length) await uno(cola.pop()) }))
console.log(ok, 'bajadas', mal.length, 'con error', mal.slice(0, 5))
