-- Consultas que el asistente pasa al equipo cuando no está seguro o el caso necesita a una persona.
create table public.consultas (id uuid primary key default gen_random_uuid(), resumen text not null, motivo text not null default 'dato', nombre text, contacto text, pagina text, charla jsonb not null default '[]', atendida boolean not null default false, nota text, creado timestamptz not null default now(), actualizado timestamptz not null default now());
create index on public.consultas (creado desc);
alter table public.consultas enable row level security;
revoke all on public.consultas from anon, authenticated;
grant select on public.consultas to authenticated;
grant update (atendida, nota) on public.consultas to authenticated;
create policy equipo_lee on public.consultas for select to authenticated using ((select public.es_equipo()));
create policy equipo_cambia on public.consultas for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()));

-- Crea la consulta o completa la que ya está abierta (p_id viene del mismo chat). Devuelve solo el identificador.
create function public.guardar_consulta(p_visitante text, p_id uuid, p_resumen text, p_motivo text, p_nombre text, p_contacto text, p_pagina text, p_charla jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid; ch jsonb := case when jsonb_typeof(p_charla) = 'array' and length(p_charla::text) < 40000 then p_charla else '[]'::jsonb end; begin
  if length(trim(coalesce(p_resumen,''))) < 3 then return null; end if;
  if not public.usar_cupo('consulta:' || md5(coalesce(p_visitante,'')), 20) or not public.usar_cupo('consultas', 300) then return null; end if;
  if p_id is not null then
    update public.consultas set resumen = left(trim(p_resumen),1000), nombre = coalesce(nullif(left(trim(p_nombre),120),''), nombre), contacto = coalesce(nullif(left(trim(p_contacto),160),''), contacto), charla = ch, actualizado = now() where id = p_id and not atendida returning id into r;
    if r is not null then return r; end if;
  end if;
  insert into public.consultas(resumen, motivo, nombre, contacto, pagina, charla) values (left(trim(p_resumen),1000), case when p_motivo in ('dato','reclamo','bote','pedido_especial','compra_grande','otro') then p_motivo else 'otro' end, nullif(left(trim(p_nombre),120),''), nullif(left(trim(p_contacto),160),''), nullif(left(p_pagina,200),''), ch) returning id into r;
  return r; end $$;
revoke execute on function public.guardar_consulta(text,uuid,text,text,text,text,text,jsonb) from public;
grant execute on function public.guardar_consulta(text,uuid,text,text,text,text,text,jsonb) to anon, authenticated;
