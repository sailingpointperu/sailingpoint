# Web nueva de Sailing Point: diseño aprobado (29/12/2026)

## Contexto
Tiendada vence en marzo de 2027 y limita las ventas: pide demasiados datos, tiene pocos medios de pago y casi no permite subcategorías. La web nueva será la oficial. Debe facilitar encontrar, comprar y recomprar, y darle al equipo un solo panel de trabajo.

**Decidido (29/12/2026):** web propia, sin comisión de plataforma. Panel por etapas. Dominio por decidir.
- El panel debe ser lo más parecido posible al de Tiendada, sumando solo lo nuevo.
- La tienda conserva el orden de la web actual: carrusel automático con las mismas imágenes, categorías arriba una al lado de otra, información al final y reseñas con estrellas arriba.
- Se migran **todas** las reseñas.
- Claude construye de corrido, sin pedir autorización en cada paso, para probar la web en estos días.

**Punto de partida**
- El repositorio está vacío. Supabase no tiene proyectos y Vercel está en plan gratuito, que no permite uso comercial.
- La tienda actual tiene 349 productos visibles y 754 variantes; 116 productos están sin stock y 17 muestran un texto en lugar de precio.
- Las categorías actuales son planas y mezclan tipo, marca y embarcación. Por eso cuesta encontrar repuestos.

## 1. Cómo se verá la tienda
Mismo logo, petróleo `#1f5866`, blanco, Poppins e Inter, y banners grandes como hoy. Pensada primero para celular.

```
                         [logo]              [ Buscar... ]        [cuenta] [carrito]
Ropa | Chalecos | Velas | Cabos | Poleas | Repuestos | Botes | Por barco     ★★★★★ 5/5 Ver reseñas
-------------------------------------------------------------------------------
Carrusel que cambia solo: las mismas imágenes, textos y enlaces de hoy
Productos destacados (los mismos de hoy)
Categorías con foto · ¿Qué navegas? [Optimist] [ILCA] [Sunfish] · Ofertas
Reseñas de clientes
Final: nosotros · preguntas · envíos y pagos · cambios · términos · reclamos
                                                       [Asistente]  [WhatsApp]
```

**Reseñas:** se copian todas con su nombre, texto, estrellas y fecha originales, sin editarlas. El promedio se calcula con las reseñas reales. Las nuevas solo pueden dejarlas compradores.

**Dos caminos cruzados: barco y tipo de producto.** Un producto puede servir a varios barcos sin duplicarse.

| Categoría | Subcategorías propuestas (salen del catálogo real) |
|---|---|
| Ropa | Licras y UV · Neopreno · Casacas y abrigo · Pantalones y shorts · Polos · Gorros y viseras · Guantes, botas y medias |
| Chalecos | Vela · Kite · Cubrechaleco |
| Velas | Optimist · ILCA 4, 6 y 7 · Sunfish · Snipe y J24 · Battens · Números y lanitas |
| Palos y botavaras | Juegos Optimist · Mástil y bases ILCA · Botavaras · Tapas y topes · Sistema de pico |
| Timón y orza | Palas y cabezas · Cañas y extensiones · Orzas · Herrajes · Fundas |
| Cabos | Escotas · Líneas de control · Puños y Vectran · Dyneema · Elásticos |
| Poleas y herrajes | Poleas · Ratchets · Mordazas · Ganchos y puentes |
| Casco y cubierta | Bandas/cinchas · Fundas · Flotadores · Achicadores y bailers · Carritos |
| Accesorios | Veletas · Relojes · Silbatos y seguridad · Boyas · Entrenamiento y regalos |
| Maletines · Botes · Segunda mano · Ofertas | Botes: "Cotizar", nunca precio |

- **Filtros:** barco, talla, color, marca, precio, en stock, homologado o no homologado.
- **Ficha:** fotos grandes por color, talla, "sirve para", complementos, reseñas y WhatsApp con el producto ya escrito. Los cabos se venden por metro, eligiendo el largo.
- **Sin stock:** "Avísame cuando llegue" o "Pedir a pedido".

**Recompra:** entrar con un código al correo, sin contraseña. "Comprar de nuevo" en un toque, datos guardados y seguimiento del pedido. La compra como invitado siempre está disponible.

## 2. Buscador y asistente IA
**Buscador:** resultados al escribir, con foto y precio. Tolera errores ("obtimist", "ratchett"), entiende sinónimos (laser = ILCA, cinchas = bandas = lingas, caña = extensión según contexto) y nunca termina en vacío: muestra "Quizá buscas…" y productos similares. Las búsquedas sin resultado quedan en el panel para mejorar los sinónimos.

**Asistente (Claude):** recomienda productos reales, arma el carrito, responde sobre tallas, envíos y cambios, y ayuda con el estado de un pedido tras verificar el correo.
- Sabe lo público: catálogo, compatibilidades, guías, envíos y preguntas frecuentes. **No tendrá acceso** a la wiki completa: contiene costos, márgenes, precio socio y datos de clientes que alguien podría sacarle.
- Precio y disponibilidad se consultan en vivo. No da códigos ni stock exacto y no inventa.
- Reclamos, pedidos especiales y compras grandes pasan al equipo por WhatsApp con un resumen.
- Límite de uso por visitante y tope mensual de gasto. Si se cae, el buscador sigue funcionando.

## 3. Pago y comprobantes
Se reutilizan el recorrido y las reglas del [prototipo de pago](https://claude.ai/artifact/D7vPeAMkHBtDKPoriBwUBL):
1. **Contacto:** nombre, celular y correo.
2. **Entrega:** recojo gratis, o distrito y dirección. Tarifas de US$ 4.50, 6 y 9, y envío gratis desde US$ 150 en la zona 1. Otros destinos se coordinan por WhatsApp.
3. **Comprobante:** boleta (documento solo sobre S/ 700 o si lo pide) o factura con RUC y razón social.
4. **Pago:** tarjeta, Yape, Plin/QR, Apple Pay si la pasarela lo habilita, transferencia, y link de pago generado desde el panel.

- Precio y cobro en dólares; soles de referencia con tipo de cambio diario.
- Se empieza con Izipay, que ya usan. El código queda preparado para sumar Mercado Pago sin rehacer el pago.
- La tarjeta va directo a la pasarela. Un pedido se marca pagado solo con la confirmación firmada de la pasarela, nunca porque el cliente volvió a la web.
- Con el pago confirmado, la boleta o factura se emite por un proveedor autorizado por SUNAT (candidato: Nubefact) y llega por correo. Si SUNAT falla, se reintenta y el panel avisa. Devolución = nota de crédito.
- Serie de comprobantes distinta de la de Tiendada, por confirmar con el contador.
- También van Libro de Reclamaciones, términos, privacidad y consentimiento de publicidad separado de la compra.

## 4. Stock
- **Un solo stock** por variante, con historial de cada movimiento: venta, ingreso de importación, ajuste o devolución.
- Se separa al confirmar el pago, o manualmente si el cliente lo pide, sin vencimiento.
- Antes de cobrar se vuelve a revisar el stock. Si dos personas pagan la última unidad a la vez, el segundo pedido queda en alerta para resolverlo; no se vende en silencio.
- Los kits descuentan sus componentes al instante. Reemplaza la tarea nocturna actual.
- Mercado Libre y otros canales descontarán del mismo stock en una etapa posterior.

## 5. Panel del equipo
**Regla: mismos nombres, mismo orden de menú, mismas columnas y mismos estados que Tiendada** (por ejemplo Pagado, En ruta, Entregado). Lo nuevo va aparte y marcado como nuevo, para que Renzo, Cate y Sergio no tengan que aprender otra herramienta. Desde esta sesión no se puede entrar a su panel; la primera versión usa lo que ya se conoce (wiki, exportaciones y ayuda pública) y se ajusta con capturas.

```
Hoy: por cobrar · por preparar · en ruta · poco stock · alertas SUNAT
Pedidos | Productos | Stock | Clientes | Comprobantes | Campañas | Reportes
                                     Etapa 2: Órdenes a pedido | Cotizaciones
```

| Etapa | Incluye | Mientras tanto |
|---|---|---|
| **1. Lanzamiento** | Pedidos (también manuales de WhatsApp), productos, precios en bloque, stock, clientes, comprobantes, banners, ofertas, exportar a Excel | Cotizador, órdenes y CRM siguen en Sheets |
| **2. Órdenes a pedido** | Estados SP, adelantos y saldos, proveedor, ETA, entrega parcial, aviso al cliente con confirmación | La hoja sigue mandando hasta probar en paralelo |
| **3. Cotizaciones** | Productos de web y de proveedor, PDF, borrador de correo, convertir cotización en orden o venta | El cotizador sigue activo hasta que coincidan los cálculos |

**Conviene que siga fuera:** Esquema Oficial, cuentas internas, contabilidad de Cate, costeos de importación y Trello.

**Accesos:** cada persona con su usuario y verificación en dos pasos. Costos y márgenes solo para quien se autorice. Queda registro de cambios de precio, stock y pedidos.

## 6. Base técnica
- **Next.js + TypeScript** en Vercel, **Supabase** (Postgres, accesos y fotos) y **API de Claude**.
- Búsqueda en Postgres: texto en español, similitud para errores y tabla de sinónimos. No hace falta un buscador de pago para este catálogo.
- Ambientes separados de prueba y producción. Las claves quedan fuera del repositorio.
- Reglas de acceso en todas las tablas; los costos van en tablas que la web pública no puede leer.

Estructura prevista en `sailingpointperu/sailingpoint`:
- `docs/superpowers/specs/2026-12-29-web-nueva-design.md`: este diseño
- `supabase/migrations/`: productos, variantes, barcos, categorías, stock, pedidos, pagos y comprobantes
- `src/app/(tienda)/`, `src/app/panel/`, `src/app/api/`: tienda, panel y confirmaciones de pago
- `src/lib/{pagos,comprobantes,stock,envios,busqueda,asistente}/`: reglas de negocio con pruebas
- `scripts/migracion/`: importador repetible

**Costos fijos aproximados**

| Concepto | Costo | Estado |
|---|---|---|
| Vercel Pro | US$ 20/mes por usuario que despliega | [Publicado](https://vercel.com/pricing) |
| Supabase Pro, con copias diarias | desde US$ 25/mes | [Publicado](https://supabase.com/pricing) |
| Comprobantes | aprox. S/ 700/año | [Fuente secundaria](https://kom.pe/sistema-de-facturacion-electronica-para-mype-opciones-y-precios/); pedir cotización |
| IA, correos y dominio | según uso | Medir en la prueba |
| Pasarela | comisión por venta | Pedir la tarifa de Sailing Point a Izipay |

Solo servidor y base suman unos US$ 540 al año. **No necesariamente será más barato que Tiendada**; el beneficio es vender mejor, controlar el pago y unir el trabajo.

## 7. Migración
1. **Copia de seguridad** de productos, fotos, reseñas, textos, banners y pedidos de Tiendada.
2. **Fuentes:** la API pública de la tienda para lo visible y vigente; "Maestro web" actualizado para descripciones, códigos y fotos; Drive › Media productos para imágenes. Si difieren, manda el precio de Tiendada.
3. **Importador repetible** por código, sin duplicar. Primero carga a prueba. Las carpetas originales no se tocan.
4. **Clasificar** barco, tipo y subcategoría. Claude propone y lo dudoso va a una lista corta para que ustedes lo confirmen.
5. **Excluir** Suunto y Fia. Los productos ocultos llegan ocultos.
6. **Informe de diferencias:** cantidad, precios, ofertas, variantes, fotos y stock. No se lanza con diferencias sin explicar.
7. **Clientes e historial** desde el CRM y la hoja de pedidos, sin asumir consentimiento de publicidad.
8. **Corte:** congelar cambios en Tiendada por unas horas, última carga de stock y pedidos, y abrir la web nueva.

El enlace `tiendada.com` se perderá, así que hay que cambiarlo en Instagram, Google, Buffer y correos mientras Tiendada siga activa. También hay que reconectar las tareas que hoy leen Tiendada: stock y ventas del mes, CRM, precios del cotizador, llegada de importaciones y campañas.

## 8. Orden de trabajo: construir ahora, probar en estos días

Todo seguido, sin esperar entre pasos:
1. **Base:** diseño en el repositorio, decisiones en la wiki, proyecto y tablas.
2. **Migración a prueba:** productos, variantes, fotos, banners, textos y todas las reseñas.
3. **Tienda:** portada, categorías, filtros, buscador, ficha, carrito, pago simulado, cuenta y recompra.
4. **Panel:** pedidos, productos, stock, clientes, comprobantes, reseñas y banners, al estilo Tiendada.
5. **Asistente IA** y conexiones de Izipay y comprobantes, listos para recibir las claves.
6. **Pruebas y enlace privado** para Renzo, Cate y Sergio.

**Después:** correcciones de ustedes → pagos y comprobantes reales → compras reales pequeñas → lanzamiento, apenas todo pase las pruebas y no más tarde que el vencimiento de Tiendada. Luego órdenes a pedido, cotizaciones, Mercado Libre, Instagram, WhatsApp y clases.

**Qué hago sin preguntar:** código, planes gratuitos de Supabase y Vercel para la prueba privada, migración a prueba, wiki y subida a la rama de trabajo `claude/relaxed-archimedes-25heqj`.

**Qué no hago sin su OK:** contratar o pagar, comprar el dominio, cobrar o emitir comprobantes reales, abrir la web al público, escribir a clientes o proveedores, cambiar algo en Tiendada o en los Sheets, y borrar archivos.

La prueba mostrará un aviso de que no vende de verdad y no saldrá en Google. Los datos personales de clientes no se cargan en la prueba; se usan clientes ficticios.

## 9. Lo que necesitamos de ustedes
Nada de esto frena la primera versión de prueba.

| Qué | Qué bloquea |
|---|---|
| Capturas del panel de Tiendada: menú, pedidos, detalle de pedido, productos y editor masivo | Que el panel quede igual |
| Clave de la API de Claude | Que el asistente responda de verdad |
| Izipay: tarifas, credenciales de prueba, y si Yape, Plin y Apple Pay aceptan dólares en web propia | Pagos reales |
| Contador: factura sin dirección, serie nueva y proveedor de comprobantes | Boletas y facturas reales |
| Número correcto de Yape: la web dice 966 629 455 y la wiki 962 007 830 | Instrucciones de Yape |
| Dominio a nombre de Sailing Point SAC, planes de pago y fecha exacta de vencimiento de Tiendada | Lanzamiento |

Si Izipay no permite Yape en dólares, propongo mantener "Yapear dólares" con confirmación manual al inicio, en lugar de cambiar el cobro a soles.

## 10. Cómo se comprueba
- **Automático:** tarifas por distrito, envío gratis, límite de S/ 700, RUC, ofertas, kits y stock con dos compras simultáneas.
- **Pago:** aprobado, rechazado, abandonado, confirmación duplicada o tardía y devolución. Un pago nunca crea dos pedidos ni dos comprobantes.
- **SUNAT:** boleta con y sin documento, factura, nota de crédito y caída del servicio, todo primero en prueba.
- **Buscador:** lista de unas 50 búsquedas reales con errores y sinónimos; el producto esperado debe salir entre los primeros resultados.
- **Asistente:** intentos de sacarle costos, códigos, stock o datos de otros clientes; no debe revelar nada.
- **Migración:** informe sin diferencias y revisión manual de una muestra por categoría.
- **Uso:** Renzo, Cate y Sergio completan en celular una compra, una recompra y un pedido manual sin ayuda.
- **Respaldo:** restaurar una copia de la base antes de lanzar.
