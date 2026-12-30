export type Post = { id: number; titulo: string; enlace: string; imagen: string; video: string | null }
/** Cambia el orden de a tres, para que los más vistos sigan siempre entre los primeros. */
const girar = <T,>(l: T[], k: number): T[] => l.length ? [...l.slice(0, 3).map((_, i, g) => l[(i + k) % g.length]), ...girar(l.slice(3), k)] : []
/** Primero un video que se reproduce aquí; luego se alternan los videos más vistos con publicaciones de productos. Cada semana cambia el orden. `posts` llega del más visto al menos visto. */
export function ordenarPosts(posts: Post[], semana: number): Post[] {
  const [primero, ...otros] = girar(posts.filter(p => p.video), semana), videos = [...otros, ...girar(posts.filter(p => !p.video && p.enlace.includes('/reel/')), semana)], productos = girar(posts.filter(p => !p.video && !p.enlace.includes('/reel/')), semana)
  const l = primero ? [primero] : [], turno = primero ? 1 : 0; for (let i = 0; videos.length || productos.length; i++) { const x = (i + turno) % 2 ? productos.shift() ?? videos.shift() : videos.shift() ?? productos.shift(); l.push(x!) } return l
}
export const semanaDe = (d: number) => Math.floor(d / 604_800_000)
