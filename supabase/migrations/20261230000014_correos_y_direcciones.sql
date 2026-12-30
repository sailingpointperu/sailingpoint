-- Correos del pedido que salen solos (apagado hasta el visto bueno), límite del buscador de direcciones y constancia del permiso de publicidad.
create or replace function public.permiso(p_que text, p_visitante text) returns boolean language plpgsql security definer set search_path = '' as $$
declare m int := case p_que when 'pedido' then 40 when 'cupon' then 25 when 'aviso' then 20 when 'codigo' then 15 when 'resena' then 20 when 'busqueda' then 300 when 'reclamo' then 10 when 'direccion' then 200 end; begin
  if m is null then return false; end if; return public.usar_cupo(p_que || ':' || md5(coalesce(p_visitante,'')), m); end $$;

alter table public.clientes add column publicidad_en timestamptz;
create function public.anotar_publicidad() returns trigger language plpgsql set search_path = '' as $$
begin if new.acepta_publicidad and (tg_op = 'INSERT' or not old.acepta_publicidad) then new.publicidad_en := now(); elsif not new.acepta_publicidad then new.publicidad_en := null; end if; return new; end $$;
create trigger clientes_publicidad before insert or update of acepta_publicidad on public.clientes for each row execute function public.anotar_publicidad();

alter table public.correos add column intentos int not null default 0, add column proximo timestamptz;
alter table public.correos drop constraint correos_estado_check;
alter table public.correos add constraint correos_estado_check check (estado in ('preparado','enviado','error','omitido'));
insert into public.ajustes(clave, valor, publico) values ('correos_automaticos','false',false) on conflict do nothing;
insert into public.claves_tareas values ('correos', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

-- Entrega los correos por enviar y aparta su siguiente intento. Los de hace más de dos días no salen, para no mandar avisos viejos al encenderlo.
create function public.tareas_correos(p_clave text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.correos; out jsonb := '[]'; begin
  if not exists (select 1 from public.claves_tareas where nombre = 'correos' and clave = p_clave) then raise exception 'Sin permiso' using errcode='42501'; end if;
  if (select valor from public.ajustes where clave = 'correos_automaticos') is distinct from 'true'::jsonb then return out; end if;
  -- Si el pago entró enseguida, basta con el correo de pago confirmado.
  update public.correos x set estado = 'omitido' from public.pedidos p where p.id = x.pedido_id and x.tipo in ('recibido','envio_listo') and x.estado in ('preparado','error') and p.estado <> 'pendiente';
  for c in select * from public.correos where estado in ('preparado','error') and intentos < 6 and creado > now() - interval '2 days' and coalesce(proximo, creado + case when tipo = 'recibido' then interval '2 minutes' else interval '0' end) <= now() order by id limit 10 for update skip locked loop
    update public.correos set intentos = intentos + 1, proximo = now() + interval '5 minutes' * power(3, least(c.intentos, 5)) where id = c.id;
    out := out || (select jsonb_build_object('id', c.id, 'tipo', c.tipo, 'prueba', (select valor from public.ajustes where clave = 'modo_prueba') is distinct from 'false'::jsonb, 'pedido', to_jsonb(p) || jsonb_build_object('pedido_items', (select jsonb_agg(to_jsonb(i) order by i.id) from public.pedido_items i where i.pedido_id = p.id))) from public.pedidos p where p.id = c.pedido_id);
  end loop; return out; end $$;
create function public.tarea_correo(p_clave text, p_id bigint, p_para text, p_error text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.claves_tareas where nombre = 'correos' and clave = p_clave) then raise exception 'Sin permiso' using errcode='42501'; end if;
  update public.correos set estado = case when p_error is null then 'enviado' else 'error' end, enviado_a = case when p_error is null then p_para else enviado_a end, error = left(p_error,300), enviado_en = case when p_error is null then now() else enviado_en end where id = p_id and estado <> 'enviado'; end $$;
create function public.llamar_correos() returns text language plpgsql security definer set search_path = '' as $$
declare u text := (select valor #>> '{}' from public.ajustes where clave = 'web_url'); r int; begin
  if (select valor from public.ajustes where clave = 'correos_automaticos') is distinct from 'true'::jsonb or coalesce(u,'') !~ '^https://' then return 'apagado'; end if;
  if not exists (select 1 from public.correos where estado in ('preparado','error') and intentos < 6 and creado > now() - interval '2 days') then return 'nada'; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '50');
  select status into r from extensions.http_post(rtrim(u,'/') || '/api/tareas/correos', jsonb_build_object('clave', (select clave from public.claves_tareas where nombre = 'correos'))::text, 'application/json');
  return r::text; exception when others then return left(sqlerrm, 200); end $$;

revoke execute on function public.anotar_publicidad(), public.tareas_correos(text), public.tarea_correo(text,bigint,text,text), public.llamar_correos() from public, anon, authenticated;
grant execute on function public.tareas_correos(text), public.tarea_correo(text,bigint,text,text) to anon, authenticated;
grant execute on function public.llamar_correos() to service_role;
do $$ begin perform cron.schedule('correos', '* * * * *', 'select public.llamar_correos()'); exception when others then raise notice 'sin pg_cron: %', sqlerrm; end $$;
