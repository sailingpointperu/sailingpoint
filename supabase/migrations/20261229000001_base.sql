-- Web de Sailing Point: tablas, permisos y reglas de negocio.
-- La web pública solo lee por funciones controladas; costos, códigos y stock exacto son solo del equipo.
create extension if not exists http with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------- equipo ----------
create table public.equipo (
  user_id uuid primary key references auth.users(id) on delete cascade,
  correo text not null unique, nombre text not null,
  rol text not null default 'equipo' check (rol in ('admin','equipo')),
  activo boolean not null default true, creado timestamptz not null default now());
create table public.invitaciones (
  correo text primary key, nombre text not null, rol text not null default 'equipo' check (rol in ('admin','equipo')),
  codigo_hash text not null, vence timestamptz not null, intentos int not null default 0, usada timestamptz);

create function public.es_equipo() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.equipo where user_id = (select auth.uid()) and activo) $$;
create function public.es_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.equipo where user_id = (select auth.uid()) and activo and rol = 'admin') $$;

-- ---------- catálogo ----------
create table public.categorias (
  slug text primary key, nombre text not null, padre text references public.categorias(slug) on update cascade,
  orden int not null default 0, imagen text, visible boolean not null default true);
create table public.barcos (slug text primary key, nombre text not null, orden int not null default 0);
create table public.productos (
  id text primary key default ('SP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  slug text not null unique, nombre text not null check (length(trim(nombre)) > 0), descripcion text not null default '',
  categoria text references public.categorias(slug) on update cascade, subcategoria text references public.categorias(slug) on update cascade,
  barcos text[] not null default '{}', marca text, segunda boolean not null default false, homologado boolean,
  cotizar boolean not null default false, por_metro boolean not null default false,
  visible boolean not null default true, destacado int, orden int not null default 0,
  imagenes text[] not null default '{}', opciones jsonb not null default '[]',
  creado timestamptz not null default now(), actualizado timestamptz not null default now());
create index on public.productos (categoria); create index on public.productos (subcategoria);
create table public.variantes (
  id text primary key default ('SV-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10))),
  producto_id text not null references public.productos(id) on delete cascade,
  opciones jsonb not null default '{}', imagen text, orden int not null default 0, visible boolean not null default true,
  precio numeric(10,2) check (precio >= 0), oferta numeric(10,2) check (oferta >= 0),
  check (oferta is null or oferta < precio));
create index on public.variantes (producto_id);
create table public.inventario (
  variante_id text primary key references public.variantes(id) on delete cascade,
  codigo text, stock int not null default 0, aviso_minimo int not null default 0, actualizado timestamptz not null default now());
create index on public.inventario (codigo);
create function public.crear_inventario() returns trigger language plpgsql security definer set search_path = '' as
$$ begin insert into public.inventario(variante_id) values (new.id) on conflict do nothing; return new; end $$;
create trigger variante_inventario after insert on public.variantes for each row execute function public.crear_inventario();
create table public.kits (
  producto_id text not null references public.productos(id) on delete cascade,
  variante_id text not null references public.variantes(id), cantidad int not null check (cantidad > 0),
  primary key (producto_id, variante_id));
create index on public.kits (variante_id);

-- ---------- clientes y pedidos ----------
create table public.clientes (
  id uuid primary key default gen_random_uuid(), user_id uuid unique references auth.users(id) on delete set null,
  nombre text not null, correo text not null, celular text not null default '',
  acepta_publicidad boolean not null default false, nota text not null default '', creado timestamptz not null default now());
create unique index clientes_correo on public.clientes (lower(correo));
create sequence public.pedido_numero start 1001;
create table public.pedidos (
  id uuid primary key default gen_random_uuid(), numero int not null unique default nextval('public.pedido_numero'),
  token uuid not null unique default gen_random_uuid(), clave uuid unique,
  cliente_id uuid references public.clientes(id), nombre text not null, correo text not null, celular text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente','pagado','en_ruta','entregado','cancelado')),
  canal text not null default 'web' check (canal in ('web','whatsapp','tienda','mercado_libre','otro')),
  entrega jsonb not null, comprobante jsonb not null, medio_pago text not null,
  subtotal numeric(10,2) not null, envio numeric(10,2), descuento numeric(10,2) not null default 0, total numeric(10,2) not null,
  tipo_cambio numeric(8,4) not null, cupon text, orden_sp text not null default '', cotizacion_ct text not null default '', nota text not null default '', nota_interna text not null default '',
  stock_descontado boolean not null default false, alerta_stock boolean not null default false,
  pagado_en timestamptz, creado timestamptz not null default now());
create index on public.pedidos (cliente_id); create index on public.pedidos (creado desc); create index on public.pedidos (lower(correo));
create table public.pedido_items (
  id bigint generated always as identity primary key, pedido_id uuid not null references public.pedidos(id) on delete cascade,
  variante_id text references public.variantes(id) on delete set null, producto_id text references public.productos(id) on delete set null,
  nombre text not null, detalle text not null default '', imagen text, precio numeric(10,2) not null, cantidad int not null check (cantidad > 0));
create index on public.pedido_items (pedido_id); create index on public.pedido_items (variante_id); create index on public.pedido_items (producto_id);
create table public.pedido_eventos (
  id bigint generated always as identity primary key, pedido_id uuid not null references public.pedidos(id) on delete cascade,
  texto text not null, usuario text, creado timestamptz not null default now());
create index on public.pedido_eventos (pedido_id);
create table public.pagos (
  id bigint generated always as identity primary key, pedido_id uuid not null references public.pedidos(id),
  pasarela text not null, referencia text not null, monto numeric(10,2) not null, moneda text not null default 'USD',
  estado text not null check (estado in ('aprobado','rechazado','devuelto')), creado timestamptz not null default now(),
  unique (pasarela, referencia));
create index on public.pagos (pedido_id);
create table public.comprobantes (
  id bigint generated always as identity primary key, pedido_id uuid not null references public.pedidos(id),
  tipo text not null check (tipo in ('boleta','factura','nota_credito')), serie text, numero int,
  estado text not null default 'pendiente' check (estado in ('pendiente','emitido','error','prueba')),
  enlace text, error text, creado timestamptz not null default now());
create index on public.comprobantes (pedido_id);
create unique index un_comprobante on public.comprobantes (pedido_id, tipo) where tipo <> 'nota_credito';
create table public.movimientos_stock (
  id bigint generated always as identity primary key, variante_id text not null references public.variantes(id) on delete cascade,
  cantidad int not null, saldo int not null, motivo text not null, pedido_id uuid references public.pedidos(id), usuario text, creado timestamptz not null default now());
create index on public.movimientos_stock (variante_id, creado desc); create index on public.movimientos_stock (pedido_id);

-- ---------- contenido ----------
create table public.resenas (
  id bigint generated always as identity primary key, nombre text not null, texto text not null default '',
  estrellas int not null check (estrellas between 1 and 5), fecha date not null default current_date,
  productos jsonb not null default '[]', imagenes text[] not null default '{}', destacada boolean not null default false,
  visible boolean not null default true, origen text not null default 'web' check (origen in ('tiendada','web')), pedido_id uuid unique references public.pedidos(id));
create table public.banners (
  id bigint generated always as identity primary key, grupo text not null default 'principal' check (grupo in ('principal','secundario')),
  titulo text not null default '', subtitulo text not null default '', boton text not null default '', enlace text not null default '/',
  imagen text not null, imagen_movil text, color text not null default '#FFFFFF', posicion text not null default 'left' check (posicion in ('left','center','right')),
  orden int not null default 0, visible boolean not null default true);
create table public.zonas_envio (distrito text primary key, tarifa numeric(8,2) not null, gratis_desde numeric(8,2));
create table public.ajustes (clave text primary key, valor jsonb not null, publico boolean not null default false);
create table public.sinonimos (termino text primary key, equivale text not null);
create table public.busquedas (id bigint generated always as identity primary key, texto text not null, resultados int not null, creado timestamptz not null default now());
create table public.avisos_stock (
  id bigint generated always as identity primary key, producto_id text not null references public.productos(id) on delete cascade,
  correo text not null, atendido boolean not null default false, creado timestamptz not null default now(), unique (producto_id, correo));
create table public.cupones (
  codigo text primary key check (codigo = upper(trim(codigo)) and length(codigo) >= 4), tipo text not null check (tipo in ('porcentaje','monto','gift_card')),
  valor numeric(10,2) not null check (valor > 0 and (tipo <> 'porcentaje' or valor <= 100)), saldo numeric(10,2) check (saldo >= 0),
  minimo numeric(10,2) not null default 0, usos_max int default 1, usos int not null default 0, vence date, activo boolean not null default true,
  nota text not null default '', creado timestamptz not null default now(), check (tipo <> 'gift_card' or saldo is not null));
create table public.cupos (clave text not null, dia date not null default current_date, usos int not null default 0, primary key (clave, dia));
create table public.bitacora (
  id bigint generated always as identity primary key, tabla text not null, registro text not null, accion text not null,
  antes jsonb, despues jsonb, usuario text, creado timestamptz not null default now());

create function public.quien() returns text language sql stable security definer set search_path = '' as
$$ select coalesce((select nombre from public.equipo where user_id = auth.uid()), 'sistema') $$;
create function public.anotar_cambio() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(old) = to_jsonb(new) then return new; end if;
  if auth.uid() is not null then
    insert into public.bitacora(tabla, registro, accion, antes, despues, usuario)
    values (tg_table_name, coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id', to_jsonb(new)->>'clave', to_jsonb(old)->>'clave', ''), tg_op,
            case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end, public.quien());
  end if;
  return coalesce(new, old);
end $$;
create trigger bitacora_productos after insert or update or delete on public.productos for each row execute function public.anotar_cambio();
create trigger bitacora_variantes after update or delete on public.variantes for each row execute function public.anotar_cambio();
create trigger bitacora_ajustes after update on public.ajustes for each row execute function public.anotar_cambio();

-- ---------- permisos ----------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
  foreach t in array array['categorias','barcos','productos','variantes','inventario','kits','clientes','pedidos','pedido_items','pedido_eventos','pagos','comprobantes','movimientos_stock','resenas','banners','zonas_envio','sinonimos','busquedas','avisos_stock','cupones','bitacora','ajustes','equipo'] loop
    execute format('create policy equipo_lee on public.%I for select to authenticated using ((select public.es_equipo()))', t);
  end loop;
  -- El equipo edita directo solo contenido. Stock, pedidos y pagos cambian únicamente por funciones.
  foreach t in array array['categorias','barcos','productos','variantes','kits','resenas','banners','zonas_envio','sinonimos','avisos_stock','cupones'] loop
    execute format('create policy equipo_crea on public.%I for insert to authenticated with check ((select public.es_equipo()))', t);
    execute format('create policy equipo_cambia on public.%I for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()))', t);
    execute format('create policy equipo_quita on public.%I for delete to authenticated using ((select public.es_equipo()))', t);
  end loop;
end $$;
create policy equipo_cambia on public.inventario for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()));
revoke insert, update, delete on public.inventario from authenticated;
grant update (codigo, aviso_minimo) on public.inventario to authenticated;
create policy equipo_cambia on public.clientes for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()));
create policy admin_cambia on public.ajustes for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
revoke insert, update, delete on public.pedidos, public.pedido_items, public.pagos, public.comprobantes, public.movimientos_stock, public.bitacora, public.pedido_eventos from authenticated;
grant update (nota_interna, orden_sp, cotizacion_ct) on public.pedidos to authenticated;
create policy equipo_nota on public.pedidos for update to authenticated using ((select public.es_equipo())) with check ((select public.es_equipo()));

-- ---------- lecturas públicas ----------
create function public.ajuste(p text) returns jsonb language sql stable security definer set search_path = '' as
$$ select valor from public.ajustes where clave = p $$;

create view public.disponible with (security_invoker = true) as
  select v.id as variante_id, v.producto_id,
    coalesce((select min(i2.stock / k.cantidad) from public.kits k join public.inventario i2 on i2.variante_id = k.variante_id where k.producto_id = v.producto_id), i.stock, 0) as unidades
  from public.variantes v left join public.inventario i on i.variante_id = v.id;
revoke all on public.disponible from anon;

create function public.catalogo() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'categorias', (select jsonb_agg(jsonb_build_object('slug',slug,'nombre',nombre,'padre',padre,'imagen',imagen) order by orden) from public.categorias where visible),
    'barcos', (select jsonb_agg(jsonb_build_object('slug',slug,'nombre',nombre) order by orden) from public.barcos),
    'sinonimos', (select coalesce(jsonb_object_agg(termino, equivale),'{}') from public.sinonimos),
    'zonas', (select jsonb_agg(jsonb_build_object('distrito',distrito,'tarifa',tarifa,'gratisDesde',gratis_desde) order by distrito) from public.zonas_envio),
    'ajustes', (select jsonb_object_agg(clave, valor) from public.ajustes where publico),
    'banners', (select coalesce(jsonb_agg(to_jsonb(b) - 'visible' order by orden),'[]') from public.banners b where visible),
    'resenas', (select coalesce(jsonb_agg(to_jsonb(r) - 'visible' - 'pedido_id' order by fecha desc, id),'[]') from public.resenas r where visible),
    'productos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id',p.id,'slug',p.slug,'nombre',p.nombre,'descripcion',p.descripcion,'categoria',p.categoria,'subcategoria',p.subcategoria,'barcos',p.barcos,'marca',p.marca,
        'segunda',p.segunda,'homologado',p.homologado,'cotizar',p.cotizar,'porMetro',p.por_metro,'destacado',p.destacado,'orden',p.orden,'creado',p.creado::date,'imagenes',p.imagenes,'opciones',p.opciones,
        'variantes', x.vs) order by p.orden desc, p.nombre),'[]')
      from public.productos p cross join lateral (
        select jsonb_agg(jsonb_build_object('id',v.id,'opciones',v.opciones,'imagen',v.imagen,
          'precio',case when p.cotizar then null else v.precio end,'oferta',case when p.cotizar then null else v.oferta end,
          'hay',d.unidades > 0,'pocas',d.unidades between 1 and 2) order by v.orden) vs
        from public.variantes v join public.disponible d on d.variante_id = v.id where v.producto_id = p.id and v.visible) x
      where p.visible and x.vs is not null)) $$;

create function public.verificar_carrito(items jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'alcanza', coalesce(d.unidades >= i.cantidad, false),
      'maximo', case when coalesce(d.unidades,0) < i.cantidad and coalesce(d.unidades,0) <= 5 then greatest(coalesce(d.unidades,0),0) end)),'[]')
  from jsonb_to_recordset(case when jsonb_typeof(items)='array' and jsonb_array_length(items) <= 60 then items else '[]' end) as i(id text, cantidad int)
  left join public.disponible d on d.variante_id = i.id $$;

-- Cuenta usos por día para frenar abusos. Devuelve false si se pasó del máximo.
create function public.usar_cupo(p_clave text, p_max int) returns boolean language plpgsql security definer set search_path = '' as $$
declare n int; begin
  insert into public.cupos(clave, usos) values (left(p_clave,120), 1) on conflict (clave, dia) do update set usos = public.cupos.usos + 1 returning usos into n;
  return n <= p_max; end $$;

-- ---------- pedidos ----------
create function public.ruc_valido(r text) returns boolean language sql immutable set search_path = '' as $$
  select r ~ '^(10|15|16|17|20)[0-9]{9}$' and (11 - (select sum(substr(r,i,1)::int * (array[5,4,3,2,7,6,5,4,3,2])[i]) from generate_series(1,10) i) % 11) % 10 = substr(r,11,1)::int $$;

create function public.valor_cupon(p_codigo text, p_sub numeric, p_env numeric default 0) returns numeric language plpgsql stable security definer set search_path = '' as $$
declare c public.cupones; begin
  select * into c from public.cupones where codigo = upper(trim(p_codigo)) and activo and (vence is null or vence >= (now() at time zone 'America/Lima')::date) and (usos_max is null or usos < usos_max or tipo = 'gift_card');
  if not found or (c.tipo = 'gift_card' and c.saldo <= 0) then raise exception 'Ese código no es válido o ya se usó.' using errcode='P0001'; end if;
  if p_sub < c.minimo then raise exception 'Ese código sirve desde US$ %.', c.minimo using errcode='P0001'; end if;
  return case c.tipo when 'porcentaje' then round(p_sub * c.valor / 100, 2) when 'monto' then least(c.valor, p_sub) else least(c.saldo, p_sub + p_env) end; end $$;
create function public.ver_cupon(p_codigo text, p_sub numeric, p_env numeric default 0) returns numeric language plpgsql security definer set search_path = '' as $$
begin if not public.usar_cupo('cupones', 1000) then raise exception 'Inténtalo más tarde.' using errcode='P0001'; end if;
  return public.valor_cupon(p_codigo, p_sub, p_env); end $$;

create function public.armar_pedido(p jsonb, p_canal text, p_descuento numeric default 0) returns public.pedidos language plpgsql security definer set search_path = '' as $$
declare v_ped public.pedidos; v_items jsonb := '[]'; r record; v_precio numeric; v_sub numeric := 0; v_env numeric := 0; v_tot numeric;
  v_ent jsonb := p->'entrega'; v_com jsonb := p->'comprobante'; v_z public.zonas_envio; v_tc numeric := (public.ajuste('tipo_cambio')->>'venta')::numeric;
  v_cli uuid; v_nom text := trim(coalesce(p->>'nombre','')); v_cor text := lower(trim(coalesce(p->>'correo',''))); v_cel text := trim(coalesce(p->>'celular','')); v_desc numeric := coalesce(p_descuento,0); v_cup numeric; v_cod text;
begin
  if nullif(p->>'clave','') is not null then
    select * into v_ped from public.pedidos where clave = (p->>'clave')::uuid; if found then return v_ped; end if;
  end if;
  if length(v_nom) < 2 or length(v_nom) > 120 then raise exception 'Escribe tu nombre y apellido.' using errcode='P0001'; end if;
  if v_cor !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' or length(v_cor) > 200 then raise exception 'Revisa el correo.' using errcode='P0001'; end if;
  if length(regexp_replace(v_cel,'\D','','g')) not between 7 and 15 then raise exception 'Revisa el celular.' using errcode='P0001'; end if;
  if jsonb_typeof(p->'items') is distinct from 'array' or jsonb_array_length(p->'items') not between 1 and 60 then raise exception 'El carrito está vacío.' using errcode='P0001'; end if;
  if (p->>'medio_pago') is null or not (p->>'medio_pago') = any (array['tarjeta','yape','qr','transferencia','efectivo','link']) then raise exception 'Elige cómo pagar.' using errcode='P0001'; end if;
  for r in select i.id, sum(i.cantidad)::int as cantidad from jsonb_to_recordset(p->'items') as i(id text, cantidad int) where i.id is not null group by i.id loop
    if r.cantidad is null or r.cantidad not between 1 and 1000 then raise exception 'Revisa las cantidades.' using errcode='P0001'; end if;
    declare v public.variantes; pr public.productos; u int; det text; begin
      select * into v from public.variantes where id = r.id and visible;
      select * into pr from public.productos where id = v.producto_id and (visible or p_canal <> 'web');
      if pr.id is null then raise exception 'Un producto del carrito ya no está disponible.' using errcode='P0001'; end if;
      if pr.cotizar or v.precio is null then raise exception '% se cotiza por WhatsApp.', pr.nombre using errcode='P0001'; end if;
      select unidades into u from public.disponible where variante_id = v.id;
      if coalesce(u,0) < r.cantidad then
        raise exception '%', case when coalesce(u,0) <= 0 then format('%s se agotó.', pr.nombre) when u > 5 and p_canal = 'web' then format('No tenemos esa cantidad de %s. Escríbenos por WhatsApp.', pr.nombre) else format('De %s solo quedan %s.', pr.nombre, u) end using errcode='P0001'; end if;
      v_precio := coalesce(v.oferta, v.precio);
      select coalesce(string_agg(coalesce((select x->>'nombre' from jsonb_array_elements(o->'valores') x where x->>'id' = v.opciones->>(o->>'id')), v.opciones->>(o->>'id')), ' · '),'')
        into det from jsonb_array_elements(pr.opciones) o;
      v_items := v_items || jsonb_build_object('v',v.id,'p',pr.id,'n',pr.nombre,'d',det,'i',coalesce(v.imagen, pr.imagenes[1]),'pr',v_precio,'c',r.cantidad);
      v_sub := v_sub + v_precio * r.cantidad;
    end;
  end loop;
  if p_canal <> 'web' then
    for r in select trim(i.nombre) as nombre, i.precio, i.cantidad from jsonb_to_recordset(p->'items') as i(id text, nombre text, precio numeric, cantidad int) where i.id is null loop
      if length(coalesce(r.nombre,'')) < 2 or r.precio is null or r.precio < 0 or r.cantidad is null or r.cantidad not between 1 and 1000 then raise exception 'Revisa las líneas libres: nombre, precio y cantidad.' using errcode='P0001'; end if;
      v_items := v_items || jsonb_build_object('n',left(r.nombre,200),'d','','pr',round(r.precio,2),'c',r.cantidad);
      v_sub := v_sub + round(r.precio,2) * r.cantidad;
    end loop;
  end if;
  if jsonb_array_length(v_items) = 0 then raise exception 'El carrito está vacío.' using errcode='P0001'; end if;
  if v_ent->>'tipo' = 'envio' then
    if length(trim(coalesce(v_ent->>'direccion',''))) < 4 then raise exception 'Escribe la dirección de entrega.' using errcode='P0001'; end if;
    select * into v_z from public.zonas_envio where distrito = v_ent->>'distrito';
    if found then v_env := case when v_z.gratis_desde is not null and v_sub >= v_z.gratis_desde then 0 else v_z.tarifa end;
    elsif length(trim(coalesce(v_ent->>'distrito',''))) < 2 then raise exception 'Elige el distrito.' using errcode='P0001';
    else v_env := null; end if;
  elsif v_ent->>'tipo' is distinct from 'recojo' then raise exception 'Elige recojo o envío.' using errcode='P0001'; end if;
  if nullif(trim(p->>'cupon'),'') is not null then
    v_cup := public.valor_cupon(p->>'cupon', v_sub, coalesce(v_env,0)); v_cod := upper(trim(p->>'cupon')); v_desc := v_desc + v_cup;
  end if;
  if v_desc < 0 or v_desc > v_sub + coalesce(v_env,0) then raise exception 'El descuento no es válido.' using errcode='P0001'; end if;
  v_tot := v_sub + coalesce(v_env,0) - v_desc;
  if v_com->>'tipo' = 'factura' then
    if not public.ruc_valido(coalesce(v_com->>'numero','')) then raise exception 'El RUC no es válido.' using errcode='P0001'; end if;
    if length(trim(coalesce(v_com->>'razon',''))) < 3 then raise exception 'Escribe la razón social.' using errcode='P0001'; end if;
  elsif v_com->>'tipo' = 'boleta' then
    if v_tot * v_tc > 700 and length(trim(coalesce(v_com->>'numero',''))) = 0 then raise exception 'Tu compra supera S/ 700: SUNAT pide un documento en la boleta.' using errcode='P0001'; end if;
    if v_com->>'documento' = 'DNI' and coalesce(v_com->>'numero','') <> '' and v_com->>'numero' !~ '^[0-9]{8}$' then raise exception 'El DNI tiene 8 números.' using errcode='P0001'; end if;
  else raise exception 'Elige boleta o factura.' using errcode='P0001'; end if;
  insert into public.clientes(nombre, correo, celular, acepta_publicidad) values (v_nom, v_cor, v_cel, coalesce((p->>'acepta_publicidad')::boolean,false))
    on conflict (lower(correo)) do update set celular = excluded.celular, acepta_publicidad = public.clientes.acepta_publicidad or excluded.acepta_publicidad returning id into v_cli;
  insert into public.pedidos(clave, cliente_id, nombre, correo, celular, canal, entrega, comprobante, medio_pago, subtotal, envio, descuento, total, tipo_cambio, nota, cupon, orden_sp, cotizacion_ct)
    values (nullif(p->>'clave','')::uuid, v_cli, v_nom, v_cor, v_cel, p_canal,
      jsonb_strip_nulls(jsonb_build_object('tipo',v_ent->>'tipo','distrito',left(v_ent->>'distrito',120),'direccion',left(v_ent->>'direccion',300),'referencia',left(v_ent->>'referencia',300))),
      jsonb_strip_nulls(jsonb_build_object('tipo',v_com->>'tipo','documento',left(v_com->>'documento',20),'numero',left(v_com->>'numero',20),'razon',left(v_com->>'razon',200))),
      p->>'medio_pago', v_sub, v_env, v_desc, v_tot, v_tc, left(coalesce(p->>'nota',''),500), v_cod, case when p_canal <> 'web' then left(coalesce(p->>'orden_sp',''),40) else '' end, case when p_canal <> 'web' then left(coalesce(p->>'cotizacion_ct',''),40) else '' end) returning * into v_ped;
  insert into public.pedido_items(pedido_id, variante_id, producto_id, nombre, detalle, imagen, precio, cantidad)
    select v_ped.id, x->>'v', x->>'p', x->>'n', x->>'d', x->>'i', (x->>'pr')::numeric, (x->>'c')::int from jsonb_array_elements(v_items) x;
  insert into public.pedido_eventos(pedido_id, texto, usuario) values (v_ped.id, 'Pedido creado', case when p_canal='web' then 'cliente' else public.quien() end);
  return v_ped;
end $$;

create function public.crear_pedido(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; begin
  if not public.usar_cupo('pedidos', 500) then raise exception 'Hay demasiados pedidos ahora. Escríbenos por WhatsApp.' using errcode='P0001'; end if;
  if p->>'medio_pago' in ('efectivo','link') then raise exception 'Elige cómo pagar.' using errcode='P0001'; end if;
  r := public.armar_pedido(p, 'web');
  if r.total = 0 and r.pagado_en is null then perform public.confirmar_pago(r.id, 'gift_card', r.numero::text, 0); end if;
  return jsonb_build_object('token', r.token, 'numero', r.numero, 'total', r.total); end $$;

create function public.mover_stock(p_pedido uuid, p_signo int, p_motivo text) returns boolean language plpgsql security definer set search_path = '' as $$
declare r record; s int; falta boolean := false; begin
  for r in select x.variante_id, sum(x.n)::int n from (
      select coalesce(k.variante_id, i.variante_id) variante_id, i.cantidad * coalesce(k.cantidad,1) n
      from public.pedido_items i left join public.kits k on k.producto_id = i.producto_id where i.pedido_id = p_pedido) x
      where x.variante_id is not null group by 1 order by 1 loop
    update public.inventario set stock = stock + p_signo * r.n, actualizado = now() where variante_id = r.variante_id returning stock into s;
    insert into public.movimientos_stock(variante_id, cantidad, saldo, motivo, pedido_id, usuario) values (r.variante_id, p_signo * r.n, s, p_motivo, p_pedido, public.quien());
    if s < 0 then falta := true; end if;
  end loop; return falta; end $$;

create function public.separar(p_pedido uuid, p_motivo text) returns void language plpgsql security definer set search_path = '' as $$
declare f boolean; begin
  update public.pedidos set stock_descontado = true where id = p_pedido and not stock_descontado;
  if found then f := public.mover_stock(p_pedido, -1, p_motivo);
    if f then update public.pedidos set alerta_stock = true where id = p_pedido;
      insert into public.pedido_eventos(pedido_id, texto) values (p_pedido, 'Alerta: no alcanza el stock para este pedido'); end if;
  end if; end $$;

-- Única puerta para marcar un pago. La usan el aviso firmado de la pasarela, el equipo y el modo de prueba.
create function public.confirmar_pago(p_pedido uuid, p_pasarela text, p_referencia text, p_monto numeric, p_comprobante text default 'pendiente') returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; begin
  select * into r from public.pedidos where id = p_pedido for update;
  if not found then raise exception 'Pedido no encontrado' using errcode='P0001'; end if;
  insert into public.pagos(pedido_id, pasarela, referencia, monto, estado) values (p_pedido, p_pasarela, p_referencia, p_monto, 'aprobado') on conflict (pasarela, referencia) do nothing;
  if not found then return false; end if;
  if r.pagado_en is not null or r.estado = 'cancelado' then
    insert into public.pedido_eventos(pedido_id, texto) values (p_pedido, 'Alerta: llegó un pago para un pedido ya pagado o cancelado. Revisar devolución.'); return false; end if;
  if p_monto <> r.total then
    insert into public.pedido_eventos(pedido_id, texto) values (p_pedido, format('Alerta: el pago (US$ %s) no coincide con el total (US$ %s).', p_monto, r.total)); return false; end if;
  update public.pedidos set estado = 'pagado', pagado_en = now() where id = p_pedido;
  perform public.separar(p_pedido, 'Venta');
  if r.cupon is not null then
    update public.cupones set usos = usos + 1, saldo = case when tipo = 'gift_card' then saldo - r.descuento end
      where codigo = r.cupon and (case when tipo = 'gift_card' then saldo >= r.descuento else usos_max is null or usos < usos_max end);
    if not found then insert into public.pedido_eventos(pedido_id, texto) values (p_pedido, 'Alerta: el código ' || r.cupon || ' ya se había usado en otro pedido.'); end if;
  end if;
  insert into public.pedido_eventos(pedido_id, texto, usuario) values (p_pedido, 'Pago confirmado (' || p_pasarela || ')', public.quien());
  insert into public.comprobantes(pedido_id, tipo, estado) values (p_pedido, r.comprobante->>'tipo', p_comprobante) on conflict do nothing;
  return true; end $$;

create function public.simular_pago(p_token uuid, p_aprobado boolean) returns boolean language plpgsql security definer set search_path = '' as $$
declare i uuid; t numeric; begin
  if coalesce((public.ajuste('modo_prueba'))::text,'false') <> 'true' then raise exception 'El modo de prueba está apagado.' using errcode='P0001'; end if;
  select id, total into i, t from public.pedidos where token = p_token and estado = 'pendiente'; if not found then return false; end if;
  if not p_aprobado then insert into public.pedido_eventos(pedido_id, texto) values (i, 'Pago rechazado (prueba)'); return false; end if;
  return public.confirmar_pago(i, 'prueba', p_token::text, t, 'prueba'); end $$;

create function public.pedido_json(r public.pedidos) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('numero',r.numero,'token',r.token,'estado',r.estado,'creado',r.creado,'nombre',r.nombre,'correo',r.correo,'entrega',r.entrega,'comprobante',r.comprobante,'medio_pago',r.medio_pago,
    'subtotal',r.subtotal,'envio',r.envio,'descuento',r.descuento,'total',r.total,'tipo_cambio',r.tipo_cambio,
    'items',(select jsonb_agg(jsonb_build_object('variante',i.variante_id,'nombre',i.nombre,'detalle',i.detalle,'imagen',i.imagen,'precio',i.precio,'cantidad',i.cantidad,'slug',p.slug) order by i.id)
             from public.pedido_items i left join public.productos p on p.id = i.producto_id where i.pedido_id = r.id),
    'resena', exists (select 1 from public.resenas where pedido_id = r.id),
    'documento',(select jsonb_build_object('tipo',c.tipo,'serie',c.serie,'numero',c.numero,'estado',c.estado,'enlace',c.enlace) from public.comprobantes c where c.pedido_id = r.id and c.tipo <> 'nota_credito' limit 1)) $$;
create function public.ver_pedido(p_token uuid) returns jsonb language sql stable security definer set search_path = '' as
$$ select public.pedido_json(r) from public.pedidos r where token = p_token $$;
-- Solo con el correo verificado por código.
create function public.mis_pedidos() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.pedido_json(r) order by r.creado desc),'[]') from public.pedidos r
  where lower(r.correo) = (select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null) $$;

create function public.dejar_resena(p_token uuid, p_estrellas int, p_texto text) returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; begin
  select * into r from public.pedidos where token = p_token and pagado_en is not null; if not found then raise exception 'Solo se puede reseñar una compra pagada.' using errcode='P0001'; end if;
  insert into public.resenas(nombre, texto, estrellas, productos, visible, pedido_id)
  values (initcap(split_part(r.nombre,' ',1)), left(coalesce(p_texto,''),1000), p_estrellas,
    (select coalesce(jsonb_agg(jsonb_build_object('nombre',i.nombre,'slug',p.slug)),'[]') from public.pedido_items i left join public.productos p on p.id=i.producto_id where i.pedido_id=r.id), false, r.id) on conflict (pedido_id) do nothing;
  return found; end $$;
create function public.anotar_busqueda(p_texto text, p_n int) returns void language plpgsql security definer set search_path = '' as $$
begin if length(trim(p_texto)) between 2 and 80 and public.usar_cupo('busquedas', 5000) then insert into public.busquedas(texto, resultados) values (lower(trim(p_texto)), greatest(p_n,0)); end if; end $$;
create function public.pedir_aviso(p_producto text, p_correo text) returns void language plpgsql security definer set search_path = '' as $$
begin if p_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' or length(p_correo) > 200 then raise exception 'Revisa el correo.' using errcode='P0001'; end if;
  if public.usar_cupo('avisos', 500) then insert into public.avisos_stock(producto_id, correo) values (p_producto, lower(trim(p_correo))) on conflict do nothing; end if; end $$;
-- ---------- acciones del equipo ----------
create function public.solo_equipo() returns void language plpgsql stable security definer set search_path = '' as
$$ begin if not public.es_equipo() then raise exception 'Solo para el equipo.' using errcode='42501'; end if; end $$;

create function public.equipo_crear_pedido(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; begin perform public.solo_equipo();
  r := public.armar_pedido(p, coalesce(nullif(p->>'canal',''),'whatsapp'), coalesce((p->>'descuento')::numeric,0)); return r.id; end $$;

create function public.equipo_estado(p_pedido uuid, p_estado text, p_referencia text default '') returns void language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; begin perform public.solo_equipo();
  select * into r from public.pedidos where id = p_pedido for update; if not found then raise exception 'Pedido no encontrado' using errcode='P0001'; end if;
  if r.estado = p_estado then return; end if;
  if r.estado = 'cancelado' then raise exception 'Un pedido cancelado no se reabre. Crea uno nuevo.' using errcode='P0001'; end if;
  if p_estado = 'pagado' and r.pagado_en is null then
    if not public.confirmar_pago(p_pedido, 'manual', coalesce(nullif(trim(p_referencia),''), 'pedido-' || r.numero), r.total, case when public.ajuste('modo_prueba') = 'true'::jsonb then 'prueba' else 'pendiente' end) then
      raise exception 'Esa referencia de pago ya se usó.' using errcode='P0001'; end if; return; end if;
  if p_estado in ('en_ruta','entregado') and r.pagado_en is null then raise exception 'Primero marca el pedido como pagado.' using errcode='P0001'; end if;
  if p_estado = 'pendiente' then raise exception 'Un pedido pagado no vuelve a pendiente.' using errcode='P0001'; end if;
  if p_estado = 'cancelado' and r.stock_descontado then
    perform public.mover_stock(p_pedido, 1, 'Pedido cancelado'); update public.pedidos set stock_descontado = false, alerta_stock = false where id = p_pedido; end if;
  update public.pedidos set estado = p_estado where id = p_pedido;
  insert into public.pedido_eventos(pedido_id, texto, usuario) values (p_pedido, 'Estado: ' || case p_estado when 'en_ruta' then 'En ruta' else initcap(p_estado) end, public.quien());
  if p_estado = 'cancelado' and r.pagado_en is not null then insert into public.pedido_eventos(pedido_id, texto) values (p_pedido, 'Pendiente: devolver el pago y emitir nota de crédito.'); end if;
end $$;
create function public.equipo_separar(p_pedido uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.solo_equipo(); if not exists (select 1 from public.pedidos where id = p_pedido and estado = 'pendiente') then raise exception 'Solo se separa un pedido pendiente.' using errcode='P0001'; end if;
  perform public.separar(p_pedido, 'Separado'); insert into public.pedido_eventos(pedido_id, texto, usuario) values (p_pedido, 'Stock separado', public.quien()); end $$;
create function public.equipo_envio(p_pedido uuid, p_monto numeric) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.solo_equipo();
  if p_monto < 0 then raise exception 'Monto no válido' using errcode='P0001'; end if;
  update public.pedidos set envio = p_monto, total = subtotal + p_monto - descuento where id = p_pedido and pagado_en is null and estado = 'pendiente';
  if not found then raise exception 'El envío solo se cambia antes del pago.' using errcode='P0001'; end if;
  insert into public.pedido_eventos(pedido_id, texto, usuario) values (p_pedido, 'Envío: US$ ' || p_monto, public.quien()); end $$;
create function public.equipo_stock(p_variante text, p_cantidad int, p_motivo text, p_fijar boolean default false) returns int language plpgsql security definer set search_path = '' as $$
declare a int; s int; begin perform public.solo_equipo();
  select stock into a from public.inventario where variante_id = p_variante for update; if not found then raise exception 'Variante no encontrada' using errcode='P0001'; end if;
  s := case when p_fijar then p_cantidad else a + p_cantidad end; if s < 0 then raise exception 'El stock no puede quedar negativo.' using errcode='P0001'; end if;
  if s <> a then update public.inventario set stock = s, actualizado = now() where variante_id = p_variante;
    insert into public.movimientos_stock(variante_id, cantidad, saldo, motivo, usuario) values (p_variante, s - a, s, left(coalesce(nullif(trim(p_motivo),''),'Ajuste'),200), public.quien()); end if;
  return s; end $$;

create function public.reporte_pedidos(p_desde date, p_hasta date) returns table (
  "ID Pedido" text, "Fecha del pedido" text, "Estado" text, "Subtotal" numeric, "Descuento cupón" numeric, "Descuento promo" numeric, "Costo de envío" numeric, "Total" numeric, "Monto recibido" numeric,
  "ID Producto" text, "Producto" text, "Variante" text, "SKU" text, "Cantidad" int, "Precio unitario" numeric, "Método de pago" text, "Método de entrega" text, "Nombre" text, "Apellido" text, "Documento" text,
  "Teléfono" text, "Dirección" text, "Correo" text, "Departamento" text, "Provincia" text, "Distrito" text) language plpgsql stable security definer set search_path = '' as $$
begin perform public.solo_equipo(); return query
  select 'SPW-' || r.numero, to_char(r.creado at time zone 'America/Lima','DD/MM/YYYY HH24:MI'), case r.estado when 'en_ruta' then 'En ruta' else initcap(r.estado) end,
    r.subtotal, case when r.cupon is not null then r.descuento else 0 end, case when r.cupon is null then r.descuento else 0 end, r.envio, r.total,
    coalesce((select sum(g.monto) from public.pagos g where g.pedido_id = r.id and g.estado = 'aprobado'),0),
    i.producto_id, i.nombre, i.detalle, coalesce(v.codigo,''), i.cantidad, i.precio, r.medio_pago, case r.entrega->>'tipo' when 'recojo' then 'Recojo' else 'Envío' end,
    split_part(r.nombre,' ',1), trim(substr(r.nombre, length(split_part(r.nombre,' ',1))+1)), coalesce(r.comprobante->>'numero',''), r.celular, coalesce(r.entrega->>'direccion',''), r.correo, ''::text, ''::text, coalesce(r.entrega->>'distrito','')
  from public.pedidos r join public.pedido_items i on i.pedido_id = r.id left join public.inventario v on v.variante_id = i.variante_id
  where (r.creado at time zone 'America/Lima')::date between p_desde and p_hasta order by r.numero, i.id; end $$;

-- Mis datos para comprar más rápido
create function public.mi_perfil() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre',c.nombre,'correo',c.correo,'celular',c.celular,'entrega',(select entrega from public.pedidos where cliente_id=c.id order by creado desc limit 1),'comprobante',(select comprobante from public.pedidos where cliente_id=c.id order by creado desc limit 1))
  from public.clientes c where lower(c.correo) = (select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null) $$;

-- ---------- ejecución: todo cerrado y se abre solo lo necesario ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.catalogo(), public.verificar_carrito(jsonb), public.crear_pedido(jsonb), public.ver_cupon(text,numeric,numeric), public.ver_pedido(uuid), public.simular_pago(uuid,boolean),
  public.dejar_resena(uuid,int,text), public.anotar_busqueda(text,int), public.pedir_aviso(text,text) to anon, authenticated;
grant execute on function public.es_equipo(), public.es_admin(), public.mis_pedidos(), public.mi_perfil(), public.equipo_crear_pedido(jsonb), public.equipo_estado(uuid,text,text),
  public.equipo_separar(uuid), public.equipo_envio(uuid,numeric), public.equipo_stock(text,int,text,boolean), public.reporte_pedidos(date,date) to authenticated;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
