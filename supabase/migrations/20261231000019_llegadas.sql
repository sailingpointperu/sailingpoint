-- «Nuevamente en stock a partir del…»: enlaza lo que viene libre en las importaciones con las variantes agotadas de la web.
-- Fecha = la que ponga el equipo o, si no, 10 días después de la llegada estimada de las órdenes de esa importación (lo mismo que prometen los correos de órdenes).
alter table public.importaciones add column web_fecha date;
alter table public.importacion_unidades add column clave text generated always as (upper(coalesce(nullif(trim(codigo), ''), producto || '|' || color || '|' || talla))) stored;
create index on public.importacion_unidades (clave);
-- variante_id null = el equipo dijo que no corresponde a ningún producto de la web.
create table public.importacion_enlaces (clave text primary key, variante_id text references public.variantes(id) on delete cascade, creado timestamptz not null default now());
create index on public.importacion_enlaces (variante_id);
alter table public.importacion_enlaces enable row level security;
revoke all on public.importacion_enlaces from anon, authenticated; grant select on public.importacion_enlaces to authenticated;
create policy equipo_lee on public.importacion_enlaces for select to authenticated using ((select public.es_equipo()));

create view public.importacion_fechas with (security_invoker = true) as
  select i.pedido, i.web_fecha, a.automatica, coalesce(i.web_fecha, a.automatica) as fecha from public.importaciones i left join lateral (
    select max(o.eta)::date + 10 as automatica from public.importacion_unidades u join public.ordenes o on o.codigo = any(u.ordenes)
    where u.pedido = i.pedido and o.eta is not null and o.estado in ('Importación confirmada','Retraso logístico')) a on true
  where i.llego is null and i.estado !~* '^archivad';
-- Lo que el equipo enlazó; si no, el mismo código en los dos lados (los de Optiparts llevan «OP» delante en la web).
create view public.importacion_productos with (security_invoker = true) as
  select u.id, coalesce(e.variante_id, case when e.clave is null then a.variante_id end) as variante_id, e.clave is not null as a_mano
  from public.importacion_unidades u left join public.importacion_enlaces e on e.clave = u.clave
  left join lateral (select min(i.variante_id) as variante_id from public.inventario i where u.codigo <> ''
    and regexp_replace(upper(i.codigo), '[^A-Z0-9]', '', 'g') in (regexp_replace(upper(u.codigo), '[^A-Z0-9]', '', 'g'), 'OP' || regexp_replace(upper(u.codigo), '[^A-Z0-9]', '', 'g')) having count(*) = 1) a on true;
create view public.llegadas with (security_invoker = true) as
  select p.variante_id, min(f.fecha) as fecha from public.importacion_unidades u join public.importacion_productos p on p.id = u.id join public.importacion_fechas f on f.pedido = u.pedido
  where u.estado = 'libre' and u.cantidad > 0 and p.variante_id is not null and f.fecha >= (now() at time zone 'America/Lima')::date group by p.variante_id;
revoke all on public.importacion_fechas, public.importacion_productos, public.llegadas from anon, authenticated;
grant select on public.importacion_fechas, public.importacion_productos, public.llegadas to authenticated;

create function public.equipo_enlazar(p_clave text, p_variante text) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.solo_equipo();
  if not exists (select 1 from public.importacion_unidades where clave = p_clave) then raise exception 'Esa línea ya no está en las importaciones.' using errcode='P0001'; end if;
  if p_variante is not null and not exists (select 1 from public.variantes where id = p_variante) then raise exception 'Ese producto ya no existe.' using errcode='P0001'; end if;
  insert into public.importacion_enlaces(clave, variante_id) values (p_clave, p_variante) on conflict (clave) do update set variante_id = excluded.variante_id, creado = now(); end $$;
create function public.equipo_fecha_web(p_pedido text, p_fecha date) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.solo_equipo(); update public.importaciones set web_fecha = p_fecha where pedido = p_pedido;
  if not found then raise exception 'Esa importación ya no está.' using errcode='P0001'; end if; end $$;
revoke execute on function public.equipo_enlazar(text, text), public.equipo_fecha_web(text, date) from public, anon;
grant execute on function public.equipo_enlazar(text, text), public.equipo_fecha_web(text, date) to authenticated;

-- El catálogo público solo recibe la fecha, y solo de variantes agotadas.
do $$ declare q text := pg_get_functiondef('public.catalogo()'::regprocedure); begin
  q := replace(q, '''categorias'', (select', '''llegadas'', (select coalesce(jsonb_object_agg(l.variante_id, l.fecha),''{}''::jsonb) from public.llegadas l join public.disponible d on d.variante_id = l.variante_id where d.unidades <= 0), ''categorias'', (select');
  if q !~ '''llegadas''' then raise exception 'catalogo() cambió: revisar'; end if; execute q; end $$;
