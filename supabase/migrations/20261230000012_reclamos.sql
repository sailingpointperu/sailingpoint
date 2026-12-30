-- Libro de Reclamaciones propio y reintento de comprobantes.

-- ---------- Libro de Reclamaciones (Anexo I del DS 011-2011-PCM, modificado por el DS 101-2022-PCM) ----------
-- El id es el enlace privado del consumidor. Las hojas de prueba llevan su propia numeración para no gastar la oficial.
create table public.reclamos (
  id uuid primary key default gen_random_uuid(), clave uuid unique, numero bigint not null, prueba boolean not null, creado timestamptz not null default now(), vence date not null,
  nombre text not null, domicilio text not null, tipo_doc text not null check (tipo_doc in ('DNI','CE','Pasaporte','RUC')), documento text not null, telefono text not null, correo text not null, apoderado jsonb,
  bien text not null check (bien in ('producto','servicio')), descripcion text not null, pedido text, monto numeric(12,2) check (monto >= 0), moneda text not null default 'USD' check (moneda in ('USD','PEN')),
  tipo text not null check (tipo in ('reclamo','queja')), detalle text not null, solicitud text not null, responder_por text not null default 'correo' check (responder_por in ('correo','carta')),
  quiere_copia boolean not null default false, copia text, acciones text, respuesta text, respondido date, respondido_por text, unique (prueba, numero));
create index on public.reclamos (creado desc);
alter table public.reclamos enable row level security; revoke all on public.reclamos from anon, authenticated;
grant select on public.reclamos to authenticated;
create policy equipo_lee on public.reclamos for select to authenticated using ((select public.es_equipo()));

-- 15 días hábiles de lunes a viernes. No descuenta feriados: la fecha sale igual o antes que la legal, nunca después.
create function public.sumar_habiles(p_desde date, p_dias int) returns date language plpgsql immutable set search_path = '' as $$
declare d date := p_desde; n int := 0; begin while n < p_dias loop d := d + 1; if extract(isodow from d) < 6 then n := n + 1; end if; end loop; return d; end $$;

create function public.crear_reclamo(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.reclamos; k uuid; pr boolean; hoy date := (now() at time zone 'America/Lima')::date; a jsonb := p->'apoderado';
  t text[] := array(select left(trim(regexp_replace(coalesce(p->>c,''), '[[:cntrl:]]+', ' ', 'g')), 300) from unnest(array['nombre','domicilio','documento','telefono','correo','descripcion','pedido']) with ordinality x(c,o) order by o);
  det text := left(trim(coalesce(p->>'detalle','')), 5000); sol text := left(trim(coalesce(p->>'solicitud','')), 3000); begin
  begin k := (p->>'clave')::uuid; exception when others then k := null; end;
  if k is null then raise exception 'Vuelve a cargar la página e inténtalo otra vez.' using errcode='P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('reclamo'));
  select * into r from public.reclamos where clave = k; if found then return r.id; end if;
  if length(t[1]) < 3 then raise exception 'Escribe tu nombre completo.' using errcode='P0001'; end if;
  if length(t[2]) < 5 then raise exception 'Escribe tu domicilio.' using errcode='P0001'; end if;
  if coalesce(p->>'tipo_doc','') not in ('DNI','CE','Pasaporte','RUC') or length(t[3]) not between 5 and 20 or (p->>'tipo_doc' = 'DNI' and t[3] !~ '^[0-9]{8}$') or (p->>'tipo_doc' = 'RUC' and t[3] !~ '^[0-9]{11}$') then raise exception 'Revisa el documento.' using errcode='P0001'; end if;
  if length(regexp_replace(t[4], '\D', '', 'g')) not between 6 and 15 then raise exception 'Revisa el teléfono.' using errcode='P0001'; end if;
  if t[5] !~ '^[^@[:space:]<>,;]+@[^@[:space:]<>,;]+\.[^@[:space:]<>,;]{2,}$' then raise exception 'Revisa el correo.' using errcode='P0001'; end if;
  if coalesce(p->>'bien','') not in ('producto','servicio') or length(t[6]) < 3 then raise exception 'Indica el producto o servicio.' using errcode='P0001'; end if;
  if coalesce(p->>'tipo','') not in ('reclamo','queja') then raise exception 'Elige si es un reclamo o una queja.' using errcode='P0001'; end if;
  if length(det) < 10 then raise exception 'Cuéntanos qué pasó.' using errcode='P0001'; end if; if length(sol) < 3 then raise exception 'Escribe qué solución pides.' using errcode='P0001'; end if;
  if (p->>'conforme') is distinct from 'true' then raise exception 'Confirma que estás conforme con lo escrito.' using errcode='P0001'; end if;
  if jsonb_typeof(a) = 'object' then
    a := jsonb_build_object('nombre', left(trim(coalesce(a->>'nombre','')),300), 'domicilio', left(trim(coalesce(a->>'domicilio','')),300), 'telefono', left(trim(coalesce(a->>'telefono','')),40), 'correo', left(trim(coalesce(a->>'correo','')),200));
    if length(a->>'nombre') < 3 or length(a->>'domicilio') < 5 or length(a->>'telefono') < 6 or a->>'correo' !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$' then raise exception 'Completa los datos del padre, madre o representante.' using errcode='P0001'; end if;
  else a := null; end if;
  if coalesce(p->>'monto','') <> '' and p->>'monto' !~ '^[0-9]{1,7}([.][0-9]{1,2})?$' then raise exception 'Revisa el monto.' using errcode='P0001'; end if;
  pr := (select valor from public.ajustes where clave = 'modo_prueba') is distinct from 'false'::jsonb;
  insert into public.reclamos(clave, numero, prueba, vence, nombre, domicilio, tipo_doc, documento, telefono, correo, apoderado, bien, descripcion, pedido, monto, moneda, tipo, detalle, solicitud, responder_por, quiere_copia)
    values (k, (select coalesce(max(numero),0)+1 from public.reclamos where prueba = pr), pr, public.sumar_habiles(hoy, 15), t[1], t[2], p->>'tipo_doc', t[3], t[4], t[5], a, p->>'bien', t[6], nullif(t[7],''), nullif(p->>'monto','')::numeric, case when p->>'moneda' = 'PEN' then 'PEN' else 'USD' end, p->>'tipo', det, sol, case when p->>'responder_por' = 'carta' then 'carta' else 'correo' end, coalesce(p->>'quiere_copia','') = 'true') returning * into r;
  return r.id; end $$;

create function public.ver_reclamo(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as
$$ select to_jsonb(r) - 'clave' - 'respondido_por' - 'copia' - case when r.respondido is null then array['acciones','respuesta'] else array[]::text[] end from public.reclamos r where id = p_id $$;
-- Deja constancia de si la copia pedida salió por correo.
create function public.reclamo_copia(p_id uuid, p_error text) returns void language sql security definer set search_path = '' as
$$ update public.reclamos set copia = coalesce(left(p_error,300),'enviada') where id = p_id and quiere_copia and copia is distinct from 'enviada' $$;
-- Sin fecha guarda un borrador; con fecha queda cerrado y ya no cambia.
create function public.equipo_responder_reclamo(p_id uuid, p_acciones text, p_respuesta text, p_fecha date) returns void language plpgsql security definer set search_path = '' as $$
declare r public.reclamos; begin
  if not public.es_equipo() then raise exception 'Sin permiso' using errcode='42501'; end if;
  select * into r from public.reclamos where id = p_id for update; if not found then raise exception 'No se encontró la hoja.' using errcode='P0001'; end if;
  if r.respondido is not null then raise exception 'Esta hoja ya fue respondida y no se puede cambiar.' using errcode='P0001'; end if;
  if p_fecha is not null and (length(trim(coalesce(p_respuesta,''))) < 10 or length(trim(coalesce(p_acciones,''))) < 3) then raise exception 'Completa las acciones y la respuesta antes de poner la fecha.' using errcode='P0001'; end if;
  if p_fecha is not null and (p_fecha > (now() at time zone 'America/Lima')::date or p_fecha < (r.creado at time zone 'America/Lima')::date) then raise exception 'Revisa la fecha de respuesta.' using errcode='P0001'; end if;
  update public.reclamos set acciones = nullif(trim(p_acciones),''), respuesta = nullif(trim(p_respuesta),''), respondido = p_fecha, respondido_por = case when p_fecha is not null then (select nombre from public.equipo where user_id = auth.uid()) end where id = p_id; end $$;

create or replace function public.permiso(p_que text, p_visitante text) returns boolean language plpgsql security definer set search_path = '' as $$
declare m int := case p_que when 'pedido' then 40 when 'cupon' then 25 when 'aviso' then 20 when 'codigo' then 15 when 'resena' then 20 when 'busqueda' then 300 when 'reclamo' then 10 end; begin
  if m is null then return false; end if; return public.usar_cupo(p_que || ':' || md5(coalesce(p_visitante,'')), m); end $$;

-- ---------- comprobantes: respuesta de SUNAT y reintentos ----------
-- aceptado: listo · en_proceso: se vuelve a consultar · rechazado / revisar: lo corrige una persona, no se reintenta solo.
alter table public.comprobantes add column sunat text check (sunat in ('aceptado','en_proceso','rechazado','revisar')), add column intentos int not null default 0, add column proximo timestamptz;
drop function public.equipo_comprobante(bigint,text,text);
create function public.equipo_comprobante(p_id bigint, p_enlace text, p_error text, p_sunat text default null) returns void language plpgsql security definer set search_path = '' as $$
begin if not public.es_admin() then raise exception 'Solo un administrador.' using errcode='P0001'; end if; update public.comprobantes set enlace = coalesce(p_enlace, enlace), error = p_error, sunat = p_sunat, intentos = intentos + 1 where id = p_id and estado = 'prueba'; end $$;

create table public.claves_tareas (nombre text primary key, clave text not null);
alter table public.claves_tareas enable row level security; revoke all on public.claves_tareas from anon, authenticated;
insert into public.claves_tareas values ('comprobantes', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));
-- Apagado hasta el visto bueno de Sailing Point.
insert into public.ajustes(clave, valor, publico) values ('emision_automatica','false',false), ('web_url','""',false) on conflict do nothing;

-- Entrega lo que toca emitir o consultar y aparta su siguiente intento, para que dos llamadas a la vez no tomen lo mismo.
create function public.tareas_comprobantes(p_clave text, p_series jsonb, p_demo boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.comprobantes; s text; out jsonb := '[]'; begin
  if not exists (select 1 from public.claves_tareas where nombre = 'comprobantes' and clave = p_clave) then raise exception 'Sin permiso' using errcode='42501'; end if;
  if (select valor from public.ajustes where clave = 'emision_automatica') is distinct from 'true'::jsonb then return out; end if;
  perform pg_advisory_xact_lock(hashtext('comprobante'));
  for c in select * from public.comprobantes where tipo <> 'nota_credito' and estado = any(case when p_demo then array['prueba'] else array['pendiente','error','emitido'] end) and (sunat is null or sunat = 'en_proceso') and intentos < 40 and coalesce(proximo, creado) <= now() order by coalesce(proximo, creado) limit 3 loop
    s := coalesce(c.serie, p_series->>c.tipo); if s is null then continue; end if;
    update public.comprobantes set serie = s, numero = coalesce(c.numero, (select coalesce(max(numero),0)+1 from public.comprobantes where serie = s and tipo = c.tipo)), intentos = intentos + 1, proximo = now() + least(interval '6 hours', interval '5 minutes' * power(2, least(c.intentos, 10))) where id = c.id;
    out := out || (select jsonb_build_object('id', x.id, 'tipo', x.tipo, 'serie', x.serie, 'numero', x.numero, 'intentos', c.intentos, 'pedido', to_jsonb(p) || jsonb_build_object('pedido_items', (select jsonb_agg(to_jsonb(i) order by i.id) from public.pedido_items i where i.pedido_id = p.id))) from public.comprobantes x join public.pedidos p on p.id = x.pedido_id where x.id = c.id);
  end loop; return out; end $$;
create function public.tarea_comprobante(p_clave text, p_id bigint, p_enlace text, p_error text, p_sunat text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.claves_tareas where nombre = 'comprobantes' and clave = p_clave) then raise exception 'Sin permiso' using errcode='42501'; end if;
  update public.comprobantes set enlace = coalesce(p_enlace, enlace), error = left(p_error,300), sunat = p_sunat, estado = case when estado = 'prueba' then estado when p_sunat in ('rechazado','revisar') then 'error' when coalesce(p_enlace, enlace) is not null then 'emitido' when p_error is not null then 'error' else estado end where id = p_id; end $$;
-- Cada 5 minutos avisa a la web, solo si la emisión automática está encendida.
create function public.llamar_tareas() returns text language plpgsql security definer set search_path = '' as $$
declare u text := (select valor #>> '{}' from public.ajustes where clave = 'web_url'); r int; begin
  if (select valor from public.ajustes where clave = 'emision_automatica') is distinct from 'true'::jsonb or coalesce(u,'') !~ '^https://' then return 'apagado'; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '50');
  select status into r from extensions.http_post(rtrim(u,'/') || '/api/tareas/comprobantes', jsonb_build_object('clave', (select clave from public.claves_tareas where nombre = 'comprobantes'))::text, 'application/json');
  return r::text; exception when others then return left(sqlerrm, 200); end $$;

revoke execute on function public.sumar_habiles(date,int), public.crear_reclamo(jsonb), public.ver_reclamo(uuid), public.reclamo_copia(uuid,text), public.equipo_responder_reclamo(uuid,text,text,date), public.equipo_comprobante(bigint,text,text,text), public.tareas_comprobantes(text,jsonb,boolean), public.tarea_comprobante(text,bigint,text,text,text), public.llamar_tareas() from public, anon, authenticated;
grant execute on function public.crear_reclamo(jsonb), public.ver_reclamo(uuid), public.reclamo_copia(uuid,text), public.tareas_comprobantes(text,jsonb,boolean), public.tarea_comprobante(text,bigint,text,text,text) to anon, authenticated;
grant execute on function public.equipo_responder_reclamo(uuid,text,text,date), public.equipo_comprobante(bigint,text,text,text) to authenticated;
grant execute on function public.sumar_habiles(date,int), public.llamar_tareas() to service_role;
do $$ begin perform cron.schedule('comprobantes', '*/5 * * * *', 'select public.llamar_tareas()'); exception when others then raise notice 'sin pg_cron: %', sqlerrm; end $$;
