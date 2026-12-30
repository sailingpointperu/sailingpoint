-- Precio menor desde cierta cantidad de una misma opción. Tramos: [{"desde":15,"precio":1.20}]. Nunca sube el precio vigente.
alter table public.productos add column por_cantidad jsonb not null default '[]' check (jsonb_typeof(por_cantidad) = 'array');

create function public.precio_por(p_base numeric, p_tramos jsonb, p_n int) returns numeric language sql immutable set search_path = '' as $$
  select least(p_base, (select min((t->>'precio')::numeric) from jsonb_array_elements(coalesce(p_tramos,'[]')) t where (t->>'desde')::int <= p_n)) $$;
revoke execute on function public.precio_por(numeric,jsonb,int) from public, anon, authenticated;

do $$ declare q text := pg_get_functiondef('public.armar_pedido(jsonb,text,numeric)'::regprocedure); begin
  q := replace(q, 'v_precio := coalesce(v.oferta, v.precio);', 'v_precio := public.precio_por(coalesce(v.oferta, v.precio), pr.por_cantidad, r.cantidad);');
  if q !~ 'precio_por' then raise exception 'armar_pedido() cambió: revisar'; end if; execute q; end $$;

do $$ declare q text := pg_get_functiondef('public.catalogo()'::regprocedure); begin
  q := replace(q, '''video'',p.video,', '''video'',p.video,''porCantidad'',case when p.cotizar then ''[]''::jsonb else p.por_cantidad end,');
  if q !~ 'porCantidad' then raise exception 'catalogo() cambió: revisar'; end if; execute q; end $$;

create function public.equipo_por_cantidad(p_id text, p_tramos jsonb) returns void language plpgsql security invoker set search_path = '' as $$
begin perform public.solo_equipo();
  if exists (select 1 from jsonb_to_recordset(p_tramos) as t(desde numeric, precio numeric) where t.desde is null or t.desde <> trunc(t.desde) or t.desde not between 2 and 1000 or t.precio is null or t.precio <= 0) then
    raise exception 'Revisa los precios por cantidad: desde 2 unidades y con un precio mayor que cero.' using errcode='P0001'; end if;
  update public.productos set por_cantidad = (select coalesce(jsonb_agg(jsonb_build_object('desde',x.d,'precio',x.c) order by x.d),'[]')
    from (select t.desde::int d, min(round(t.precio,2)) c from jsonb_to_recordset(p_tramos) as t(desde numeric, precio numeric) group by 1) x) where id = p_id; end $$;
revoke execute on function public.equipo_por_cantidad(text,jsonb) from public, anon; grant execute on function public.equipo_por_cantidad(text,jsonb) to authenticated;

-- Guarda la ficha completa de una vez, todo o nada: así el editor nunca se recarga con datos a medias.
create function public.equipo_guardar_ficha(p jsonb, p_extra jsonb, p_tramos jsonb) returns text language plpgsql security invoker set search_path = '' as $$
declare v_id text := public.equipo_guardar_producto(p); begin
  perform public.equipo_ficha_extra(v_id, p_extra); perform public.equipo_por_cantidad(v_id, p_tramos); return v_id; end $$;
revoke execute on function public.equipo_guardar_ficha(jsonb,jsonb,jsonb) from public, anon; grant execute on function public.equipo_guardar_ficha(jsonb,jsonb,jsonb) to authenticated;
