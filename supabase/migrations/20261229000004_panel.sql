-- Panel: guardar producto con variantes, edición masiva y resumen del día.
create function public.equipo_guardar_producto(p jsonb) returns text language plpgsql security invoker set search_path = '' as $$
declare v_id text := nullif(p->>'id',''); v jsonb; v_var text; n int := 0; v_ids text[] := '{}'; begin
  perform public.solo_equipo();
  if length(trim(coalesce(p->>'nombre',''))) < 2 then raise exception 'Escribe el nombre del producto.' using errcode='P0001'; end if;
  if coalesce(p->>'slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'El enlace solo lleva minúsculas, números y guiones.' using errcode='P0001'; end if;
  if jsonb_array_length(coalesce(p->'variantes','[]')) = 0 then raise exception 'El producto necesita al menos una variante.' using errcode='P0001'; end if;
  if exists (select 1 from public.productos where slug = p->>'slug' and id is distinct from v_id) then raise exception 'Ya hay un producto con ese enlace.' using errcode='P0001'; end if;
  if v_id is null then
    insert into public.productos(slug, nombre) values (p->>'slug', trim(p->>'nombre')) returning id into v_id;
  end if;
  update public.productos set slug = p->>'slug', nombre = trim(p->>'nombre'), descripcion = coalesce(p->>'descripcion',''),
    categoria = nullif(p->>'categoria',''), subcategoria = nullif(p->>'subcategoria',''), barcos = array(select jsonb_array_elements_text(coalesce(p->'barcos','[]'))),
    marca = nullif(trim(p->>'marca'),''), segunda = coalesce((p->>'segunda')::boolean,false), homologado = (p->>'homologado')::boolean, cotizar = coalesce((p->>'cotizar')::boolean,false),
    por_metro = coalesce((p->>'por_metro')::boolean,false), visible = coalesce((p->>'visible')::boolean,true), destacado = (p->>'destacado')::int,
    imagenes = array(select jsonb_array_elements_text(coalesce(p->'imagenes','[]'))), opciones = coalesce(p->'opciones','[]'), actualizado = now() where id = v_id;
  if not found then raise exception 'Producto no encontrado.' using errcode='P0001'; end if;
  for v in select * from jsonb_array_elements(p->'variantes') loop
    if (v->>'oferta')::numeric >= (v->>'precio')::numeric then raise exception 'La oferta debe ser menor que el precio.' using errcode='P0001'; end if;
    v_var := nullif(v->>'id','');
    if v_var is null then insert into public.variantes(producto_id) values (v_id) returning id into v_var; end if;
    update public.variantes set opciones = coalesce(v->'opciones','{}'), imagen = nullif(v->>'imagen',''), orden = n, visible = true, precio = (v->>'precio')::numeric, oferta = (v->>'oferta')::numeric
      where id = v_var and producto_id = v_id;
    if not found then raise exception 'Una variante no corresponde a este producto.' using errcode='P0001'; end if;
    update public.inventario set codigo = nullif(trim(v->>'codigo'),''), aviso_minimo = coalesce((v->>'aviso_minimo')::int,0) where variante_id = v_var;
    if coalesce((v->>'delta')::int,0) <> 0 then perform public.equipo_stock(v_var, (v->>'delta')::int, 'Edición de producto', false); end if;
    v_ids := v_ids || v_var; n := n + 1;
  end loop;
  -- Una variante que se quita se oculta: los pedidos antiguos la siguen usando.
  update public.variantes set visible = false where producto_id = v_id and visible and id <> all (v_ids);
  if p ? 'kit' then
    delete from public.kits where producto_id = v_id;
    insert into public.kits(producto_id, variante_id, cantidad) select v_id, x->>'variante_id', (x->>'cantidad')::int from jsonb_array_elements(p->'kit') x;
  end if;
  return v_id; end $$;

-- Cambios en bloque: todo o nada. El stock va como diferencia para no pisar ventas hechas mientras se editaba.
create function public.equipo_masivo(p_cambios jsonb, p_motivo text) returns int language plpgsql security invoker set search_path = '' as $$
declare c jsonb; n int := 0; begin
  perform public.solo_equipo();
  if jsonb_array_length(p_cambios) > 1500 then raise exception 'Son demasiados cambios a la vez.' using errcode='P0001'; end if;
  for c in select * from jsonb_array_elements(p_cambios) loop
    if c ? 'precio' or c ? 'oferta' then
      begin
        update public.variantes set precio = case when c ? 'precio' then (c->>'precio')::numeric else precio end, oferta = case when c ? 'oferta' then (c->>'oferta')::numeric else oferta end where id = c->>'id';
      exception when check_violation then raise exception 'Revisa % : la oferta debe ser menor que el precio.', c->>'nombre' using errcode='P0001'; end;
      if not found then raise exception 'Una variante ya no existe.' using errcode='P0001'; end if;
    end if;
    if coalesce((c->>'delta')::int,0) <> 0 then perform public.equipo_stock(c->>'id', (c->>'delta')::int, p_motivo, false); end if;
    n := n + 1;
  end loop; return n; end $$;

create function public.equipo_resumen() returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare v_mes timestamptz := date_trunc('month', now() at time zone 'America/Lima') at time zone 'America/Lima'; begin
  perform public.solo_equipo();
  return jsonb_build_object(
    'por_cobrar', (select count(*) from public.pedidos where estado='pendiente'), 'por_preparar', (select count(*) from public.pedidos where estado='pagado'), 'en_ruta', (select count(*) from public.pedidos where estado='en_ruta'),
    'alertas', (select count(*) from public.pedidos where alerta_stock), 'comprobantes', (select count(*) from public.comprobantes where estado in ('pendiente','error')),
    'resenas', (select count(*) from public.resenas where not visible and origen='web'), 'avisos', (select count(*) from public.avisos_stock where not atendido),
    'poco', (select count(*) from public.inventario i join public.variantes v on v.id=i.variante_id join public.productos p on p.id=v.producto_id where p.visible and v.visible and i.aviso_minimo > 0 and i.stock <= i.aviso_minimo),
    'mes_total', (select coalesce(sum(total),0) from public.pedidos where pagado_en >= v_mes and estado <> 'cancelado'), 'mes_pedidos', (select count(*) from public.pedidos where pagado_en >= v_mes and estado <> 'cancelado'),
    'top', (select coalesce(jsonb_agg(t),'[]') from (select i.nombre, sum(i.cantidad)::int as unidades from public.pedido_items i join public.pedidos r on r.id=i.pedido_id where r.pagado_en >= v_mes and r.estado <> 'cancelado' group by i.nombre order by 2 desc limit 5) t)); end $$;
revoke execute on function public.equipo_guardar_producto(jsonb), public.equipo_masivo(jsonb,text), public.equipo_resumen() from public, anon, authenticated;
grant execute on function public.equipo_guardar_producto(jsonb), public.equipo_masivo(jsonb,text), public.equipo_resumen(), public.solo_equipo() to authenticated;

