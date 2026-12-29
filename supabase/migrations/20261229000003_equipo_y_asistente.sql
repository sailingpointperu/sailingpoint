-- Invitaciones del equipo, límites del asistente y estado de pedido por número + correo.
create policy admin_cambia on public.equipo for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
revoke insert, delete on public.equipo from authenticated;
revoke all on public.invitaciones, public.cupos from authenticated;

create function public.equipo_invitar(p_correo text, p_nombre text, p_rol text default 'equipo') returns text language plpgsql security definer set search_path = '' as $$
declare c text := encode(extensions.gen_random_bytes(12),'hex'); m text := lower(trim(p_correo)); begin
  if not public.es_admin() then raise exception 'Solo un administrador puede invitar.' using errcode='42501'; end if;
  if m !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' or length(trim(p_nombre)) < 2 then raise exception 'Revisa el nombre y el correo.' using errcode='P0001'; end if;
  insert into public.invitaciones(correo, nombre, rol, codigo_hash, vence) values (m, trim(p_nombre), p_rol, encode(extensions.digest(c,'sha256'),'hex'), now() + interval '7 days')
    on conflict (correo) do update set nombre=excluded.nombre, rol=excluded.rol, codigo_hash=excluded.codigo_hash, vence=excluded.vence, intentos=0, usada=null;
  return c; end $$;
-- La llama solo la función del servidor que crea el usuario.
create function public.usar_invitacion(p_correo text, p_codigo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.invitaciones; begin
  update public.invitaciones set intentos = intentos + 1 where correo = lower(trim(p_correo)) returning * into i;
  if not found or i.usada is not null or i.vence < now() or i.intentos > 10 or i.codigo_hash <> encode(extensions.digest(trim(p_codigo),'sha256'),'hex') then return null; end if;
  return jsonb_build_object('correo', i.correo, 'nombre', i.nombre, 'rol', i.rol); end $$;
create function public.cerrar_invitacion(p_correo text, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare i public.invitaciones; begin
  update public.invitaciones set usada = now() where correo = lower(trim(p_correo)) and usada is null returning * into i; if not found then raise exception 'Invitación no vigente'; end if;
  insert into public.equipo(user_id, correo, nombre, rol) values (p_user, i.correo, i.nombre, i.rol)
    on conflict (correo) do update set user_id=excluded.user_id, nombre=excluded.nombre, rol=excluded.rol, activo=true; end $$;
create function public.usuario_por_correo(p_correo text) returns uuid language sql stable security definer set search_path = '' as
$$ select id from auth.users where lower(email) = lower(trim(p_correo)) $$;

create function public.cupo_asistente(p_visitante text) returns boolean language sql security definer set search_path = '' as
$$ select public.usar_cupo('asis:' || md5(coalesce(p_visitante,'')), 40) and public.usar_cupo('asistente', 600) $$;
create function public.estado_pedido(p_numero int, p_correo text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin if not public.usar_cupo('estado:' || lower(trim(p_correo)), 20) or not public.usar_cupo('estado', 500) then return null; end if;
  return (select jsonb_build_object('numero',numero,'estado',estado,'entrega',entrega->>'tipo') from public.pedidos where numero = p_numero and lower(correo) = lower(trim(p_correo))); end $$;

revoke execute on function public.equipo_invitar(text,text,text), public.usar_invitacion(text,text), public.cerrar_invitacion(text,uuid), public.usuario_por_correo(text), public.cupo_asistente(text), public.estado_pedido(int,text) from public, anon, authenticated;
grant execute on function public.equipo_invitar(text,text,text) to authenticated;
grant execute on function public.cupo_asistente(text), public.estado_pedido(int,text) to anon, authenticated;
grant execute on function public.usar_invitacion(text,text), public.cerrar_invitacion(text,uuid), public.usuario_por_correo(text) to service_role;

insert into public.ajustes(clave, valor, publico) values
 ('transferencia','"BCP dólares 19377194468108 · CCI 00219317719446810814"',true),
 ('reclamos','"https://forms.gle/h9QqZcxye1Z9SVLv6"',true) on conflict do nothing;
