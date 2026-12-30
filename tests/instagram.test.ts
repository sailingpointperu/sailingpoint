import { expect, test } from 'vitest'
import { ordenarPosts, type Post } from '../src/lib/instagram'
const p = (id: number, t: 'video' | 'reel' | 'p'): Post => ({ id, titulo: '', enlace: `https://www.instagram.com/${t === 'p' ? 'p' : 'reel'}/${id}/`, imagen: '', video: t === 'video' ? '/v.mp4' : null })
const l = [p(1, 'video'), p(2, 'reel'), p(3, 'reel'), p(4, 'reel'), p(5, 'p'), p(6, 'p')]
test('empieza un video y se alternan los más vistos con productos', () => expect(ordenarPosts(l, 0).map(x => x.id)).toEqual([1, 5, 2, 6, 3, 4]))
test('cada semana cambia el orden sin perder ni repetir publicaciones', () => { const b = ordenarPosts(l, 1).map(x => x.id); expect(b[0]).toBe(1); expect(b).not.toEqual(ordenarPosts(l, 0).map(x => x.id)); expect([...b].sort()).toEqual([1, 2, 3, 4, 5, 6]) })
test('sin publicaciones no falla', () => expect(ordenarPosts([], 7)).toEqual([]))
test('los tres videos más vistos siguen adelante todas las semanas', () => { const m = [p(1, 'video'), ...[2, 3, 4, 5, 6, 7].map(i => p(i, 'reel'))]; for (let s = 0; s < 6; s++) expect(ordenarPosts(m, s).slice(1, 4).map(x => x.id).sort()).toEqual([2, 3, 4]) })
