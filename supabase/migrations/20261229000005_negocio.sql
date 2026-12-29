-- Información del negocio: clientes (CRM), ventas históricas, órdenes a pedido, cotizador, análisis y correos.
-- Los datos NO están en el repositorio: entran por importar_negocio() con una clave que crea el administrador.
create function public.clave_texto(t text) returns text language sql immutable set search_path = '' as
$$ select trim(regexp_replace(translate(lower(coalesce(t,'')),'áéíóúüñ','aeiouun'),'\s+',' ','g')) $$;

create table public.crm_clientes (
  id text primary key, codigo text, id_tiendada text, nombre text not null, clave text generated always as (public.clave_texto(nombre)) stored,
  categoria text, clases text, telefono text, correo text, correo_tiendada text, tipo_doc text, documento text, direccion text, ciudad text, contacto text, origen text,
  notas text not null default '', ultima_compra date, ticket numeric(12,2), total_comprado numeric(12,2), n_pedidos int,
  tocado boolean not null default false, carga timestamptz not null default now());
create index on public.crm_clientes (clave); create index on public.crm_clientes (documento);
create table public.ventas (
  id text primary key, pedido text not null, linea int not null, fecha date not null, estado text not null,
  subtotal numeric(12,2), descuento numeric(12,2), envio numeric(12,2), total numeric(12,2),
  producto_id text, producto text not null, variante text, sku text, cantidad numeric(12,2) not null, precio numeric(12,2) not null,
  medio_pago text, entrega text, nombre text not null default '', clave text generated always as (public.clave_texto(nombre)) stored, documento text, telefono text, correo text,
  direccion text, distrito text, provincia text, departamento text, carga timestamptz not null default now());
create index on public.ventas (fecha desc); create index on public.ventas (pedido); create index on public.ventas (clave);
create table public.ventas_costos (id text primary key, costo numeric(12,4), venta_sin_igv numeric(12,4), carga timestamptz not null default now());

create sequence public.orden_numero; create sequence public.cotizacion_numero;
create table public.ordenes (
  codigo text primary key, creada timestamptz not null default now(), cliente text not null, clave text generated always as (public.clave_texto(cliente)) stored,
  whatsapp text not null default '', correo text not null default '', productos text not null default '', proveedor text not null default '',
  pagado numeric(5,4) not null default 0 check (pagado between 0 and 1), pago_nota text not null default '', valor numeric(12,2) check (valor >= 0), valor_nota text not null default '',
  estado text not null default 'Interesado' check (estado in ('Interesado','Armando grupo','Grupo consolidado','Producción retrasada','Importación confirmada','Retraso logístico','En almacén','Entregado','CANCELADO')),
  fin_produccion date, medio text not null default '', eta date, en_tiendada boolean not null default false, responsable text not null default '', comentarios text not null default '', cotizacion text not null default '',
  origen text not null default 'panel' check (origen in ('panel','sheets')), tocado boolean not null default false, carga timestamptz not null default now());
create index on public.ordenes (estado); create index on public.ordenes (clave);
create table public.orden_eventos (id bigint generated always as identity primary key, codigo text not null references public.ordenes(codigo) on delete cascade, texto text not null, usuario text, creado timestamptz not null default now());
create index on public.orden_eventos (codigo);

create table public.cotizaciones (
  numero text primary key, fecha timestamptz not null default now(), cliente text not null, clave text generated always as (public.clave_texto(cliente)) stored,
  documento text not null default '', correo text not null default '', celular text not null default '', subtotal numeric(12,2), total numeric(12,2), estado text not null default 'Borrador',
  pdf text, notas text not null default '', forma_pago text not null default '', vence date, origen text not null default 'panel' check (origen in ('panel','sheets')), carga timestamptz not null default now());
create index on public.cotizaciones (fecha desc); create index on public.cotizaciones (clave);
create table public.cotizacion_items (
  id text primary key default gen_random_uuid()::text, numero text not null references public.cotizaciones(numero) on delete cascade, orden int not null default 0,
  lista_id text, variante_id text, producto text not null, codigo text not null default '', proveedor text not null default '', entrega text not null default '',
  cantidad numeric(12,2), precio numeric(12,2), descuento numeric(6,4) not null default 0, total numeric(12,2), carga timestamptz not null default now());
create index on public.cotizacion_items (numero);
create table public.cotizaciones_costos (numero text primary key references public.cotizaciones(numero) on delete cascade, ganancia numeric(12,2), margen numeric(8,4), carga timestamptz not null default now());

create table public.lista_precios (
  id text primary key, orden int not null default 0, codigo text not null default '', producto text not null, nombre text, variante text, seccion text, tipo text, proveedor text,
  lista numeric(12,2), oferta numeric(12,2), vigente numeric(12,2), en_web text, stock int, producto_id text, variante_id text, foto text, vendidas_12m numeric(10,2), rotacion text, carga timestamptz not null default now(),
  busca text generated always as (public.clave_texto(coalesce(producto,'') || ' ' || coalesce(codigo,'') || ' ' || coalesce(proveedor,''))) stored);
create index on public.lista_precios (variante_id);
create table public.lista_costos (id text primary key, exw numeric(12,4), lima_real numeric(12,4), factor numeric(8,4), lima numeric(12,4), margen numeric(8,4), margen_objetivo numeric(8,4), sugerido numeric(12,2), notas text, carga timestamptz not null default now());
create table public.analisis (
  id text primary key, accion text not null, impacto numeric(12,2), motivo text, codigo text, producto text not null, proveedor text, seccion text, precio numeric(12,2), costo numeric(12,2), margen numeric(8,4), margen_objetivo numeric(8,4), precio_objetivo numeric(12,2),
  unidades numeric(10,2), ventas numeric(12,2), ganancia numeric(12,2), stock numeric(10,2), meses_stock numeric(10,2), stock_costo numeric(12,2), ultima_venta date, carga timestamptz not null default now());
create table public.indicadores (id text primary key, anio int not null, mes int not null check (mes between 1 and 12), clave text not null, valor numeric(14,4) not null, privado boolean not null default true, carga timestamptz not null default now());
create index on public.indicadores (clave, anio, mes);

create table public.claves_sync (id int primary key default 1 check (id = 1), hash text not null, creada timestamptz not null default now(), usada timestamptz);
create table public.sincronizaciones (tipo text primary key, filas int not null, omitidas int not null default 0, creado timestamptz not null default now());
create table public.correos (
  id bigint generated always as identity primary key, pedido_id uuid not null references public.pedidos(id) on delete cascade, tipo text not null check (tipo in ('recibido','pagado','en_ruta','entregado','cancelado')),
  estado text not null default 'preparado' check (estado in ('preparado','enviado','error')), enviado_a text, error text, creado timestamptz not null default now(), enviado_en timestamptz, unique (pedido_id, tipo));

-- ---------- permisos ----------
do $$ declare t text; begin
  foreach t in array array['crm_clientes','ventas','ventas_costos','ordenes','orden_eventos','cotizaciones','cotizacion_items','cotizaciones_costos','lista_precios','lista_costos','analisis','indicadores','claves_sync','sincronizaciones','correos'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); end loop;
  foreach t in array array['crm_clientes','ventas','ordenes','orden_eventos','cotizaciones','cotizacion_items','lista_precios','sincronizaciones','correos'] loop
    execute format('grant select on public.%I to authenticated', t); execute format('create policy equipo_lee on public.%I for select to authenticated using ((select public.es_equipo()))', t); end loop;
  foreach t in array array['ventas_costos','cotizaciones_costos','lista_costos','analisis'] loop
    execute format('grant select on public.%I to authenticated', t); execute format('create policy admin_lee on public.%I for select to authenticated using ((select public.es_admin()))', t); end loop; end $$;
grant select on public.indicadores to authenticated;
create policy lee on public.indicadores for select to authenticated using ((select public.es_admin()) or (not privado and (select public.es_equipo())));
grant update (estado, enviado_a, error, enviado_en) on public.correos to authenticated;
create policy equipo_cambia on public.correos for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()));

-- ---------- carga desde los Sheets ----------
create function public.equipo_clave_sync() returns text language plpgsql security definer set search_path = '' as $$
declare k text := encode(extensions.gen_random_bytes(24),'hex'); begin
  if not public.es_admin() then raise exception 'Solo un administrador crea esta clave.' using errcode='P0001'; end if;
  insert into public.claves_sync(id,hash) values (1, encode(extensions.digest(k,'sha256'),'hex')) on conflict (id) do update set hash = excluded.hash, creada = now(), usada = null; return k; end $$;

-- Lo que el equipo cambió en el panel (tocado) no lo pisa la hoja. p_fin indica que la carga de ese tipo terminó: se quita lo que ya no está.
create function public.importar_negocio(p_clave text, p_tipo text, p_filas jsonb, p_inicio timestamptz, p_fin boolean default false) returns jsonb language plpgsql security definer set search_path = '' as $$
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
      (excluded.fecha,excluded.estado,excluded.subtotal,excluded.descuento,excluded.envio,excluded.total,excluded.producto_id,excluded.producto,excluded.variante,excluded.sku,excluded.cantidad,excluded.precio,excluded.medio_pago,excluded.entrega,excluded.nombre,excluded.documento,excluded.telefono,excluded.correo,excluded.direccion,excluded.distrito,excluded.provincia,excluded.departamento,now());
    if p_fin then delete from public.ventas where carga < p_inicio; get diagnostics q = row_count; end if;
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

-- ---------- órdenes a pedido ----------
create function public.equipo_orden(p_codigo text, p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare a public.ordenes; d public.ordenes; k text := p_codigo; begin perform public.solo_equipo();
  if k is null then
    if length(trim(coalesce(p->>'cliente',''))) = 0 then raise exception 'Escribe el cliente.' using errcode='P0001'; end if;
    k := 'OPW' || lpad(nextval('public.orden_numero')::text,4,'0'); insert into public.ordenes(codigo,cliente,tocado) values (k,trim(p->>'cliente'),true); insert into public.orden_eventos(codigo,texto,usuario) values (k,'Orden creada en el panel',public.quien()); end if;
  select * into a from public.ordenes where codigo = k for update; if not found then raise exception 'Orden no encontrada' using errcode='P0001'; end if;
  d := jsonb_populate_record(a, p - 'codigo' - 'clave' - 'origen' - 'tocado' - 'carga' - 'creada');
  if d.estado = 'En almacén' and a.estado <> 'En almacén' and d.eta is null then d.eta := (now() at time zone 'America/Lima')::date; end if;
  update public.ordenes set cliente=d.cliente, whatsapp=coalesce(d.whatsapp,''), correo=coalesce(d.correo,''), productos=coalesce(d.productos,''), proveedor=coalesce(d.proveedor,''), pagado=coalesce(d.pagado,0), pago_nota=coalesce(d.pago_nota,''), valor=d.valor, valor_nota=coalesce(d.valor_nota,''), estado=d.estado,
    fin_produccion=d.fin_produccion, medio=coalesce(d.medio,''), eta=d.eta, en_tiendada=coalesce(d.en_tiendada,false), responsable=coalesce(d.responsable,''), comentarios=coalesce(d.comentarios,''), cotizacion=coalesce(d.cotizacion,''), tocado=true where codigo = k;
  if a.estado is distinct from d.estado then insert into public.orden_eventos(codigo,texto,usuario) values (k,'Estado: ' || a.estado || ' → ' || d.estado,public.quien()); end if;
  if a.pagado is distinct from d.pagado then insert into public.orden_eventos(codigo,texto,usuario) values (k,'Pago: ' || round(a.pagado*100) || '% → ' || round(d.pagado*100) || '%',public.quien()); end if;
  if a.eta is distinct from d.eta then insert into public.orden_eventos(codigo,texto,usuario) values (k,'Llegada estimada: ' || coalesce(to_char(d.eta,'DD/MM/YYYY'),'por definir'),public.quien()); end if;
  return k; end $$;

-- ---------- clientes ----------
create function public.equipo_crm(p_id text, p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare a public.crm_clientes; d public.crm_clientes; k text := p_id; begin perform public.solo_equipo();
  if k is null then if length(trim(coalesce(p->>'nombre',''))) = 0 then raise exception 'Escribe el nombre.' using errcode='P0001'; end if;
    k := 'W-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)); insert into public.crm_clientes(id,nombre,origen,tocado) values (k,trim(p->>'nombre'),'Panel web',true); end if;
  select * into a from public.crm_clientes where id = k for update; if not found then raise exception 'Cliente no encontrado' using errcode='P0001'; end if;
  d := jsonb_populate_record(a, p); if length(trim(coalesce(d.nombre,''))) = 0 then raise exception 'Escribe el nombre.' using errcode='P0001'; end if;
  update public.crm_clientes set nombre=trim(d.nombre), categoria=d.categoria, clases=d.clases, telefono=d.telefono, correo=d.correo, tipo_doc=d.tipo_doc, documento=d.documento, direccion=d.direccion, ciudad=d.ciudad, contacto=d.contacto, notas=coalesce(d.notas,''), tocado=true where id = k; return k; end $$;

-- ---------- cotizaciones ----------
create function public.equipo_cotizar(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare k text; i jsonb; n int := 0; s numeric := 0; t numeric; c numeric := 0; vc numeric := 0; x numeric; begin perform public.solo_equipo();
  if length(trim(coalesce(p->>'cliente',''))) = 0 then raise exception 'Escribe el cliente.' using errcode='P0001'; end if;
  if jsonb_array_length(coalesce(p->'items','[]')) not between 1 and 200 then raise exception 'Agrega al menos un producto.' using errcode='P0001'; end if;
  k := 'CTW' || lpad(nextval('public.cotizacion_numero')::text,3,'0');
  insert into public.cotizaciones(numero,cliente,documento,correo,celular,notas,forma_pago,vence) values (k,trim(p->>'cliente'),coalesce(p->>'documento',''),coalesce(p->>'correo',''),coalesce(p->>'celular',''),coalesce(p->>'notas',''),coalesce(p->>'forma_pago',''),(now() at time zone 'America/Lima')::date + least(greatest(coalesce((p->>'dias')::int,30),1),365));
  for i in select * from jsonb_array_elements(p->'items') loop n := n + 1;
    if coalesce((i->>'cantidad')::numeric,0) <= 0 or coalesce((i->>'precio')::numeric,-1) < 0 or coalesce((i->>'descuento')::numeric,0) not between 0 and 1 or length(trim(coalesce(i->>'producto',''))) = 0 then raise exception 'Revisa la línea %: cantidad, precio o descuento.', n using errcode='P0001'; end if;
    t := round((i->>'cantidad')::numeric * (i->>'precio')::numeric * (1 - coalesce((i->>'descuento')::numeric,0)), 2); s := s + t;
    insert into public.cotizacion_items(numero,orden,lista_id,variante_id,producto,codigo,proveedor,entrega,cantidad,precio,descuento,total)
      select k,n,l.id,coalesce(l.variante_id,l.producto_id),trim(i->>'producto'),coalesce(l.codigo,''),coalesce(l.proveedor,''),case when i->>'entrega' = 'Stock' then 'Stock' else 'A pedido' end,(i->>'cantidad')::numeric,(i->>'precio')::numeric,coalesce((i->>'descuento')::numeric,0),t from (select 1) u left join public.lista_precios l on l.id = i->>'lista_id';
    select coalesce(lima_real,lima) into x from public.lista_costos where id = i->>'lista_id'; if x is not null then c := c + x * (i->>'cantidad')::numeric; vc := vc + t / 1.18; end if;
  end loop;
  update public.cotizaciones set total = s, subtotal = round(s / 1.18, 2) where numero = k;
  if vc > 0 then insert into public.cotizaciones_costos(numero,ganancia,margen) values (k, vc - c, (vc - c) / vc); end if;
  return k; end $$;
create function public.equipo_cotizacion_estado(p_numero text, p_estado text) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.solo_equipo(); if p_estado not in ('Borrador','Enviada','Aceptada','Anulada') then raise exception 'Estado no válido' using errcode='P0001'; end if;
  update public.cotizaciones set estado = p_estado where numero = p_numero and origen = 'panel'; if not found then raise exception 'Las cotizaciones del Sheets se cambian allá.' using errcode='P0001'; end if; end $$;
-- Misma regla que el cotizador: una orden por proveedor con lo que va a pedido.
create function public.equipo_cotizacion_ordenes(p_numero text) returns int language plpgsql security definer set search_path = '' as $$
declare c public.cotizaciones; g record; k text; n int := 0; begin perform public.solo_equipo();
  select * into c from public.cotizaciones where numero = p_numero and origen = 'panel' for update; if not found then raise exception 'Las cotizaciones del Sheets crean su orden allá.' using errcode='P0001'; end if;
  if exists (select 1 from public.ordenes where cotizacion = p_numero) then raise exception 'Esta cotización ya tiene órdenes.' using errcode='P0001'; end if;
  for g in select proveedor, sum(total) valor, string_agg(trim_scale(cantidad) || ' × ' || producto || case when codigo <> '' then ' (' || codigo || ')' else '' end, E'\n' order by orden) productos from public.cotizacion_items where numero = p_numero and entrega = 'A pedido' group by proveedor loop
    k := public.equipo_orden(null, jsonb_build_object('cliente',c.cliente,'whatsapp',c.celular,'correo',c.correo,'productos',g.productos,'proveedor',g.proveedor,'valor',g.valor,'cotizacion',p_numero)); n := n + 1; end loop;
  if n = 0 then raise exception 'No hay líneas a pedido en esta cotización.' using errcode='P0001'; end if; return n; end $$;

-- ---------- inicio del panel ----------
create function public.panel_inicio(p_desde date, p_hasta date) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare d int := p_hasta - p_desde + 1; por_mes boolean := p_hasta - p_desde > 62; prueba boolean := coalesce((select valor from public.ajustes where clave = 'modo_prueba') = 'true'::jsonb, true); r jsonb; begin perform public.solo_equipo();
  with l as (
      select pedido, linea, fecha, total, producto, cantidad, precio, medio_pago medio, entrega, distrito, clave, 'Tiendada' canal from public.ventas where fecha between least(p_desde - d, (p_desde - interval '1 year')::date) and p_hasta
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
    'desde', (select min(fecha) from public.ventas), 'hasta', case when prueba then (select max(fecha) from public.ventas) end,
    'ordenes', (select coalesce(jsonb_agg(x),'[]') from (select estado n, count(*) u, coalesce(sum(valor),0) v, coalesce(sum(valor*(1-pagado)),0) saldo from public.ordenes where estado not in ('Entregado','CANCELADO') group by 1) x),
    'llegadas', (select coalesce(jsonb_agg(x order by eta),'[]') from (select eta, count(*) u, string_agg(distinct nullif(proveedor,''),', ') p from public.ordenes where estado not in ('Entregado','CANCELADO','En almacén') and eta is not null group by 1) x),
    'meses', (select coalesce(jsonb_agg(jsonb_build_object('a',anio,'m',mes,'c',clave,'v',valor)),'[]') from public.indicadores where anio >= extract(year from p_hasta)::int - 1)) into r; return r; end $$;

-- ---------- correos al cliente: se preparan, no salen solos ----------
create function public.preparar_correo() returns trigger language plpgsql security definer set search_path = '' as $$
begin if tg_op = 'INSERT' then insert into public.correos(pedido_id,tipo) values (new.id,'recibido') on conflict do nothing;
  elsif new.estado is distinct from old.estado and new.estado <> 'pendiente' then insert into public.correos(pedido_id,tipo) values (new.id,new.estado) on conflict do nothing; end if; return new; end $$;
create trigger pedidos_correo after insert or update of estado on public.pedidos for each row execute function public.preparar_correo();

-- ---------- comprobantes en la demo de Nubefact ----------
create function public.equipo_numerar(p_id bigint, p_serie text) returns int language plpgsql security definer set search_path = '' as $$
declare c public.comprobantes; begin if not public.es_admin() then raise exception 'Solo un administrador.' using errcode='P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('comprobante')); select * into c from public.comprobantes where id = p_id for update; if not found then raise exception 'Comprobante no encontrado' using errcode='P0001'; end if;
  if c.numero is null or c.serie <> p_serie then update public.comprobantes set serie = p_serie, numero = (select coalesce(max(numero),0)+1 from public.comprobantes where serie = p_serie and tipo = c.tipo) where id = p_id returning * into c; end if; return c.numero; end $$;
create function public.equipo_comprobante(p_id bigint, p_enlace text, p_error text) returns void language plpgsql security definer set search_path = '' as $$
begin if not public.es_admin() then raise exception 'Solo un administrador.' using errcode='P0001'; end if; update public.comprobantes set enlace = p_enlace, error = p_error where id = p_id and estado = 'prueba'; end $$;

revoke execute on function public.equipo_numerar(bigint,text), public.equipo_comprobante(bigint,text,text) from public, anon, authenticated;
grant execute on function public.equipo_numerar(bigint,text), public.equipo_comprobante(bigint,text,text) to authenticated;
revoke execute on function public.equipo_clave_sync(), public.importar_negocio(text,text,jsonb,timestamptz,boolean), public.equipo_orden(text,jsonb), public.equipo_crm(text,jsonb), public.equipo_cotizar(jsonb), public.equipo_cotizacion_estado(text,text), public.equipo_cotizacion_ordenes(text), public.panel_inicio(date,date), public.preparar_correo() from public, anon, authenticated;
grant execute on function public.equipo_clave_sync(), public.equipo_orden(text,jsonb), public.equipo_crm(text,jsonb), public.equipo_cotizar(jsonb), public.equipo_cotizacion_estado(text,text), public.equipo_cotizacion_ordenes(text), public.panel_inicio(date,date) to authenticated;
grant execute on function public.importar_negocio(text,text,jsonb,timestamptz,boolean) to anon, authenticated;
