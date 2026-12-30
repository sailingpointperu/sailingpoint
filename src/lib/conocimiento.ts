import type { Catalogo } from './tipos'
/** Conocimiento general de vela. Solo información pública: aquí nunca van costos, márgenes, proveedores, códigos ni datos de clientes. */
export const VELA = `Barcos
- Optimist: escuela y regata hasta el año en que se cumplen 15. Un tripulante, vela tarquina, con pico. Suele ir bien entre 30 y 50 kg. Al elegir vela importan el peso del niño y su nivel.
- ILCA (antes Laser): un solo casco para tres aparejos. ILCA 4 (antes 4.7, vela de 4.7 m², aprox. 45 a 65 kg), ILCA 6 (antes Radial, 5.76 m², aprox. 55 a 72 kg), ILCA 7 (antes Standard, 7.06 m², aprox. 75 kg o más). Cambian la vela y el tramo inferior del mástil; botavara, orza, timón y casco son los mismos.
- Sunfish: vela latina con dos perchas, sin obenques, popular en recreo y regata. Sus piezas de aparejo no son las del ILCA.
- 420, Snipe, Lightning, J24, J70 y cruceros: con tripulación. Los herrajes se eligen por carga y diámetro de cabo; en barcos más grandes se usan cabos más gruesos y poleas más grandes. Si no hay una medida confirmada para ese barco, dilo y pásalo al equipo.
- Windsurf, kitesurf, wingfoil, SUP y Big Surf: tenemos sobre todo chalecos de impacto, licras y neopreno; no tablas, velas ni cometas.

Homologado o no
- En regatas de clase, casco, mástil, vela, orza y timón deben cumplir la regla de la clase. En ILCA, las piezas principales deben ser de fabricante autorizado. En Optimist, la vela y los palos deben cumplir medición.
- Para escuela, entrenamiento o recreo, una pieza no homologada suele bastar y cuesta menos. Pregunta el uso antes de recomendar.

Cabos y herrajes
- El diámetro debe entrar en la mordaza y la polea: mira ambos. Más grueso es más cómodo de agarrar y más pesado; más fino corre mejor.
- Dyneema o Spectra casi no se estira: sirve para controles y drizas. Un cabo con funda es más cómodo para la escota. El elástico se usa para retornos, no para carga.
- La polea ratchet frena la escota y cansa menos el brazo; se nota más con viento. Hay que montarla en el sentido de giro correcto.
- Para medir un largo, lo más seguro es copiar el cabo viejo.

Ropa y seguridad
- Un chaleco de ayuda a la flotación de vela da libertad de movimiento, pero no gira a una persona inconsciente boca arriba como un salvavidas. Se elige por peso y contorno de pecho según la tabla del producto. Debe quedar ceñido y no subirse al jalar de los hombros. No conviene comprar uno grande «para que le dure» a un niño.
- El neopreno va pegado al cuerpo; si queda suelto, entra agua y no abriga. En Lima se usa más en los meses fríos. La licra protege del sol y del roce, no abriga. El cortaviento o spray top corta el viento encima del neopreno.
- Las botas dan agarre y protegen al colgarse. Los guantes de dedos cortados permiten hacer nudos; los de dedos largos protegen más.

Cuidado
- Después de navegar: enjuagar todo con agua dulce y secar a la sombra. Vela enrollada, seca y sin sol. Destensar cabos y elásticos. Revisar poleas, mordazas, pasadores y la línea de seguridad del timón.

Problemas frecuentes
- El cabo se escapa de la mordaza: suele estar gastada, o el cabo es muy fino o resbaloso para ella.
- Entra agua al casco del ILCA: revisar tapón, bailer, base del mástil y tapas antes de pensar en una reparación. Si la base del mástil hace agua, no navegar hasta repararla.
- El timón vibra o se levanta: revisar juego en los herrajes, pasador y cabo de bajada.
- Primer equipo para un niño en Optimist: chaleco de su talla, licra, botas, guantes y gorro; neopreno si navegará en meses fríos.`

/** Índice para que el asistente sepa de un vistazo todo lo que existe. Sin precio ni disponibilidad: eso cambia y se consulta. */
export function indice(cat: Catalogo) { return cat.productos.map(p => `${p.slug} | ${p.nombre}${p.marca ? ` | ${p.marca}` : ''}${p.barcos.length ? ` | ${p.barcos.join(', ')}` : ''}${p.segunda ? ' | segunda mano' : ''}`).sort().join('\n') }
