// Recorrido completo contra la base LOCAL. Uso: node --env-file=.env.test.local tests/e2e/flujo.mjs [carpeta de capturas]
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createClient } from '@supabase/supabase-js'
const { chromium } = createRequire('/')('playwright')
const W = 'http://localhost:3100', DIR = process.argv[2], DB = 'http://127.0.0.1:54321'
const adm = createClient(DB, process.env.LOCAL_SECRETA, { auth: { persistSession: false } })
const correo = 'equipo@prueba.test', clave = 'clave-de-prueba-1'
const { data: u, error: eu } = await adm.auth.admin.createUser({ email: correo, password: clave, email_confirm: true })
if (!eu) assert.ifError((await adm.from('equipo').insert({ user_id: u.user.id, correo, nombre: 'Prueba', rol: 'admin' })).error)
const b = await chromium.launch(), fallas = [], ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage()
const oye = x => { x.on('console', m => m.type() === 'error' && fallas.push(m.text().slice(0, 300))); x.on('pageerror', e => fallas.push('PE ' + e.message.slice(0, 300))) }; oye(p)
const foto = async (n, x = p) => { if (DIR) await x.screenshot({ path: `${DIR}/${n}.png`, fullPage: true }) }, ok = t => console.log('✓', t)
const stock = async id => (await adm.from('inventario').select('stock').eq('variante_id', id).single()).data.stock
const { data: vs } = await adm.from('variantes').select('id,precio,oferta,productos!variantes_producto_id_fkey!inner(id,slug,nombre,opciones,cotizar),inventario!inner(stock)').eq('productos.cotizar', false).gt('inventario.stock', 8).gt('precio', 20).lt('precio', 60)
const v = vs.find(x => !x.productos.opciones.length), otra = vs.find(x => !x.productos.opciones.length && x.id !== v.id), con = vs.find(x => vs.some(y => y.id !== x.id && y.productos.id === x.productos.id)), s0 = await stock(v.id)
console.log('producto con opciones:', con.productos.slug)

await p.goto(`${W}/producto/${con.productos.slug}`); await p.click('text=Agregar al carrito'); await p.waitForSelector('.opcion.falta'); ok('pide elegir la opción antes de agregar')
await p.goto(`${W}/producto/${v.productos.slug}`); await p.click('text=Agregar al carrito'); await p.waitForSelector('.agregado'); await p.click('.agregado >> text=Pagar'); await p.waitForURL('**/pagar')
await p.click('.resumen button.ancho'); assert.ok(await p.locator('.campo .error').count() >= 3); ok('valida los datos')
await p.fill('[name=nombre]', 'Ana Prueba'); await p.fill('[name=celular]', '999888777'); await p.fill('[name=correo]', 'ana@prueba.test')
await p.click('text=Envío a domicilio'); await p.selectOption('[name=distrito]', 'Miraflores'); await p.fill('[name=direccion]', 'Calle Falsa 123')
const pr = Number(v.oferta ?? v.precio), tot = (pr + 4.5).toFixed(2); await p.waitForFunction(t => document.querySelector('dd.total').textContent.includes(t), tot); await foto('pagar'); ok('suma el envío de Miraflores')
await p.click('.resumen button.ancho'); await p.waitForURL('**/pedido/*'); assert.equal(await stock(v.id), s0); await foto('pedido-pendiente')
await p.click('text=Pago rechazado'); await p.waitForSelector('text=No se cobró nada'); assert.equal(await stock(v.id), s0); ok('pago rechazado no descuenta stock')
await p.click('text=Pago aprobado'); await p.waitForSelector('text=¡Gracias por tu compra!'); assert.equal(await stock(v.id), s0 - 1); await foto('pedido-pagado'); ok('pago aprobado descuenta una unidad')
await p.fill('textarea', 'Todo bien, prueba'); await p.click('text=Enviar reseña'); await p.waitForSelector('text=Gracias por tu reseña'); const token = p.url().split('/').pop()
await p.click('text=Comprar de nuevo'); await p.waitForURL('**/carrito'); assert.equal(await p.locator('.lineas li').count(), 1); ok('recompra en un toque')
await p.goto(W + '/cuenta'); await p.waitForSelector('.pedido-mini'); await foto('cuenta'); ok('muestra mis pedidos sin contraseña')
await p.goto(W + '/buscar?q=obtimist+orsa'); assert.ok(await p.locator('.tarjeta').count() > 0); ok('busca con errores')
await p.click('.asis'); await p.click('text=¿Cuánto cuesta el envío a Miraflores?'); await p.waitForSelector('.asistente .burbuja'); await foto('asistente'); ok('asistente responde sin clave')

const q = await ctx.newPage(); oye(q); q.on('dialog', d => d.accept()); q.setDefaultTimeout(12000)
await q.goto(W + '/panel'); await q.waitForURL('**/panel/entrar'); ok('panel cerrado sin cuenta')
const csv0 = await ctx.request.get(W + '/panel/reportes/csv?desde=2026-01-01&hasta=2027-12-31'); assert.ok(!(await csv0.text()).includes('ana@prueba.test')); ok('el reporte no se baja sin cuenta')
await q.fill('[name=correo]', correo); await q.fill('[name=clave]', 'mala'); await q.click('button.azul'); await q.waitForSelector('.error'); await q.fill('[name=clave]', clave); await q.click('button.azul'); await q.waitForSelector('.cifras'); await foto('panel-inicio', q); ok('entra el equipo')
for (const r of ['pedidos', 'productos', 'stock', 'clientes', 'comprobantes', 'cupones', 'banners', 'resenas', 'reportes', 'busquedas', 'ajustes', 'productos/masivo']) { const x = await q.goto(`${W}/panel/${r}`, { waitUntil: 'networkidle' }); assert.equal(x.status(), 200, r); await foto('panel-' + r.replace('/', '-'), q) } ok('abren todas las pantallas')
await q.goto(W + '/panel/pedidos?q=ana'); await q.click('.tabla a >> nth=0'); await q.waitForSelector('text=Marcar en ruta'); await foto('panel-pedido', q); await q.click('text=Marcar en ruta'); await q.waitForSelector('.estado.en_ruta'); await q.click('text=Cancelar pedido'); await q.waitForSelector('.estado.cancelado'); assert.equal(await stock(v.id), s0); ok('en ruta, cancelar y devolver stock')
await q.goto(W + '/panel/pedidos/nuevo'); await q.fill('.elegir input', otra.productos.nombre); await q.click('.elegir .lista button >> nth=0'); await q.click('text=+ Línea libre'); await q.fill('[aria-label=Descripción]', 'Reparación de vela'); await q.fill('[aria-label="Precio US$"]', '25')
await q.fill('[name=nombre]', 'Luis Prueba'); await q.fill('[name=celular]', '987654321'); await q.fill('[name=correo]', 'luis@prueba.test'); await q.fill('[name=orden_sp]', 'SP-PRUEBA'); await q.check('text=Ya está pagado'); await foto('panel-venta', q); await q.click('text=Crear pedido'); await q.waitForSelector('.estado.pagado'); await q.waitForSelector('text=Reparación de vela'); ok('venta manual con línea libre y orden SP')
const rep = await ctx.request.get(W + '/panel/reportes/csv?desde=2026-01-01&hasta=2027-12-31'), csv = await rep.text(); assert.equal(csv.split('\r\n')[0].replace('\ufeff', '').split(',').length, 26); assert.ok(csv.includes('luis@prueba.test')); ok('reporte con 26 columnas')
await q.goto(W + '/panel/productos/masivo'); await q.fill('[aria-label=Buscar]', otra.productos.nombre); const cel = q.locator('td input').first(); await cel.fill('0.5'); const of = q.locator('td input').nth(1); await of.fill('0.9'); await q.waitForSelector('text=valor no válido'); await of.fill(''); await cel.fill('33.5'); await q.click('text=Guardar cambios'); await q.waitForSelector('text=Guardado: 1'); assert.equal(Number((await adm.from('variantes').select('precio').eq('id', otra.id).single()).data.precio), 33.5); ok('edición masiva: rechaza una oferta mayor y guarda el precio')
await p.goto(`${W}/producto/${otra.productos.slug}`); for (let i = 0; i < 8 && !(await p.innerText('.precio-grande')).includes('33.50'); i++) { await p.waitForTimeout(400); await p.reload() } assert.ok((await p.innerText('.precio-grande')).includes('33.50')); ok('el precio nuevo sale en la tienda')
await q.goto(W + '/panel/productos/nuevo'); await q.getByLabel('Nombre', { exact: true }).fill('Gorro de prueba ñ'); await q.locator('label', { hasText: /^Categoría/ }).locator('select').selectOption('ropa'); await q.click('text=+ Opción'); await q.fill('[aria-label="Nombre de la opción"]', 'Talla'); await q.click('text=+ Valor'); await q.fill('[aria-label=Valor]', 'S'); await q.click('text=+ Valor'); await q.locator('[aria-label=Valor]').nth(1).fill('M'); await q.click('text=Actualizar variantes')
await q.fill('[aria-label="precio de S"]', '10'); await q.fill('[aria-label="precio de M"]', '12'); await q.fill('[aria-label="stock de M"]', '3'); await q.click('.cab button.azul'); await q.waitForURL(/productos\/SP-/); await q.waitForSelector('text=Ver en la tienda'); await foto('panel-producto', q)
await p.goto(W + '/producto/gorro-de-prueba-n'); await p.waitForSelector('text=Gorro de prueba ñ'); assert.equal(await p.locator('.talla.sin').count(), 1); ok('producto nuevo con tallas y stock por talla')
await q.goto(W + '/panel/resenas?ver=pendientes'); await q.click('.tabla button:has-text("Aprobar")'); await q.waitForSelector('text=No hay reseñas aquí'); await p.goto(W + '/resenas'); assert.ok((await p.innerText('main')).includes('Todo bien, prueba')); ok('la reseña sale solo después de aprobarla')
await q.goto(W + '/panel/ajustes'); await q.fill('[name=p_nombre]', 'Persona'); await q.fill('[name=p_correo]', 'persona@prueba.test'); await q.click('text=Crear invitación'); await q.waitForSelector('text=Código para entrar'); ok('crea una invitación')
const m = await b.newContext({ viewport: { width: 390, height: 844 } }), c = await m.newPage(); oye(c); for (const [r, n] of [['/', 'm-inicio'], ['/producto/' + con.productos.slug, 'm-ficha'], ['/productos', 'm-lista']]) { await c.goto(W + r, { waitUntil: 'networkidle' }); assert.ok(await c.evaluate(() => document.documentElement.scrollWidth <= innerWidth), r); await foto(n, c) }
await c.click('text=Filtrar'); await c.click('text=Solo en stock'); await c.click('.filtros-cab .boton'); assert.ok(c.url().includes('stock=1')); ok('celular sin desborde y con filtros')
assert.ok(token); console.log(fallas.length ? 'ERRORES DEL NAVEGADOR:\n' + [...new Set(fallas)].join('\n') : 'sin errores de navegador'); await b.close(); process.exit(fallas.length ? 1 : 0)
