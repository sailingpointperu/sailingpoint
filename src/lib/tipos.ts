/** Precio por unidad al llevar «desde» o más de la misma opción. */
export type Tramo = { desde: number; precio: number }
export type Variante = { id: string; opciones: Record<string, string>; imagen: string | null; precio: number | null; oferta: number | null; hay: boolean; pocas: boolean; /** Fecha (aaaa-mm-dd) desde la que vuelve a haber, si está agotada y viene en una importación. */ llega?: string }
export type Opcion = { id: string; nombre: string; tipo: 'color' | 'text'; valores: { id: string; nombre: string; color: string | null }[] }
export type Producto = {
  id: string; slug: string; nombre: string; descripcion: string; categoria: string; subcategoria: string | null; barcos: string[]; marca: string | null
  segunda: boolean; homologado: boolean | null; cotizar: boolean; porMetro: boolean; destacado: number | null; orden: number; creado: string
  imagenes: string[]; opciones: Opcion[]; variantes: Variante[]; caracteristicas: { nombre: string; valor: string }[]; tallas: string[]; video: string | null; porCantidad?: Tramo[]
}
/** Lo justo para mostrar una tarjeta y filtrar; evita mandar 349 fichas completas al navegador. */
export type Tarjeta = Pick<Producto, 'id' | 'slug' | 'nombre' | 'marca' | 'barcos' | 'subcategoria' | 'homologado' | 'segunda' | 'cotizar' | 'porMetro' | 'creado'> & {
  imagen: string | null; imagen2: string | null; desde: number | null; antes: number | null; varios: boolean; hay: boolean; tallas: string[]; colores: string[]; unica: string | null; llega: string | null
}
export type Categoria = { slug: string; nombre: string; padre: string | null; imagen: string | null }
export type Banner = { id: number; grupo: 'principal' | 'secundario' | 'instagram'; video: string | null; titulo: string; subtitulo: string; boton: string; enlace: string; imagen: string; imagen_movil: string | null; color: string; posicion: 'left' | 'center' | 'right' }
export type Resena = { id: number; nombre: string; texto: string; estrellas: number; fecha: string; productos: { nombre: string; slug: string | null }[]; imagenes: string[]; destacada: boolean }
export type Zona = { distrito: string; tarifa: number; gratisDesde: number | null }
export type Catalogo = {
  categorias: Categoria[]; barcos: { slug: string; nombre: string; imagen: string | null }[]; productos: Producto[]; resenas: Resena[]; banners: Banner[]; zonas: Zona[]
  sinonimos: Record<string, string>; ajustes: { modo_prueba: boolean; tipo_cambio: { venta: number; fecha: string }; whatsapp: string; yape: string; instagram: string; google_resenas?: string }
}
export type Item = { id: string; slug: string; nombre: string; detalle: string; imagen: string | null; precio: number; cantidad: number; porMetro: boolean; porCantidad?: Tramo[] }
export type Pedido = {
  numero: number; token: string; estado: 'pendiente' | 'pagado' | 'en_ruta' | 'entregado' | 'cancelado'; creado: string; nombre: string; correo: string
  entrega: { tipo: 'recojo' | 'envio'; distrito?: string; direccion?: string; referencia?: string }; comprobante: { tipo: 'boleta' | 'factura'; numero?: string; razon?: string; direccion?: string }
  medio_pago: string; subtotal: number; envio: number | null; descuento: number; total: number; tipo_cambio: number
  items: { variante: string | null; nombre: string; detalle: string; imagen: string | null; precio: number; cantidad: number; slug: string | null }[]
  /** Lo que impide cobrar todavía, y si aún hay stock para un pedido sin pagar. */
  falta: 'envio' | 'documento' | null; alcanza: boolean
  resena: boolean; documento: { tipo: string; serie: string | null; numero: number | null; estado: string; enlace: string | null } | null
}
