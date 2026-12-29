-- Historial completo de Tiendada, categorías en tres niveles y ventas fuera de Tiendada en el Inicio.
-- Los datos no están aquí: entran por cargar_tiendada(), que solo puede usar el dueño de la base.
alter table public.ventas add column origen text not null default 'hoja' check (origen in ('hoja','tiendada'));
create table public.comprobantes_tiendada (
  id text primary key, numero text, tipo text not null, estado text not null, pedido text, cliente text, documento text, fecha date, monto numeric(12,2), pdf text, xml text, constancia boolean not null default false,
  busca text generated always as (public.clave_texto(coalesce(numero,'') || ' ' || coalesce(pedido,'') || ' ' || coalesce(cliente,'') || ' ' || coalesce(documento,''))) stored);
create index on public.comprobantes_tiendada (fecha desc); create index on public.comprobantes_tiendada (pedido);
alter table public.comprobantes_tiendada enable row level security; revoke all on public.comprobantes_tiendada from anon, authenticated;
grant select on public.comprobantes_tiendada to authenticated; create policy equipo_lee on public.comprobantes_tiendada for select to authenticated using ((select public.es_equipo()));

-- ---------- categorías: grupo > categoría > tipo ----------
create function public.agrupar_categorias() returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.categorias(slug,nombre,orden) values ('vestir','Ropa y chalecos',1),('aparejo','Velas y palos',2),('casco-y-timon','Casco y timón',3),('cabos-y-poleas','Cabos y poleas',4),('equipo','Accesorios y maletines',5) on conflict (slug) do nothing;
  update public.categorias c set padre = x.g from (values ('ropa','vestir'),('chalecos','vestir'),('velas','aparejo'),('palos','aparejo'),('casco','casco-y-timon'),('timon-orza','casco-y-timon'),('cabos','cabos-y-poleas'),('poleas','cabos-y-poleas'),('accesorios','equipo'),('maletines','equipo')) x(s,g) where c.slug = x.s and c.padre is null;
  insert into public.categorias(slug,nombre,padre,orden) select x.s, x.n, c.padre, c.orden from (values ('extensiones','Extensiones y grips','canas'),('fundas-palos','Fundas de palos, timón y orza','fundas'),('sistemas','Vang, traveler y sistemas','poleas-simples')) x(s,n,d) join public.categorias c on c.slug = x.d on conflict (slug) do nothing;
  if found then
    insert into public.categorias(slug,nombre,padre,orden) select 'lentes','Lentes',padre,orden from public.categorias where slug = 'instrumentos' on conflict (slug) do nothing;
    update public.categorias set nombre = 'Cañas' where slug = 'canas'; update public.categorias set nombre = 'Fundas de casco y cubierta' where slug = 'fundas';
    update public.productos set subcategoria = 'extensiones' where subcategoria = 'canas' and nombre !~* 'caña';
    update public.productos set subcategoria = 'fundas-palos' where subcategoria = 'fundas' and nombre ~* '(palos|orza)';
    update public.productos set subcategoria = 'sistemas' where subcategoria = 'poleas-simples' and nombre ~* '(vang|traveler|base para poleas|sistema|tortuga)';
  end if; end $$;
revoke execute on function public.agrupar_categorias() from public, anon, authenticated;
select public.agrupar_categorias();

-- Letras de los banners de ropa NOB e ILCA E6
update public.banners set titulo = 'Estilo de la vida náutica', subtitulo = '', boton = 'Ver la colección', posicion = 'center', color = '#17323A' where enlace = '/categoria/ropa?marca=NOB' and imagen = 'FL-D5D98662';
update public.banners set titulo = 'Barco múltiple campeón del mundo', subtitulo = 'ILCA E6', boton = 'Cotiza tu ILCA E6', posicion = 'right', color = '#FFFFFF' where enlace = '/categoria/botes/botes-ilca' and imagen = 'FL-B897B786';

-- ---------- carga única desde la exportación de Tiendada ----------
create function public.cargar_tiendada(p_tipo text, p_filas jsonb) returns int language plpgsql security definer set search_path = '' as $$
declare n int := 0; begin
  if p_tipo = 'ventas' then
    insert into public.ventas(id,pedido,linea,fecha,estado,subtotal,descuento,envio,total,producto_id,producto,variante,sku,cantidad,precio,medio_pago,entrega,nombre,documento,telefono,correo,direccion,distrito,provincia,departamento,origen)
      select id,pedido,linea,fecha,estado,subtotal,descuento,envio,total,producto_id,producto,variante,sku,cantidad,precio,medio_pago,entrega,coalesce(nombre,''),documento,telefono,correo,direccion,distrito,provincia,departamento,'tiendada' from jsonb_populate_recordset(null::public.ventas, p_filas) f
      where not exists (select 1 from public.ventas h where h.pedido = f.pedido and h.origen = 'hoja') on conflict (id) do nothing;
  elsif p_tipo = 'comprobantes' then
    insert into public.comprobantes_tiendada(id,numero,tipo,estado,pedido,cliente,documento,fecha,monto,pdf,xml,constancia) select id,numero,tipo,estado,pedido,cliente,documento,fecha,monto,pdf,xml,coalesce(constancia,false) from jsonb_populate_recordset(null::public.comprobantes_tiendada, p_filas)
    on conflict (id) do update set estado=excluded.estado, pdf=excluded.pdf, xml=excluded.xml, constancia=excluded.constancia;
  elsif p_tipo = 'clientes' then
    insert into public.crm_clientes(id,id_tiendada,nombre,categoria,telefono,correo,correo_tiendada,tipo_doc,documento,direccion,origen,ultima_compra,ticket,total_comprado,n_pedidos)
      select id,id,nombre,categoria,telefono,correo,correo,tipo_doc,documento,direccion,'Tiendada',ultima_compra,ticket,total_comprado,n_pedidos from jsonb_populate_recordset(null::public.crm_clientes, p_filas) f where not exists (select 1 from public.crm_clientes c where c.id_tiendada = f.id) on conflict (id) do nothing;
  elsif p_tipo = 'cupones' then
    insert into public.cupones(codigo,tipo,valor,saldo,minimo,usos_max,usos,vence,activo,nota) select codigo,tipo,valor,saldo,coalesce(minimo,0),usos_max,coalesce(usos,0),vence,coalesce(activo,false),nota from jsonb_populate_recordset(null::public.cupones, p_filas) on conflict (codigo) do nothing;
  elsif p_tipo = 'ocultos' then
    -- Solo toca productos ocultos: lo publicado se administra en el panel.
    insert into public.productos(id,slug,nombre,visible,opciones) select f->>'id',f->>'slug',f->>'nombre',false,'[]' from jsonb_array_elements(p_filas) f on conflict do nothing;
    update public.productos p set nombre=f->>'nombre', descripcion=coalesce(f->>'descripcion',''), categoria=f->>'categoria', subcategoria=f->>'subcategoria', barcos=array(select jsonb_array_elements_text(f->'barcos')), marca=f->>'marca', segunda=(f->>'segunda')::boolean, homologado=(f->>'homologado')::boolean,
      cotizar=(f->>'cotizar')::boolean, por_metro=(f->>'por_metro')::boolean, orden=(f->>'orden')::int, creado=(f->>'creado')::date, imagenes=array(select jsonb_array_elements_text(f->'imagenes')), opciones=f->'opciones' from jsonb_array_elements(p_filas) f where p.id = f->>'id' and not p.visible;
    insert into public.variantes(id,producto_id,opciones,imagen,orden,precio,oferta) select v->>'id',f->>'id',v->'opciones',v->>'imagen',i,(v->>'precio')::numeric,(v->>'oferta')::numeric from jsonb_array_elements(p_filas) f, jsonb_array_elements(f->'variantes') with ordinality a(v,i) where exists (select 1 from public.productos p where p.id = f->>'id' and not p.visible)
    on conflict (id) do update set opciones=excluded.opciones, imagen=excluded.imagen, orden=excluded.orden, precio=excluded.precio, oferta=excluded.oferta;
    with x as (select v->>'id' id, greatest(coalesce((v->>'stock')::int,0),0) stock, nullif(v->>'codigo','') codigo from jsonb_array_elements(p_filas) f, jsonb_array_elements(f->'variantes') v where exists (select 1 from public.productos p where p.id = f->>'id' and not p.visible)),
      m as (insert into public.movimientos_stock(variante_id,cantidad,saldo,motivo,usuario) select x.id, x.stock - i.stock, x.stock, 'Carga desde Tiendada','sistema' from x join public.inventario i on i.variante_id = x.id where i.stock <> x.stock)
    update public.inventario i set stock=x.stock, codigo=coalesce(x.codigo,i.codigo), actualizado=now() from x where i.variante_id = x.id;
  else raise exception 'Tipo no válido'; end if;
  get diagnostics n = row_count; return n; end $$;
revoke execute on function public.cargar_tiendada(text,jsonb) from public, anon, authenticated;

-- La hoja solo reemplaza sus propias filas; si trae un pedido que vino de la exportación, manda la hoja.
create or replace function public.importar_negocio(p_clave text, p_tipo text, p_filas jsonb, p_inicio timestamptz, p_fin boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
declare n int := 0; o int := 0; q int := 0; begin
  if not exists (select 1 from public.claves_sync where hash = encode(extensions.digest(coalesce(p_clave,''),'sha256'),'hex')) then raise exception 'Clave no válida' using errcode='P0001'; end if;
  if jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) > 1000 then raise exception 'Carga no válida' using errcode='P0001'; end if;
  update public.claves_sync set usada = now() where id = 1;
  n := jsonb_array_length(p_filas);
  if p_tipo = 'clientes' then
    select count(*) into o from public.crm_clientes c join jsonb_array_elements(p_filas) f on f->>'id' = c.id where c.tocado;
    insert into public.crm_clientes(id,codigo,id_tiendada,nombre,categoria,clases,telefono,correo,correo_tiendada,tipo_doc,documento,direccion,ciudad,contacto,origen,notas,ultima_compra,ticket,total_comprado,n_pedidos)
      select id,codigo,id_tiendada,nombre,categoria,clases,telefono,correo,correo_tiendada,tipo_doc,documento,direccion,ciudad,contacto,origen,coalesce(notas,''),ultima_compra,ticket,total_comprado,n_pedidos from jsonb_populate_recordset(null::public.crm_clientes, p_filas)
    on conflict (id) do update set (codigo,id_tiendada,nombre,categoria,clases,telefono,correo,correo_tiendada,tipo_doc,documento,direccion,ciudad,contacto,origen,notas) =
      (excluded.codigo,excluded.id_tiendada,excluded.nombre,excluded.categoria,excluded.clases,excluded.telefono,excluded.correo,excluded.correo_tiendada,excluded.tipo_doc,excluded.documento,excluded.direccion,excluded.ciudad,excluded.contacto,excluded.origen,excluded.notas) where not crm_clientes.tocado;
    update public.crm_clientes c set ultima_compra=f.ultima_compra, ticket=f.ticket, total_comprado=f.total_comprado, n_pedidos=f.n_pedidos, carga=now() from jsonb_populate_recordset(null::public.crm_clientes, p_filas) f where f.id = c.id;
  elsif p_tipo = 'ventas' then
    insert into public.ventas(id,pedido,linea,fecha,estado,subtotal,descuento,envio,total,producto_id,producto,variante,sku,cantidad,precio,medio_pago,entrega,nombre,documento,telefono,correo,direccion,distrito,provincia,departamento)
      select id,pedido,linea,fecha,estado,subtotal,descuento,envio,total,producto_id,producto,variante,sku,cantidad,precio,medio_pago,entrega,coalesce(nombre,''),documento,telefono,correo,direccion,distrito,provincia,departamento from jsonb_populate_recordset(null::public.ventas, p_filas)
    on conflict (id) do update set (fecha,estado,subtotal,descuento,envio,total,producto_id,producto,variante,sku,cantidad,precio,medio_pago,entrega,nombre,documento,telefono,correo,direccion,distrito,provincia,departamento,carga) =
      (excluded.fecha,excluded.estado,excluded.subtotal,excluded.descuento,excluded.envio,excluded.total,excluded.producto_id,excluded.producto,excluded.variante,excluded.sku,excluded.cantidad,excluded.precio,excluded.medio_pago,excluded.entrega,excluded.nombre,excluded.documento,excluded.telefono,excluded.correo,excluded.direccion,excluded.distrito,excluded.provincia,excluded.departamento,now()), origen = 'hoja';
    if p_fin then delete from public.ventas where origen = 'hoja' and carga < p_inicio; get diagnostics q = row_count;
      delete from public.ventas t where t.origen = 'tiendada' and exists (select 1 from public.ventas h where h.pedido = t.pedido and h.origen = 'hoja'); end if;
  elsif p_tipo = 'ventas_costos' then
    insert into public.ventas_costos(id,costo,venta_sin_igv) select id,costo,venta_sin_igv from jsonb_populate_recordset(null::public.ventas_costos, p_filas) on conflict (id) do update set costo=excluded.costo, venta_sin_igv=excluded.venta_sin_igv, carga=now();
    if p_fin then delete from public.ventas_costos where carga < p_inicio; get diagnostics q = row_count; end if;
  elsif p_tipo = 'ordenes' then
    select count(*) into o from public.ordenes c join jsonb_array_elements(p_filas) f on f->>'codigo' = c.codigo where c.tocado;
    insert into public.ordenes(codigo,creada,cliente,whatsapp,correo,productos,proveedor,pagado,pago_nota,valor,valor_nota,estado,fin_produccion,medio,eta,en_tiendada,responsable,comentarios,cotizacion,origen)
      select codigo,creada,cliente,coalesce(whatsapp,''),coalesce(correo,''),coalesce(productos,''),coalesce(proveedor,''),coalesce(pagado,0),coalesce(pago_nota,''),valor,coalesce(valor_nota,''),estado,fin_produccion,coalesce(medio,''),eta,coalesce(en_tiendada,false),coalesce(responsable,''),coalesce(comentarios,''),coalesce(cotizacion,''),'sheets' from jsonb_populate_recordset(null::public.ordenes, p_filas)
    on conflict (codigo) do update set (cliente,whatsapp,correo,productos,proveedor,pagado,pago_nota,valor,valor_nota,estado,fin_produccion,medio,eta,en_tiendada,responsable,comentarios,cotizacion,carga) =
      (excluded.cliente,excluded.whatsapp,excluded.correo,excluded.productos,excluded.proveedor,excluded.pagado,excluded.pago_nota,excluded.valor,excluded.valor_nota,excluded.estado,excluded.fin_produccion,excluded.medio,excluded.eta,excluded.en_tiendada,excluded.responsable,excluded.comentarios,excluded.cotizacion,now()) where not ordenes.tocado;
  elsif p_tipo = 'cotizaciones' then
    insert into public.cotizaciones(numero,fecha,cliente,documento,subtotal,total,estado,pdf,notas,origen) select numero,fecha,cliente,coalesce(documento,''),subtotal,total,estado,pdf,coalesce(notas,''),'sheets' from jsonb_populate_recordset(null::public.cotizaciones, p_filas)
    on conflict (numero) do update set (fecha,cliente,documento,subtotal,total,estado,pdf,notas,carga) = (excluded.fecha,excluded.cliente,excluded.documento,excluded.subtotal,excluded.total,excluded.estado,excluded.pdf,excluded.notas,now());
    insert into public.cotizaciones_costos(numero,ganancia,margen) select numero,ganancia,margen from jsonb_populate_recordset(null::public.cotizaciones_costos, p_filas) where ganancia is not null on conflict (numero) do update set ganancia=excluded.ganancia, margen=excluded.margen, carga=now();
  elsif p_tipo = 'cotizacion_items' then
    insert into public.cotizacion_items(id,numero,orden,producto,codigo,entrega,cantidad,precio,descuento,total) select id,numero,orden,producto,coalesce(codigo,''),coalesce(entrega,''),cantidad,precio,coalesce(descuento,0),total from jsonb_populate_recordset(null::public.cotizacion_items, p_filas)
    on conflict (id) do update set (producto,codigo,entrega,cantidad,precio,descuento,total,carga) = (excluded.producto,excluded.codigo,excluded.entrega,excluded.cantidad,excluded.precio,excluded.descuento,excluded.total,now());
  elsif p_tipo = 'lista' then
    insert into public.lista_precios(id,orden,codigo,producto,nombre,variante,seccion,tipo,proveedor,lista,oferta,vigente,en_web,stock,producto_id,variante_id,foto,vendidas_12m,rotacion)
      select id,orden,coalesce(codigo,''),producto,nombre,variante,seccion,tipo,proveedor,lista,oferta,vigente,en_web,stock,producto_id,variante_id,foto,vendidas_12m,rotacion from jsonb_populate_recordset(null::public.lista_precios, p_filas)
    on conflict (id) do update set (orden,codigo,producto,nombre,variante,seccion,tipo,proveedor,lista,oferta,vigente,en_web,stock,producto_id,variante_id,foto,vendidas_12m,rotacion,carga) =
      (excluded.orden,excluded.codigo,excluded.producto,excluded.nombre,excluded.variante,excluded.seccion,excluded.tipo,excluded.proveedor,excluded.lista,excluded.oferta,excluded.vigente,excluded.en_web,excluded.stock,excluded.producto_id,excluded.variante_id,excluded.foto,excluded.vendidas_12m,excluded.rotacion,now());
    insert into public.lista_costos(id,exw,lima_real,factor,lima,margen,margen_objetivo,sugerido,notas) select id,exw,lima_real,factor,lima,margen,margen_objetivo,sugerido,notas from jsonb_populate_recordset(null::public.lista_costos, p_filas)
    on conflict (id) do update set (exw,lima_real,factor,lima,margen,margen_objetivo,sugerido,notas,carga) = (excluded.exw,excluded.lima_real,excluded.factor,excluded.lima,excluded.margen,excluded.margen_objetivo,excluded.sugerido,excluded.notas,now());
    if p_fin then delete from public.lista_costos where carga < p_inicio; delete from public.lista_precios where carga < p_inicio; get diagnostics q = row_count; end if;
  elsif p_tipo = 'analisis' then
    insert into public.analisis(id,accion,impacto,motivo,codigo,producto,proveedor,seccion,precio,costo,margen,margen_objetivo,precio_objetivo,unidades,ventas,ganancia,stock,meses_stock,stock_costo,ultima_venta)
      select id,accion,impacto,motivo,codigo,producto,proveedor,seccion,precio,costo,margen,margen_objetivo,precio_objetivo,unidades,ventas,ganancia,stock,meses_stock,stock_costo,ultima_venta from jsonb_populate_recordset(null::public.analisis, p_filas)
    on conflict (id) do update set (accion,impacto,motivo,codigo,producto,proveedor,seccion,precio,costo,margen,margen_objetivo,precio_objetivo,unidades,ventas,ganancia,stock,meses_stock,stock_costo,ultima_venta,carga) =
      (excluded.accion,excluded.impacto,excluded.motivo,excluded.codigo,excluded.producto,excluded.proveedor,excluded.seccion,excluded.precio,excluded.costo,excluded.margen,excluded.margen_objetivo,excluded.precio_objetivo,excluded.unidades,excluded.ventas,excluded.ganancia,excluded.stock,excluded.meses_stock,excluded.stock_costo,excluded.ultima_venta,now());
    if p_fin then delete from public.analisis where carga < p_inicio; get diagnostics q = row_count; end if;
  elsif p_tipo = 'indicadores' then
    insert into public.indicadores(id,anio,mes,clave,valor,privado) select id,anio,mes,clave,valor,clave not in ('ventas_web','visitas') from jsonb_populate_recordset(null::public.indicadores, p_filas) on conflict (id) do update set valor=excluded.valor, privado=excluded.privado, carga=now();
    if p_fin then delete from public.indicadores where carga < p_inicio; get diagnostics q = row_count; end if;
  elsif p_tipo = 'productos_ocultos' then
    -- Solo agrega los que faltan: lo que ya está en la web no se cambia.
    insert into public.productos(id,slug,nombre,descripcion,marca,segunda,cotizar,visible,opciones) select f->>'id',f->>'slug',f->>'nombre',coalesce(f->>'descripcion',''),nullif(f->>'marca',''),coalesce((f->>'segunda')::boolean,false),false,false,f->'opciones' from jsonb_array_elements(p_filas) f on conflict do nothing;
    insert into public.variantes(id,producto_id,opciones,orden,precio,oferta) select v->>'id',f->>'id',v->'opciones',i,(v->>'precio')::numeric,(v->>'oferta')::numeric from jsonb_array_elements(p_filas) f, jsonb_array_elements(f->'variantes') with ordinality a(v,i) where exists (select 1 from public.productos p where p.id = f->>'id' and not p.visible) on conflict do nothing;
    update public.inventario x set codigo=nullif(v->>'codigo',''), stock=coalesce((v->>'stock')::int,0) from jsonb_array_elements(p_filas) f, jsonb_array_elements(f->'variantes') v where x.variante_id = v->>'id' and x.codigo is null and exists (select 1 from public.productos p where p.id = f->>'id' and not p.visible);
  else raise exception 'Tipo no válido' using errcode='P0001'; end if;
  insert into public.sincronizaciones(tipo,filas,omitidas) values (p_tipo,n,o) on conflict (tipo) do update set filas = n + case when sincronizaciones.creado >= p_inicio then sincronizaciones.filas else 0 end, omitidas = o + case when sincronizaciones.creado >= p_inicio then sincronizaciones.omitidas else 0 end, creado = now();
  return jsonb_build_object('filas',n,'omitidas',o,'quitadas',q); end $$;

create or replace function public.panel_inicio(p_desde date, p_hasta date) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare d int := p_hasta - p_desde + 1; por_mes boolean := p_hasta - p_desde > 62; prueba boolean := coalesce((select valor from public.ajustes where clave = 'modo_prueba') = 'true'::jsonb, true); r jsonb; begin perform public.solo_equipo();
  with l as (
      select pedido, linea, fecha, total, producto, cantidad, precio, medio_pago medio, entrega, distrito, clave, 'Tiendada' canal from public.ventas where estado <> 'Cancelado' and fecha between least(p_desde - d, (p_desde - interval '1 year')::date) and p_hasta
      union all select 'SPW-' || p.numero, row_number() over (partition by p.id order by i.id)::int, (p.pagado_en at time zone 'America/Lima')::date, case when row_number() over (partition by p.id order by i.id) = 1 then p.total end, i.nombre, i.cantidad, i.precio, initcap(p.medio_pago), case when p.entrega->>'tipo' = 'recojo' then 'Recojo en tienda' else 'Envío' end, p.entrega->>'distrito', public.clave_texto(p.nombre), 'Web nueva'
        from public.pedidos p join public.pedido_items i on i.pedido_id = p.id where not prueba and p.pagado_en is not null and p.estado <> 'cancelado' and (p.pagado_en at time zone 'America/Lima')::date between least(p_desde - d, (p_desde - interval '1 year')::date) and p_hasta),
    a as (select * from l where fecha between p_desde and p_hasta),
    k as (select t.n, coalesce(sum(l.total),0) ventas, count(distinct l.pedido) pedidos, coalesce(sum(l.cantidad),0) unidades, count(distinct l.clave) clientes from (values ('actual',p_desde,p_hasta),('previo',p_desde-d,p_desde-1),('anio',(p_desde - interval '1 year')::date,(p_hasta - interval '1 year')::date)) t(n,x,y) left join l on l.fecha between t.x and t.y group by t.n)
  select jsonb_build_object(
    'kpi', (select jsonb_object_agg(n, to_jsonb(k) - 'n') from k), 'por_mes', por_mes,
    'serie', (select coalesce(jsonb_agg(jsonb_build_object('f',s.f::date,'v',coalesce(x.v,0),'n',coalesce(x.n,0)) order by s.f),'[]') from generate_series(case when por_mes then date_trunc('month',p_desde) else p_desde::timestamp end, p_hasta::timestamp, case when por_mes then interval '1 month' else interval '1 day' end) s(f)
        left join (select case when por_mes then date_trunc('month',fecha) else fecha::timestamp end f, sum(total) v, count(distinct pedido) n from a group by 1) x on x.f = s.f),
    'productos', (select coalesce(jsonb_agg(x order by v desc),'[]') from (select producto n, sum(cantidad*precio) v, sum(cantidad) u from a group by 1 order by 2 desc limit 10) x),
    'medios', (select coalesce(jsonb_agg(x order by v desc),'[]') from (select medio n, sum(total) v, count(distinct pedido) u from a group by 1) x),
    'entregas', (select coalesce(jsonb_agg(x order by v desc),'[]') from (select entrega n, sum(total) v, count(distinct pedido) u from a group by 1) x),
    'distritos', (select coalesce(jsonb_agg(x order by v desc),'[]') from (select coalesce(nullif(distrito,''),'Sin dato') n, sum(total) v, count(distinct pedido) u from a where entrega = 'Envío' group by 1 order by 2 desc limit 8) x),
    'clientes', (select coalesce(jsonb_agg(x order by v desc),'[]') from (select clave n, sum(total) v, count(distinct pedido) u from a where clave <> '' group by 1 order by 2 desc limit 8) x),
    'desde', (select min(fecha) from public.ventas), 'hasta', case when prueba then (select max(fecha) from public.ventas where estado <> 'Cancelado') end,
    -- Ventas que solo están en el Esquema: ingresos del mes menos lo vendido en Tiendada. Los ingresos solo los lee un administrador.
    'fuera', (select coalesce(jsonb_agg(jsonb_build_object('a',i.anio,'m',i.mes,'t',coalesce(t.v,0),'v',case when i.valor - coalesce(t.v,0) > greatest(50, i.valor * 0.02) then round(i.valor - coalesce(t.v,0),2) else 0 end) order by i.anio, i.mes),'[]')
      from public.indicadores i left join (select extract(year from fecha)::int a, extract(month from fecha)::int m, sum(total) v from public.ventas where estado <> 'Cancelado' group by 1,2) t on t.a = i.anio and t.m = i.mes where i.clave = 'ingresos' and i.valor > 0),
    'ordenes', (select coalesce(jsonb_agg(x),'[]') from (select estado n, count(*) u, coalesce(sum(valor),0) v, coalesce(sum(valor*(1-pagado)),0) saldo from public.ordenes where estado not in ('Entregado','CANCELADO') group by 1) x),
    'llegadas', (select coalesce(jsonb_agg(x order by eta),'[]') from (select eta, count(*) u, string_agg(distinct nullif(proveedor,''),', ') p from public.ordenes where estado not in ('Entregado','CANCELADO','En almacén') and eta is not null group by 1) x),
    'meses', (select coalesce(jsonb_agg(jsonb_build_object('a',anio,'m',mes,'c',clave,'v',valor)),'[]') from public.indicadores where anio >= extract(year from p_hasta)::int - 1)) into r; return r; end $$;
