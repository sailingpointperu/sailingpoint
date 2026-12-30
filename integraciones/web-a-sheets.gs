/**
 * De la web hacia los Sheets. PREPARADO, SIN INSTALAR: se usa recién cuando la web nueva reemplace a Tiendada.
 * Escribe solo en dos pestañas propias, «Web - Pedidos» y «Web - Stock», del libro que se indique. No toca las demás.
 * Va en el mismo proyecto que conexion-web.gs: usa su WEB y su propiedad WEB_CLAVE.
 * Mientras la web esté en prueba, la base se niega a entregar datos.
 */
var DESTINO = ''; // id del libro que recibirá las dos pestañas
var COL_PEDIDOS_ = ['ID Pedido','Fecha del pedido','Estado','Subtotal','Descuento cupón','Descuento promo','Costo de envío','Total','Monto recibido','ID Producto','Producto','Variante','SKU','Cantidad','Precio unitario','Método de pago','Método de entrega','Nombre','Apellido','Documento','Teléfono','Dirección','Correo','Departamento','Provincia','Distrito'];
var COL_STOCK_ = ['productId','variantId','Código','Producto','Precio','Oferta','Stock','Visible'];
/** Un texto que empieza con = + - @ se guardaría como fórmula: se deja como texto. */
function celda_(v) { return v === null || v === undefined ? '' : typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; }
function matriz_(cols, filas) { return [cols].concat(filas.map(function (f) { return cols.map(function (c) { return celda_(f[c]); }); })); }
function pedirWeb_(tipo, desde) {
  var clave = (PropertiesService.getScriptProperties().getProperty('WEB_CLAVE') || '').trim(); if (!clave || !WEB.url) throw new Error('Falta completar la conexión.');
  var r = UrlFetchApp.fetch(WEB.url + '/rest/v1/rpc/exportar_a_hojas', { method: 'post', contentType: 'application/json', headers: { apikey: WEB.publica }, muteHttpExceptions: true, payload: JSON.stringify({ p_clave: clave, p_tipo: tipo, p_desde: desde || null }) });
  if (r.getResponseCode() >= 300) throw new Error(tipo + ': ' + r.getContentText().slice(0, 300)); return JSON.parse(r.getContentText());
}
/** Primero se reciben los datos completos y recién después se reemplaza la pestaña: si algo falla, queda lo anterior. */
function escribirWeb_(nombre, cols, filas) {
  var l = SpreadsheetApp.openById(DESTINO), s = l.getSheetByName(nombre) || l.insertSheet(nombre), m = matriz_(cols, filas);
  if (m.length < 2) return; s.clearContents(); s.getRange(1, 1, m.length, cols.length).setValues(m); s.setFrozenRows(1);
}
function traerDeWeb() { var p = pedirWeb_('pedidos', '2027-01-01'), k = pedirWeb_('stock'); escribirWeb_('Web - Pedidos', COL_PEDIDOS_, p); escribirWeb_('Web - Stock', COL_STOCK_, k); }
