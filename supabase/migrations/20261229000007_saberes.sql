-- Lo que el equipo le enseña al asistente: respuestas aprobadas y la página de la wiki apta para clientes.
create table public.saberes (id bigint generated always as identity primary key, tipo text not null default 'respuesta' check (tipo in ('respuesta','pagina')), pregunta text not null check (length(trim(pregunta)) between 3 and 500), respuesta text not null check (length(trim(respuesta)) between 2 and 20000), activo boolean not null default false,
  consulta_id uuid references public.consultas(id) on delete set null, aprobado_por uuid, aprobado_en timestamptz, creado timestamptz not null default now(), actualizado timestamptz not null default now());
create index on public.saberes (consulta_id);

-- Devuelve por qué un texto NO puede llegar al asistente, o null si está limpio. No reemplaza la revisión de una persona.
create function public.revisar_saber(p_texto text, p_consulta uuid default null) returns text language plpgsql stable security definer set search_path = '' as $$
declare t text := public.clave_texto(p_texto); limpio text; x text; c record; begin
  if t ~ '\m(exw|fob|cif|markup|margen|margenes|ganancia|ganancias|utilidad|rentabilidad|costeo|lima real|precio socio|precio de socio|precio mayorista|precio (de |del )?proveedor|nos (cuesta|cuestan|costo|vende|venden|sale a))\M' then return 'Menciona costos, márgenes o precios de proveedor.'; end if;
  if regexp_replace(t, '\msin costo( adicional| alguno)?\M|\mcostos? (de |del )?(envio|envios|delivery|recojo|adicional|extra)\M', '', 'g') ~ '\m(costo|costos)\M' then return 'Menciona costos. Si es el precio para el cliente, escribe «precio».'; end if;
  if replace(t, 'sailingpointperu@gmail.com', '') ~ '[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]' then return 'Contiene un correo.'; end if;
  limpio := regexp_replace(t, '(\+?51[ -]?)?(962[ -]?007[ -]?830|966[ -]?629[ -]?455)', '', 'g');
  if limpio ~ '\d([ .-]?\d){7,}' then return 'Contiene un teléfono, documento o número de cuenta.'; end if;
  if t ~ '\m(sp|ct|spw)[ #-]?\d{2,}\M' then return 'Contiene el número de una orden, cotización o pedido.'; end if;
  select k into x from regexp_split_to_table(t, '[^a-z0-9._/-]+') k where length(k) >= 5 and k ~ '\d' and k !~ '^ilca-?\d$' and (exists (select 1 from public.inventario i where lower(i.codigo) = trim(both '.-/' from k)) or exists (select 1 from public.lista_precios l where lower(l.codigo) = trim(both '.-/' from k))) limit 1;
  if x is not null then return 'Contiene un código interno: ' || x || '.'; end if;
  t := ' ' || trim(regexp_replace(t, '[^a-z0-9]+', ' ', 'g')) || ' ';
  if exists (select 1 from (select trim(regexp_replace(clave, '[^a-z0-9]+', ' ', 'g')) n from public.crm_clientes) q where n like '% %' and length(n) >= 8 and n not like '%sailing point%' and n not in ('renzo sanguineti','caterina romero','sergio silva') and position(' ' || n || ' ' in t) > 0) then return 'Contiene el nombre de un cliente.'; end if;
  if p_consulta is not null then select nombre, contacto into c from public.consultas where id = p_consulta;
    if exists (select 1 from regexp_split_to_table(regexp_replace(public.clave_texto(coalesce(c.nombre,'')), '[^a-z0-9 ]', '', 'g'), ' ') n where length(n) >= 3 and position(' ' || n || ' ' in t) > 0) then return 'Contiene el nombre de quien preguntó. Escribe la pregunta de forma general.'; end if; end if;
  return null; end $$;

create function public.cuidar_saber() returns trigger language plpgsql security definer set search_path = '' as $$
declare m text := public.revisar_saber(new.pregunta || E'\n' || new.respuesta, new.consulta_id); begin
  if m is not null and (tg_op = 'INSERT' or new.activo or new.pregunta <> old.pregunta or new.respuesta <> old.respuesta) then raise exception 'No se puede usar en el asistente. %', m using errcode = 'P0001'; end if;
  new.actualizado := now();
  if new.activo and (tg_op = 'INSERT' or not old.activo or new.pregunta <> old.pregunta or new.respuesta <> old.respuesta) then new.aprobado_por := auth.uid(); new.aprobado_en := now(); end if;
  return new; end $$;
create trigger cuidar before insert or update on public.saberes for each row execute function public.cuidar_saber();

alter table public.saberes enable row level security;
revoke all on public.saberes from anon, authenticated;
grant select on public.saberes to authenticated;
grant insert (tipo, pregunta, respuesta, activo, consulta_id), update (pregunta, respuesta, activo) on public.saberes to authenticated;
create policy equipo_lee on public.saberes for select to authenticated using ((select public.es_equipo()));
create policy equipo_crea on public.saberes for insert to authenticated with check ((select public.es_equipo()));
create policy equipo_cambia on public.saberes for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()));

insert into public.ajustes(clave, valor, publico) values ('asistente_sitios', '"sailing.org, ilcasailing.org, optiworld.org, sunfishclass.org, snipe.org, j24class.org, optiparts.com, harken.com, ronstan.com"', false) on conflict do nothing;

-- Lo único que lee el asistente. Se revisa otra vez al leer: si algo aprobado dejó de estar limpio, no sale.
create function public.saber_asistente() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('sitios', coalesce((select valor #>> '{}' from public.ajustes where clave = 'asistente_sitios'), ''),
    'saberes', coalesce((select jsonb_agg(jsonb_build_object('tipo', tipo, 'pregunta', pregunta, 'respuesta', respuesta) order by tipo, id) from (select * from public.saberes where activo order by (tipo = 'pagina') desc, actualizado desc limit 150) s where public.revisar_saber(pregunta || E'\n' || respuesta, consulta_id) is null), '[]'::jsonb)) $$;
-- Para el panel: qué aprobados quedaron frenados y por qué.
create function public.saberes_frenados() returns table(id bigint, motivo text) language plpgsql stable security definer set search_path = '' as $$
begin perform public.solo_equipo(); return query select q.i, q.m from (select s.id i, public.revisar_saber(s.pregunta || E'\n' || s.respuesta, s.consulta_id) m from public.saberes s where s.activo) q where q.m is not null; end $$;
revoke execute on function public.revisar_saber(text,uuid), public.cuidar_saber(), public.saber_asistente(), public.saberes_frenados() from public, anon, authenticated;
grant execute on function public.saber_asistente() to anon, authenticated;
grant execute on function public.saberes_frenados() to authenticated;
