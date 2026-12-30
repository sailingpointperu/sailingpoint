-- Características, tallas y video del producto; fotos de barcos; Instagram en la portada; cotización por correo; datos del cliente en el pago.
alter table public.productos add column caracteristicas jsonb not null default '[]' check (jsonb_typeof(caracteristicas) = 'array'), add column guia_tallas text[] not null default '{}', add column video text check (video ~ '^[A-Za-z0-9_-]{11}$');
alter table public.barcos add column imagen text;
alter table public.banners add column video text;
alter table public.banners drop constraint banners_grupo_check;
alter table public.banners add constraint banners_grupo_check check (grupo in ('principal','secundario','instagram'));
insert into public.ajustes(clave, valor, publico) values ('google_resenas','""',true) on conflict do nothing;

create or replace function public.permiso(p_que text, p_visitante text) returns boolean language plpgsql security definer set search_path = '' as $$
declare m int := case p_que when 'pedido' then 40 when 'cupon' then 25 when 'aviso' then 20 when 'codigo' then 15 when 'resena' then 20 when 'busqueda' then 300 when 'reclamo' then 10 when 'direccion' then 200 when 'cotizar' then 15 end; begin
  if m is null then return false; end if; return public.usar_cupo(p_que || ':' || md5(coalesce(p_visitante,'')), m); end $$;

create table public.solicitudes (
  id bigint generated always as identity primary key, nombre text not null, correo text not null, celular text not null default '', producto_id text references public.productos(id) on delete set null, producto text not null, detalle text not null default '',
  cantidad int not null default 1, mensaje text not null default '', estado text not null default 'nueva' check (estado in ('nueva','cotizada','respondida','descartada')), cotizacion text references public.cotizaciones(numero) on delete set null, nota text not null default '', creado timestamptz not null default now());
create index on public.solicitudes (creado desc); create index on public.solicitudes (cotizacion);
alter table public.solicitudes enable row level security;
revoke all on public.solicitudes from anon, authenticated; grant select on public.solicitudes to authenticated; grant update (estado, cotizacion, nota) on public.solicitudes to authenticated;
create policy equipo_lee on public.solicitudes for select to authenticated using ((select public.es_equipo()));
create policy equipo_cambia on public.solicitudes for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()));

create function public.pedir_cotizacion(p jsonb) returns bigint language plpgsql security definer set search_path = '' as $$
declare r public.productos; k bigint; c text := lower(trim(coalesce(p->>'correo',''))); n int; begin
  if length(trim(coalesce(p->>'nombre',''))) < 2 then raise exception 'Escribe tu nombre.' using errcode='P0001'; end if;
  if c !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' or length(c) > 200 then raise exception 'Revisa el correo.' using errcode='P0001'; end if;
  select * into r from public.productos where id = p->>'producto' and visible; if not found then raise exception 'Ese producto ya no está publicado.' using errcode='P0001'; end if;
  n := case when p->>'cantidad' ~ '^\d{1,4}$' then greatest(1, (p->>'cantidad')::int) else 1 end;
  if not public.usar_cupo('cotizaciones', 200) then raise exception 'Hoy no podemos recibir más solicitudes. Escríbenos por WhatsApp.' using errcode='P0001'; end if;
  insert into public.solicitudes(nombre, correo, celular, producto_id, producto, detalle, cantidad, mensaje)
    values (left(trim(p->>'nombre'),120), c, left(trim(coalesce(p->>'celular','')),30), r.id, r.nombre, left(trim(coalesce(p->>'detalle','')),200), n, left(trim(coalesce(p->>'mensaje','')),1000)) returning id into k;
  return k; end $$;

-- Al enviar la cotización, su solicitud queda respondida.
create function public.solicitud_respondida() returns trigger language plpgsql security definer set search_path = '' as $$
begin if new.estado in ('Enviada','Aceptada') and old.estado is distinct from new.estado then update public.solicitudes set estado = 'respondida' where cotizacion = new.numero and estado in ('nueva','cotizada'); end if; return new; end $$;
create trigger cotizacion_responde after update of estado on public.cotizaciones for each row execute function public.solicitud_respondida();
revoke execute on function public.solicitud_respondida() from public, anon, authenticated;

-- Datos para llenar el pago. Solo los de la persona que confirmó su correo con un código; si el CRM tiene ese correo en más de una ficha, no se usa.
create function public.mis_datos() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c text; p public.pedidos; e public.pedidos; f public.pedidos; m public.crm_clientes; begin
  select lower(email) into c from auth.users where id = auth.uid() and email_confirmed_at is not null; if c is null then return null; end if;
  select * into p from public.pedidos where lower(correo) = c order by creado desc limit 1;
  select * into e from public.pedidos where lower(correo) = c and entrega->>'tipo' = 'envio' order by creado desc limit 1;
  select * into f from public.pedidos where lower(correo) = c and comprobante->>'tipo' = 'factura' order by creado desc limit 1;
  if (select count(*) from public.crm_clientes where c in (lower(trim(correo)), lower(trim(correo_tiendada)))) = 1 then select * into m from public.crm_clientes where c in (lower(trim(correo)), lower(trim(correo_tiendada))); end if;
  return jsonb_build_object('correo', c, 'entrega', coalesce(p.entrega->>'tipo','recojo'), 'medio', coalesce(p.medio_pago,''), 'comprobante', coalesce(p.comprobante->>'tipo','boleta'), 'nombre', coalesce(p.nombre, m.nombre, ''), 'celular', coalesce(nullif(p.celular,''), m.telefono, ''),
    'distrito', coalesce(e.entrega->>'distrito', ''), 'direccion', coalesce(e.entrega->>'direccion', m.direccion, ''), 'referencia', coalesce(e.entrega->>'referencia', ''), 'ciudad', coalesce(m.ciudad, ''),
    'documento', coalesce(p.comprobante->>'numero', case when upper(m.tipo_doc) = 'DNI' then m.documento end, ''), 'tipo', case when p.comprobante->>'tipo' = 'boleta' and p.comprobante->>'numero' is not null then p.comprobante->>'documento' else 'DNI' end,
    'ruc', coalesce(f.comprobante->>'numero', case when upper(m.tipo_doc) = 'RUC' then m.documento end, ''), 'razon', coalesce(f.comprobante->>'razon', ''), 'fiscal', coalesce(f.comprobante->>'direccion', '')); end $$;

create function public.equipo_ficha_extra(p_id text, p jsonb) returns void language plpgsql security invoker set search_path = '' as $$
begin perform public.solo_equipo();
  if nullif(p->>'video','') is not null and p->>'video' !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'El video debe ser un enlace de YouTube.' using errcode='P0001'; end if;
  update public.productos set video = nullif(p->>'video',''), guia_tallas = array(select jsonb_array_elements_text(coalesce(p->'guia_tallas','[]'))),
    caracteristicas = (select coalesce(jsonb_agg(jsonb_build_object('nombre',left(trim(x->>'nombre'),60),'valor',left(trim(x->>'valor'),200))),'[]') from jsonb_array_elements(coalesce(p->'caracteristicas','[]')) x where trim(coalesce(x->>'nombre','')) <> '' and trim(coalesce(x->>'valor','')) <> '') where id = p_id; end $$;

do $$ declare q text := pg_get_functiondef('public.catalogo()'::regprocedure); begin
  q := replace(q, '''imagenes'',p.imagenes,', '''imagenes'',p.imagenes,''caracteristicas'',p.caracteristicas,''tallas'',p.guia_tallas,''video'',p.video,');
  q := replace(q, 'jsonb_build_object(''slug'',slug,''nombre'',nombre) order by orden) from public.barcos', 'jsonb_build_object(''slug'',slug,''nombre'',nombre,''imagen'',imagen) order by orden) from public.barcos');
  if q !~ 'p\.guia_tallas' or q !~ '''imagen'',imagen\) order by orden\) from public\.barcos' then raise exception 'catalogo() cambió: revisar'; end if; execute q; end $$;

revoke execute on function public.pedir_cotizacion(jsonb), public.mis_datos(), public.equipo_ficha_extra(text,jsonb) from public, anon, authenticated;
grant execute on function public.pedir_cotizacion(jsonb) to anon, authenticated; grant execute on function public.mis_datos(), public.equipo_ficha_extra(text,jsonb) to authenticated;
