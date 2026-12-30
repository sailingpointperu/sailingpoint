-- De la web hacia los Sheets, para el día del lanzamiento. La hoja pide los datos con la misma clave de la conexión actual.
create function public.filas_pedidos(p_desde date, p_hasta date) returns table (
  "ID Pedido" text, "Fecha del pedido" text, "Estado" text, "Subtotal" numeric, "Descuento cupón" numeric, "Descuento promo" numeric, "Costo de envío" numeric, "Total" numeric, "Monto recibido" numeric,
  "ID Producto" text, "Producto" text, "Variante" text, "SKU" text, "Cantidad" int, "Precio unitario" numeric, "Método de pago" text, "Método de entrega" text, "Nombre" text, "Apellido" text, "Documento" text,
  "Teléfono" text, "Dirección" text, "Correo" text, "Departamento" text, "Provincia" text, "Distrito" text) language sql stable security definer set search_path = '' as $$
  select 'SPW-' || r.numero, to_char(r.creado at time zone 'America/Lima','DD/MM/YYYY HH24:MI'), case r.estado when 'en_ruta' then 'En ruta' else initcap(r.estado) end,
    r.subtotal, case when r.cupon is not null then r.descuento else 0 end, case when r.cupon is null then r.descuento else 0 end, r.envio, r.total,
    coalesce((select sum(coalesce(g.monto_usd, g.monto)) from public.pagos g where g.pedido_id = r.id and g.estado = 'aprobado'),0),
    i.producto_id, i.nombre, i.detalle, coalesce(v.codigo,''), i.cantidad, i.precio, r.medio_pago, case r.entrega->>'tipo' when 'recojo' then 'Recojo' else 'Envío' end,
    split_part(r.nombre,' ',1), trim(substr(r.nombre, length(split_part(r.nombre,' ',1))+1)), coalesce(r.comprobante->>'numero',''), r.celular, coalesce(r.entrega->>'direccion',''), r.correo, ''::text, ''::text, coalesce(r.entrega->>'distrito','')
  from public.pedidos r join public.pedido_items i on i.pedido_id = r.id left join public.inventario v on v.variante_id = i.variante_id
  where (r.creado at time zone 'America/Lima')::date between p_desde and p_hasta order by r.numero, i.id $$;
create or replace function public.reporte_pedidos(p_desde date, p_hasta date) returns table (
  "ID Pedido" text, "Fecha del pedido" text, "Estado" text, "Subtotal" numeric, "Descuento cupón" numeric, "Descuento promo" numeric, "Costo de envío" numeric, "Total" numeric, "Monto recibido" numeric,
  "ID Producto" text, "Producto" text, "Variante" text, "SKU" text, "Cantidad" int, "Precio unitario" numeric, "Método de pago" text, "Método de entrega" text, "Nombre" text, "Apellido" text, "Documento" text,
  "Teléfono" text, "Dirección" text, "Correo" text, "Departamento" text, "Provincia" text, "Distrito" text) language plpgsql stable security definer set search_path = '' as $$
begin perform public.solo_equipo(); return query select * from public.filas_pedidos(p_desde, p_hasta); end $$;

-- Mientras la web esté en prueba no entrega pedidos, para que ninguno ficticio llegue a las hojas reales.
create function public.exportar_a_hojas(p_clave text, p_tipo text, p_desde date default null) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.claves_sync where hash = encode(extensions.digest(coalesce(p_clave,''),'sha256'),'hex')) then raise exception 'Clave no válida' using errcode='P0001'; end if;
  if (select valor from public.ajustes where clave = 'modo_prueba') is distinct from 'false'::jsonb then raise exception 'La web sigue en prueba: todavía no se envía nada a las hojas.' using errcode='P0001'; end if;
  if p_tipo = 'pedidos' then return coalesce((select jsonb_agg(to_jsonb(f)) from public.filas_pedidos(coalesce(p_desde, current_date - 60), current_date + 1) f), '[]');
  elsif p_tipo = 'stock' then return coalesce((select jsonb_agg(jsonb_build_object('productId', v.producto_id, 'variantId', v.id, 'Código', i.codigo, 'Producto', p.nombre, 'Precio', v.precio, 'Oferta', v.oferta, 'Stock', d.unidades, 'Visible', p.visible) order by p.nombre, v.orden)
    from public.variantes v join public.productos p on p.id = v.producto_id left join public.inventario i on i.variante_id = v.id left join public.disponible d on d.variante_id = v.id), '[]'); end if;
  raise exception 'Tipo no válido' using errcode='P0001'; end $$;
revoke execute on function public.filas_pedidos(date,date), public.exportar_a_hojas(text,text,date) from public, anon, authenticated;
grant execute on function public.exportar_a_hojas(text,text,date) to anon, authenticated;
