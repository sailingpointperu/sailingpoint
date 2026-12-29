-- Ajustes iniciales, tarifas de Tiendada (29/12/2026) y funciones de carga (solo administración de la base).
insert into public.ajustes(clave, valor, publico) values
 ('modo_prueba','true',true),
 ('tipo_cambio','{"venta":3.498,"fecha":"2026-12-28"}',true),
 ('whatsapp','"51962007830"',true),
 ('yape','""',true),
 ('instagram','"https://www.instagram.com/sailingpoint_/"',true);
insert into public.zonas_envio(distrito, tarifa, gratis_desde)
 select trim(d), 4.50, 150 from unnest(string_to_array('Barranco,Miraflores,San Borja,San Isidro,Santiago de Surco,Surquillo',',')) d
 union all select trim(d), 6, null from unnest(string_to_array('Chorrillos,Jesús María,La Molina,La Victoria,Lince,Magdalena del Mar,Pueblo Libre',',')) d
 union all select trim(d), 9, null from unnest(string_to_array('Ate,Breña,Cercado de Lima,San Juan de Lurigancho,San Luis,San Miguel,Santa Anita,Bellavista,Callao,La Punta',',')) d;
insert into public.sinonimos values
 ('laser','ilca'),('lazer','ilca'),('láser','ilca'),('opti','optimist'),('optimis','optimist'),('cinchas','bandas'),('cincha','bandas'),('lingas','bandas'),('straps','bandas'),
 ('soga','cabo'),('cuerda','cabo'),('cuerdas','cabo'),('sheet','escota'),('timon','timón'),('tiller','caña'),('alargador','extensión'),('stick','extensión'),('palo','mástil'),('mast','mástil'),
 ('boom','botavara'),('daggerboard','orza'),('rudder','timón'),('sail','vela'),('salvavidas','chaleco'),('pfd','chaleco'),('lifejacket','chaleco'),('wetsuit','neopreno'),('traje','enterizo'),
 ('rashguard','licra'),('rash','licra'),('lycra','licra'),('polera','sweatshirt'),('hoodie','capucha'),('gorra','gorro'),('zapatos','aquashoes'),('botines','botas'),('mochila','drybag'),('maleta','maletín'),('bolso','maletín'),
 ('achicador','bailer'),('indicador','veleta'),('roldana','polea'),('motón','polea'),('moton','polea'),('pulley','polea'),('block','polea'),('elastico','sandow'),('elástico','sandow'),('bungee','sandow'),('cleat','mordaza'),('trolley','carrito'),('dolly','carrito'),('cover','funda'),('forro','funda');

create function public.importar_catalogo(d jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare c jsonb; h jsonb; p jsonb; n int := 0; begin
  for c in select x || jsonb_build_object('o',o) from jsonb_array_elements(d->'categorias') with ordinality a(x,o) loop
    insert into public.categorias(slug,nombre,orden) values (c->>'slug',c->>'nombre',(c->>'o')::int*100) on conflict (slug) do nothing;
    insert into public.categorias(slug,nombre,padre,orden) select y->>'slug', y->>'nombre', c->>'slug', (c->>'o')::int*100+o from jsonb_array_elements(c->'hijos') with ordinality b(y,o) on conflict (slug) do nothing;
  end loop;
  insert into public.barcos(slug,nombre,orden) select x->>'slug',x->>'nombre',o from jsonb_array_elements(d->'barcos') with ordinality a(x,o) on conflict (slug) do nothing;
  for p in select x from jsonb_array_elements(d->'productos') x loop
    insert into public.productos(id,slug,nombre,descripcion,categoria,subcategoria,barcos,marca,segunda,homologado,cotizar,por_metro,destacado,orden,creado,imagenes,opciones)
    values (p->>'id',p->>'slug',p->>'nombre',p->>'descripcion',p->>'categoria',p->>'subcategoria',array(select jsonb_array_elements_text(p->'barcos')),p->>'marca',(p->>'segunda')::boolean,(p->>'homologado')::boolean,
      (p->>'cotizar')::boolean,(p->>'por_metro')::boolean,(p->>'destacado')::int,(p->>'orden')::int,(p->>'creado')::date,array(select jsonb_array_elements_text(p->'imagenes')),p->'opciones')
    on conflict (id) do update set nombre=excluded.nombre, descripcion=excluded.descripcion, cotizar=excluded.cotizar, destacado=excluded.destacado, orden=excluded.orden, imagenes=excluded.imagenes, opciones=excluded.opciones;
    insert into public.variantes(id,producto_id,opciones,imagen,orden,precio,oferta)
      select v->>'id',p->>'id',v->'opciones',v->>'imagen',o,(v->>'precio')::numeric,(v->>'oferta')::numeric from jsonb_array_elements(p->'variantes') with ordinality a(v,o)
    on conflict (id) do update set opciones=excluded.opciones, imagen=excluded.imagen, orden=excluded.orden, precio=excluded.precio, oferta=excluded.oferta;
    n := n + 1;
  end loop;
  if not exists (select 1 from public.resenas where origen='tiendada') then
    insert into public.resenas(nombre,texto,estrellas,fecha,productos,imagenes,destacada,origen)
      select r->>'nombre',r->>'texto',(r->>'estrellas')::int,(r->>'fecha')::date,r->'productos',array(select jsonb_array_elements_text(r->'imagenes')),(r->>'destacada')::boolean,'tiendada' from jsonb_array_elements(d->'resenas') r; end if;
  if not exists (select 1 from public.banners) then
    insert into public.banners(grupo,titulo,subtitulo,boton,enlace,imagen,imagen_movil,color,posicion,orden)
      select b->>'grupo',b->>'titulo',b->>'subtitulo',b->>'boton',b->>'enlace',b->>'imagen',b->>'imagen_movil',b->>'color',b->>'posicion',o from jsonb_array_elements(d->'banners') with ordinality a(b,o); end if;
  return n || ' productos'; end $$;

-- Recibe productos tal como los publica Tiendada y carga stock y códigos. Repetible hasta el corte final.
create function public.aplicar_stock_tiendada(ps jsonb) returns int language plpgsql security definer set search_path = '' as $$
declare n int; begin
  with x as (
    select v->>'id' id, greatest(coalesce((v->>'stock')::int,0),0) stock, nullif(v->>'sku','') codigo from jsonb_array_elements(ps) p, jsonb_array_elements(coalesce(p->'productVariantSetting'->'variants','[]')) v
      where (p->'productVariantSetting'->>'enabled')::boolean
    union all select p->>'id', greatest(coalesce((p->'stockSetting'->>'stock')::int,0),0), null from jsonb_array_elements(ps) p where not coalesce((p->'productVariantSetting'->>'enabled')::boolean,false)),
  m as (insert into public.movimientos_stock(variante_id,cantidad,saldo,motivo,usuario) select x.id, x.stock - i.stock, x.stock, 'Carga desde Tiendada','sistema' from x join public.inventario i on i.variante_id=x.id where i.stock <> x.stock),
  u as (update public.inventario i set stock=x.stock, codigo=coalesce(x.codigo,i.codigo), actualizado=now() from x where i.variante_id=x.id returning 1)
  select count(*) into n from u; return n; end $$;
create function public.traer_stock_tiendada() returns text language plpgsql security definer set search_path = '' as $$
declare j jsonb; pag int := 0; n int := 0; begin
  loop select content::jsonb into j from extensions.http_get('https://sailingpointperu.tiendada.com/api/winehouse/product?store_id=S-43DEABB4&enabled=1&size=20&page=' || pag);
    exit when jsonb_array_length(coalesce(j->'data','[]')) = 0; n := n + public.aplicar_stock_tiendada(j->'data'); pag := pag + 1; exit when pag > 60; end loop;
  return n || ' variantes'; end $$;
revoke execute on function public.importar_catalogo(jsonb), public.aplicar_stock_tiendada(jsonb), public.traer_stock_tiendada() from public, anon, authenticated;

-- Fotos nuevas que suba el equipo desde el panel
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('fotos','fotos',true,8388608,array['image/webp','image/jpeg','image/png']) on conflict do nothing;
    create policy equipo_sube_fotos on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and (select public.es_equipo()));
  end if; end $$;
