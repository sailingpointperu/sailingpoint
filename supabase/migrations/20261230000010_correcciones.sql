-- Correcciones antes de abrir: tipo de cambio diario, pagos en soles, envío por definir, dirección en factura, kits y límites por visitante.

-- ---------- tipo de cambio de SUNAT ----------
-- Guarda la última lectura. Un archivo raro o un salto mayor a 5% no se aplica: se avisa en el panel.
create function public.leer_tipo_cambio(p_texto text) returns text language plpgsql security definer set search_path = '' as $$
declare m text[] := regexp_match(coalesce(p_texto,''), '^\s*(\d{2})/(\d{2})/(\d{4})\|(\d+\.?\d*)\|(\d+\.?\d*)\|'); v numeric; f date; a jsonb := public.ajuste('tipo_cambio'); r text; begin
  if m is null then r := 'SUNAT no entregó un tipo de cambio legible.';
  else begin f := make_date(m[3]::int, m[2]::int, m[1]::int); v := m[5]::numeric; exception when others then f := null; end;
    if f is null or v not between 2 and 7 or f > (now() at time zone 'America/Lima')::date + 1 then r := 'SUNAT entregó un dato fuera de rango.';
    elsif f < coalesce((a->>'fecha')::date, f) then r := 'ok';
    elsif abs(v / (a->>'venta')::numeric - 1) > 0.05 then r := format('SUNAT publicó %s, muy distinto del actual. Confírmalo a mano.', v);
    else r := 'ok'; if (a->>'venta')::numeric <> v or (a->>'fecha') is distinct from f::text then update public.ajustes set valor = jsonb_build_object('venta', v, 'fecha', f) where clave = 'tipo_cambio'; end if; end if;
  end if;
  insert into public.ajustes(clave, valor, publico) values ('tipo_cambio_lectura', jsonb_build_object('cuando', now(), 'resultado', r), false) on conflict (clave) do update set valor = excluded.valor;
  return r; end $$;
create function public.actualizar_tipo_cambio() returns text language plpgsql security definer set search_path = '' as $$
declare t text; begin
  begin select content into t from extensions.http_get('https://www.sunat.gob.pe/a/txt/tipoCambio.txt') where status = 200; exception when others then t := null; end;
  return public.leer_tipo_cambio(t); end $$;

-- ---------- pedidos: moneda del pago, envío por definir y dirección fiscal ----------
alter table public.pagos add column monto_usd numeric(10,2);
update public.pagos set monto_usd = monto where moneda = 'USD';
alter table public.pagos add constraint pagos_moneda check (moneda in ('USD','PEN'));
alter table public.pedidos add column alerta_pago boolean not null default false;
grant update (alerta_pago) on public.pedidos to authenticated;
alter table public.correos drop constraint correos_tipo_check;
alter table public.correos add constraint correos_tipo_check check (tipo in ('recibido','envio_listo','pagado','en_ruta','entregado','cancelado'));

-- Qué le falta a un pedido para poder cobrarse. Nulo = nada.
create function public.falta_para_cobrar(r public.pedidos) returns text language sql stable set search_path = '' as $$
  select case when r.entrega->>'tipo' = 'envio' and r.envio is null then 'envio'
    when r.comprobante->>'tipo' = 'boleta' and r.total * r.tipo_cambio > 700 and coalesce(trim(r.comprobante->>'numero'),'') = '' then 'documento' end $$;

create or replace function public.armar_pedido(p jsonb, p_canal text, p_descuento numeric default 0) returns public.pedidos language plpgsql security definer set search_path = '' as $$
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
    elsif p_canal <> 'web' and (v_ent->>'costo') is not null then v_env := round((v_ent->>'costo')::numeric, 2); if v_env < 0 then raise exception 'Revisa el costo de envío.' using errcode='P0001'; end if;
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
    if length(trim(coalesce(v_com->>'direccion',''))) < 5 then raise exception 'Escribe la dirección fiscal: SUNAT la pide en la factura.' using errcode='P0001'; end if;
  elsif v_com->>'tipo' = 'boleta' then
    if v_tot * v_tc > 700 and length(trim(coalesce(v_com->>'numero',''))) = 0 then raise exception 'Tu compra supera S/ 700: SUNAT pide un documento en la boleta.' using errcode='P0001'; end if;
    if v_com->>'documento' = 'DNI' and coalesce(v_com->>'numero','') <> '' and v_com->>'numero' !~ '^[0-9]{8}$' then raise exception 'El DNI tiene 8 números.' using errcode='P0001'; end if;
  else raise exception 'Elige boleta o factura.' using errcode='P0001'; end if;
  insert into public.clientes(nombre, correo, celular, acepta_publicidad) values (v_nom, v_cor, v_cel, coalesce((p->>'acepta_publicidad')::boolean,false))
    on conflict (lower(correo)) do update set celular = excluded.celular, acepta_publicidad = public.clientes.acepta_publicidad or excluded.acepta_publicidad returning id into v_cli;
  insert into public.pedidos(clave, cliente_id, nombre, correo, celular, canal, entrega, comprobante, medio_pago, subtotal, envio, descuento, total, tipo_cambio, nota, cupon, orden_sp, cotizacion_ct)
    values (nullif(p->>'clave','')::uuid, v_cli, v_nom, v_cor, v_cel, p_canal,
      jsonb_strip_nulls(jsonb_build_object('tipo',v_ent->>'tipo','distrito',left(v_ent->>'distrito',120),'direccion',left(v_ent->>'direccion',300),'referencia',left(v_ent->>'referencia',300))),
      jsonb_strip_nulls(jsonb_build_object('tipo',v_com->>'tipo','documento',left(v_com->>'documento',20),'numero',left(v_com->>'numero',20),'razon',left(v_com->>'razon',200),'direccion',case when v_com->>'tipo' = 'factura' then left(trim(v_com->>'direccion'),200) end)),
      p->>'medio_pago', v_sub, v_env, v_desc, v_tot, v_tc, left(coalesce(p->>'nota',''),500), v_cod, case when p_canal <> 'web' then left(coalesce(p->>'orden_sp',''),40) else '' end, case when p_canal <> 'web' then left(coalesce(p->>'cotizacion_ct',''),40) else '' end) returning * into v_ped;
  insert into public.pedido_items(pedido_id, variante_id, producto_id, nombre, detalle, imagen, precio, cantidad)
    select v_ped.id, x->>'v', x->>'p', x->>'n', x->>'d', x->>'i', (x->>'pr')::numeric, (x->>'c')::int from jsonb_array_elements(v_items) x;
  insert into public.pedido_eventos(pedido_id, texto, usuario) values (v_ped.id, 'Pedido creado', case when p_canal='web' then 'cliente' else public.quien() end);
  return v_ped;
end $$;

create or replace function public.crear_pedido(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; begin
  if not public.usar_cupo('pedidos', 500) then raise exception 'Hay demasiados pedidos ahora. Escríbenos por WhatsApp.' using errcode='P0001'; end if;
  if p->>'medio_pago' in ('efectivo','link') then raise exception 'Elige cómo pagar.' using errcode='P0001'; end if;
  r := public.armar_pedido(p, 'web');
  if r.total = 0 and r.pagado_en is null and public.falta_para_cobrar(r) is null then perform public.confirmar_pago(r.id, 'gift_card', r.numero::text, 0); end if;
  return jsonb_build_object('token', r.token, 'numero', r.numero, 'total', r.total); end $$;

drop function public.confirmar_pago(uuid,text,text,numeric,text);
create or replace function public.confirmar_pago(p_pedido uuid, p_pasarela text, p_referencia text, p_monto numeric, p_comprobante text default 'pendiente', p_moneda text default 'USD') returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; v_esp numeric; v_usd numeric; v_txt text; begin
  select * into r from public.pedidos where id = p_pedido for update;
  if not found then raise exception 'Pedido no encontrado' using errcode='P0001'; end if;
  if p_moneda is null or p_moneda not in ('USD','PEN') then raise exception 'Moneda no válida' using errcode='P0001'; end if;
  -- En soles se cobra con el tipo de cambio que el cliente vio en su pedido.
  v_esp := case p_moneda when 'USD' then r.total else round(r.total * r.tipo_cambio, 2) end;
  v_usd := case when p_moneda = 'USD' then p_monto when p_monto = v_esp then r.total else round(p_monto / r.tipo_cambio, 2) end;
  v_txt := case p_moneda when 'USD' then 'US$ ' else 'S/ ' end;
  insert into public.pagos(pedido_id, pasarela, referencia, monto, moneda, monto_usd, estado) values (p_pedido, p_pasarela, p_referencia, p_monto, p_moneda, v_usd, 'aprobado') on conflict (pasarela, referencia) do nothing;
  if not found then return false; end if;
  if r.pagado_en is not null or r.estado = 'cancelado' then update public.pedidos set alerta_pago = true where id = p_pedido;
    insert into public.pedido_eventos(pedido_id, texto) values (p_pedido, 'Alerta: llegó un pago para un pedido ya pagado o cancelado. Revisar devolución.'); return false; end if;
  if p_monto <> v_esp or public.falta_para_cobrar(r) = 'envio' then update public.pedidos set alerta_pago = true where id = p_pedido;
    insert into public.pedido_eventos(pedido_id, texto) values (p_pedido, case when p_monto <> v_esp then format('Alerta: el pago (%s%s) no coincide con el total (%s%s).', v_txt, p_monto, v_txt, v_esp) else 'Alerta: llegó un pago antes de definir el envío.' end); return false; end if;
  update public.pedidos set estado = 'pagado', pagado_en = now(), alerta_pago = false where id = p_pedido;
  perform public.separar(p_pedido, 'Venta');
  if r.cupon is not null then
    update public.cupones set usos = usos + 1, saldo = case when tipo = 'gift_card' then saldo - r.descuento end
      where codigo = r.cupon and (case when tipo = 'gift_card' then saldo >= r.descuento else usos_max is null or usos < usos_max end);
    if not found then insert into public.pedido_eventos(pedido_id, texto) values (p_pedido, 'Alerta: el código ' || r.cupon || ' ya se había usado en otro pedido.'); end if;
  end if;
  insert into public.pedido_eventos(pedido_id, texto, usuario) values (p_pedido, 'Pago confirmado (' || p_pasarela || case when p_moneda = 'PEN' then ', S/ ' || p_monto else '' end || ')', public.quien());
  insert into public.comprobantes(pedido_id, tipo, estado) values (p_pedido, r.comprobante->>'tipo', p_comprobante) on conflict do nothing;
  return true; end $$;
revoke execute on function public.confirmar_pago(uuid,text,text,numeric,text,text) from public, anon, authenticated;
grant execute on function public.confirmar_pago(uuid,text,text,numeric,text,text) to service_role;

create or replace function public.simular_pago(p_token uuid, p_aprobado boolean) returns boolean language plpgsql security definer set search_path = '' as $$
declare i uuid; t numeric; f text; begin
  if coalesce((public.ajuste('modo_prueba'))::text,'false') <> 'true' then raise exception 'El modo de prueba está apagado.' using errcode='P0001'; end if;
  select r.id, r.total, public.falta_para_cobrar(r) into i, t, f from public.pedidos r where token = p_token and estado = 'pendiente'; if not found then return false; end if;
  if f = 'envio' then raise exception 'Todavía estamos calculando tu envío.' using errcode='P0001'; elsif f = 'documento' then raise exception 'Falta el documento para la boleta.' using errcode='P0001'; end if;
  if not p_aprobado then insert into public.pedido_eventos(pedido_id, texto) values (i, 'Pago rechazado (prueba)'); return false; end if;
  return public.confirmar_pago(i, 'prueba', p_token::text, t, 'prueba'); end $$;

create or replace function public.pedido_json(r public.pedidos) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('numero',r.numero,'token',r.token,'estado',r.estado,'creado',r.creado,'nombre',r.nombre,'correo',r.correo,'entrega',r.entrega,'comprobante',r.comprobante,'medio_pago',r.medio_pago,
    'subtotal',r.subtotal,'envio',r.envio,'descuento',r.descuento,'total',r.total,'falta',case when r.estado = 'pendiente' then public.falta_para_cobrar(r) end,
    'alcanza', r.estado <> 'pendiente' or r.stock_descontado or not exists (select 1 from public.pedido_items i join public.disponible d on d.variante_id = i.variante_id where i.pedido_id = r.id and d.unidades < i.cantidad),'tipo_cambio',r.tipo_cambio,
    'items',(select jsonb_agg(jsonb_build_object('variante',i.variante_id,'nombre',i.nombre,'detalle',i.detalle,'imagen',i.imagen,'precio',i.precio,'cantidad',i.cantidad,'slug',p.slug) order by i.id)
             from public.pedido_items i left join public.productos p on p.id = i.producto_id where i.pedido_id = r.id),
    'resena', exists (select 1 from public.resenas where pedido_id = r.id),
    'documento',(select jsonb_build_object('tipo',c.tipo,'serie',c.serie,'numero',c.numero,'estado',c.estado,'enlace',c.enlace) from public.comprobantes c where c.pedido_id = r.id and c.tipo <> 'nota_credito' limit 1)) $$;

create or replace function public.equipo_estado(p_pedido uuid, p_estado text, p_referencia text default '') returns void language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; begin perform public.solo_equipo();
  select * into r from public.pedidos where id = p_pedido for update; if not found then raise exception 'Pedido no encontrado' using errcode='P0001'; end if;
  if r.estado = p_estado then return; end if;
  if r.estado = 'cancelado' then raise exception 'Un pedido cancelado no se reabre. Crea uno nuevo.' using errcode='P0001'; end if;
  if p_estado = 'pagado' and r.pagado_en is null then
    if public.falta_para_cobrar(r) = 'envio' then raise exception 'Primero pon el costo de envío.' using errcode='P0001'; end if;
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

create or replace function public.reporte_pedidos(p_desde date, p_hasta date) returns table (
  "ID Pedido" text, "Fecha del pedido" text, "Estado" text, "Subtotal" numeric, "Descuento cupón" numeric, "Descuento promo" numeric, "Costo de envío" numeric, "Total" numeric, "Monto recibido" numeric,
  "ID Producto" text, "Producto" text, "Variante" text, "SKU" text, "Cantidad" int, "Precio unitario" numeric, "Método de pago" text, "Método de entrega" text, "Nombre" text, "Apellido" text, "Documento" text,
  "Teléfono" text, "Dirección" text, "Correo" text, "Departamento" text, "Provincia" text, "Distrito" text) language plpgsql stable security definer set search_path = '' as $$
begin perform public.solo_equipo(); return query
  select 'SPW-' || r.numero, to_char(r.creado at time zone 'America/Lima','DD/MM/YYYY HH24:MI'), case r.estado when 'en_ruta' then 'En ruta' else initcap(r.estado) end,
    r.subtotal, case when r.cupon is not null then r.descuento else 0 end, case when r.cupon is null then r.descuento else 0 end, r.envio, r.total,
    coalesce((select sum(coalesce(g.monto_usd, g.monto)) from public.pagos g where g.pedido_id = r.id and g.estado = 'aprobado'),0),
    i.producto_id, i.nombre, i.detalle, coalesce(v.codigo,''), i.cantidad, i.precio, r.medio_pago, case r.entrega->>'tipo' when 'recojo' then 'Recojo' else 'Envío' end,
    split_part(r.nombre,' ',1), trim(substr(r.nombre, length(split_part(r.nombre,' ',1))+1)), coalesce(r.comprobante->>'numero',''), r.celular, coalesce(r.entrega->>'direccion',''), r.correo, ''::text, ''::text, coalesce(r.entrega->>'distrito','')
  from public.pedidos r join public.pedido_items i on i.pedido_id = r.id left join public.inventario v on v.variante_id = i.variante_id
  where (r.creado at time zone 'America/Lima')::date between p_desde and p_hasta order by r.numero, i.id; end $$;

create or replace function public.equipo_resumen() returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare v_mes timestamptz := date_trunc('month', now() at time zone 'America/Lima') at time zone 'America/Lima'; begin
  perform public.solo_equipo();
  return jsonb_build_object(
    'por_cobrar', (select count(*) from public.pedidos where estado='pendiente' and (envio is not null or entrega->>'tipo'='recojo')), 'por_envio', (select count(*) from public.pedidos where estado='pendiente' and envio is null and entrega->>'tipo'='envio'), 'pagos_revisar', (select count(*) from public.pedidos where alerta_pago), 'por_preparar', (select count(*) from public.pedidos where estado='pagado'), 'en_ruta', (select count(*) from public.pedidos where estado='en_ruta'),
    'alertas', (select count(*) from public.pedidos where alerta_stock), 'comprobantes', (select count(*) from public.comprobantes where estado in ('pendiente','error')),
    'resenas', (select count(*) from public.resenas where not visible and origen='web'), 'avisos', (select count(*) from public.avisos_stock where not atendido),
    'poco', (select count(*) from public.inventario i join public.variantes v on v.id=i.variante_id join public.productos p on p.id=v.producto_id where p.visible and v.visible and i.aviso_minimo > 0 and i.stock <= i.aviso_minimo),
    'mes_total', (select coalesce(sum(total),0) from public.pedidos where pagado_en >= v_mes and estado <> 'cancelado'), 'mes_pedidos', (select count(*) from public.pedidos where pagado_en >= v_mes and estado <> 'cancelado'),
    'top', (select coalesce(jsonb_agg(t),'[]') from (select i.nombre, sum(i.cantidad)::int as unidades from public.pedido_items i join public.pedidos r on r.id=i.pedido_id where r.pagado_en >= v_mes and r.estado <> 'cancelado' group by i.nombre order by 2 desc limit 5) t)); end $$;

create or replace function public.equipo_envio(p_pedido uuid, p_monto numeric) returns void language plpgsql security definer set search_path = '' as $$
declare r public.pedidos; n public.pedidos; d numeric; s numeric; begin perform public.solo_equipo();
  if p_monto is null or p_monto < 0 then raise exception 'Monto no válido' using errcode='P0001'; end if;
  select * into r from public.pedidos where id = p_pedido and pagado_en is null and estado = 'pendiente' for update;
  if not found then raise exception 'El envío solo se cambia antes del pago.' using errcode='P0001'; end if;
  d := r.descuento;
  -- Una gift card también cubre el envío: su parte se recalcula.
  select saldo into s from public.cupones where codigo = r.cupon and tipo = 'gift_card';
  if s is not null then d := d + least(s, r.subtotal + p_monto) - least(s, r.subtotal + coalesce(r.envio, 0)); end if;
  d := greatest(0, least(d, r.subtotal + p_monto));
  update public.pedidos set envio = p_monto, descuento = d, total = subtotal + p_monto - d where id = p_pedido returning * into n;
  insert into public.pedido_eventos(pedido_id, texto, usuario) values (p_pedido, 'Envío: US$ ' || p_monto, public.quien());
  if r.envio is null then insert into public.correos(pedido_id, tipo) values (p_pedido, 'envio_listo') on conflict do nothing; end if;
  if n.total = 0 and public.falta_para_cobrar(n) is null then perform public.confirmar_pago(p_pedido, 'gift_card', n.numero::text, 0); end if; end $$;

-- Si el envío hace pasar la boleta de S/ 700, el cliente completa su documento desde su pedido.
create function public.completar_documento(p_token uuid, p_documento text, p_numero text) returns void language plpgsql security definer set search_path = '' as $$
declare v text := trim(coalesce(p_numero,'')); begin
  if p_documento is null or p_documento not in ('DNI','CE','Pasaporte') or length(v) not between 5 and 20 or (p_documento = 'DNI' and v !~ '^[0-9]{8}$') then raise exception 'Revisa el documento.' using errcode='P0001'; end if;
  update public.pedidos set comprobante = comprobante || jsonb_build_object('documento', p_documento, 'numero', v) where token = p_token and estado = 'pendiente' and comprobante->>'tipo' = 'boleta';
  if not found then raise exception 'Este pedido ya no se puede cambiar.' using errcode='P0001'; end if; end $$;

-- ---------- límites por visitante ----------
-- Se llama antes de cada acción para que también cuenten los intentos fallidos. El visitante se guarda cifrado y por pocos días.
create function public.permiso(p_que text, p_visitante text) returns boolean language plpgsql security definer set search_path = '' as $$
declare m int := case p_que when 'pedido' then 40 when 'cupon' then 25 when 'aviso' then 20 when 'codigo' then 15 when 'resena' then 20 when 'busqueda' then 300 end; begin
  if m is null then return false; end if; return public.usar_cupo(p_que || ':' || md5(coalesce(p_visitante,'')), m); end $$;

-- ---------- kits vigentes: descuentan sus piezas ----------
create function public.cargar_kits() returns int language plpgsql security definer set search_path = '' as $$
declare n int; begin
  insert into public.kits(producto_id, variante_id, cantidad)
    select k.p, k.v, k.c from (values
      ('PR-4788B52D','PV-AB89857E',1), ('PR-4788B52D','PR-4DD856BE',1), ('PR-4788B52D','PV-4B328DB3',1), -- vela ILCA 4 MK2 + battens + veleta mástil pro MK2
      ('PR-4D663D83','PV-7AA79856',10), ('PR-4D663D83','PV-D52D5BD5',13)) k(p,v,c)                        -- 10 m Dyneema 5 mm gris + 13 m escota 7 mm amarilla
    where exists (select 1 from public.productos where id = k.p) and exists (select 1 from public.variantes where id = k.v) and not exists (select 1 from public.kits where producto_id = k.p);
  get diagnostics n = row_count; return n; end $$;
select public.cargar_kits();

revoke execute on function public.leer_tipo_cambio(text), public.actualizar_tipo_cambio(), public.falta_para_cobrar(public.pedidos), public.completar_documento(uuid,text,text), public.permiso(text,text), public.cargar_kits() from public, anon, authenticated;
grant execute on function public.completar_documento(uuid,text,text), public.permiso(text,text) to anon, authenticated;
grant execute on function public.leer_tipo_cambio(text), public.actualizar_tipo_cambio(), public.falta_para_cobrar(public.pedidos), public.cargar_kits() to service_role;

-- Tres lecturas al día (hora de Lima: 1:10, 8:10 y 13:10) y limpieza de contadores. Donde no exista pg_cron, no hace nada.
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('tipo-de-cambio', '10 6,13,18 * * *', 'select public.actualizar_tipo_cambio()');
  perform cron.schedule('limpiar-cupos', '40 7 * * *', 'delete from public.cupos where dia < current_date - 7');
exception when others then raise notice 'sin pg_cron: %', sqlerrm; end $$;
