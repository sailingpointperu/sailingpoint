-- Lo que viene en camino, copiado de la hoja «Importaciones en curso». Solo lectura para el equipo; sin costos del proveedor.
create table public.importaciones (pedido text primary key, orden int not null default 0, proveedor text not null default '', fecha date, llegada text not null default '', llego date, estado text not null default '', carga timestamptz not null default now());
create table public.importacion_unidades (
  id text primary key, orden int not null default 0, pedido text not null, codigo text not null default '', producto text not null, color text not null default '', talla text not null default '', personalizacion text not null default '',
  cantidad numeric(10,2) not null default 0, ordenes text[] not null default '{}', cliente text not null default '', estado text not null check (estado in ('libre','reservado','dudoso')), nota text not null default '', carga timestamptz not null default now());
create index on public.importacion_unidades using gin (ordenes); create index on public.importacion_unidades (pedido);
create table public.ordenes_sin_cubrir (id text primary key, codigo text not null, pidio text not null default '', motivo text not null default '', carga timestamptz not null default now());
create index on public.ordenes_sin_cubrir (codigo);

do $$ declare t text; begin
  foreach t in array array['importaciones','importacion_unidades','ordenes_sin_cubrir'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); execute format('grant select on public.%I to authenticated', t);
    execute format('create policy equipo_lee on public.%I for select to authenticated using ((select public.es_equipo()))', t); end loop; end $$;

do $$ declare q text := pg_get_functiondef('public.importar_negocio(text,text,jsonb,timestamptz,boolean)'::regprocedure); a text := 'else raise exception ''Tipo no válido'''; begin
  if position(a in q) = 0 then raise exception 'importar_negocio() cambió: revisar'; end if;
  q := replace(q, a, $q$elsif p_tipo = 'importaciones' then
    insert into public.importaciones(pedido,orden,proveedor,fecha,llegada,llego,estado) select pedido,coalesce(orden,0),coalesce(proveedor,''),fecha,coalesce(llegada,''),llego,coalesce(estado,'') from jsonb_populate_recordset(null::public.importaciones, p_filas)
    on conflict (pedido) do update set (orden,proveedor,fecha,llegada,llego,estado,carga) = (excluded.orden,excluded.proveedor,excluded.fecha,excluded.llegada,excluded.llego,excluded.estado,now());
    if p_fin then delete from public.importaciones where carga < p_inicio; get diagnostics q = row_count; end if;
  elsif p_tipo = 'importacion_unidades' then
    insert into public.importacion_unidades(id,orden,pedido,codigo,producto,color,talla,personalizacion,cantidad,ordenes,cliente,estado,nota)
      select id,coalesce(orden,0),pedido,coalesce(codigo,''),producto,coalesce(color,''),coalesce(talla,''),coalesce(personalizacion,''),coalesce(cantidad,0),coalesce(ordenes,'{}'),coalesce(cliente,''),estado,coalesce(nota,'') from jsonb_populate_recordset(null::public.importacion_unidades, p_filas)
    on conflict (id) do update set (orden,pedido,codigo,producto,color,talla,personalizacion,cantidad,ordenes,cliente,estado,nota,carga) = (excluded.orden,excluded.pedido,excluded.codigo,excluded.producto,excluded.color,excluded.talla,excluded.personalizacion,excluded.cantidad,excluded.ordenes,excluded.cliente,excluded.estado,excluded.nota,now());
    if p_fin then delete from public.importacion_unidades where carga < p_inicio; get diagnostics q = row_count; end if;
  elsif p_tipo = 'sin_cubrir' then
    insert into public.ordenes_sin_cubrir(id,codigo,pidio,motivo) select id,codigo,coalesce(pidio,''),coalesce(motivo,'') from jsonb_populate_recordset(null::public.ordenes_sin_cubrir, p_filas)
    on conflict (id) do update set (codigo,pidio,motivo,carga) = (excluded.codigo,excluded.pidio,excluded.motivo,now());
    if p_fin then delete from public.ordenes_sin_cubrir where carga < p_inicio; get diagnostics q = row_count; end if;
  $q$ || a); execute q; end $$;
