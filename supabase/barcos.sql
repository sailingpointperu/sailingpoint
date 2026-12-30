-- Barcos y deportes de «Búsqueda por barco». Se puede repetir: solo agrega, y respeta las fotos que el equipo haya cambiado.
-- Clasificación inicial hecha por criterio general y por las páginas por deporte de NOB; el equipo la revisará.
do $x$ begin
insert into public.barcos(slug, nombre, orden, imagen) values ('420','420',4,'barco-420'), ('lightning','Lightning',6,'barco-lightning'), ('windsurf','Windsurf',9,'barco-windsurf'), ('kitesurf','Kitesurf',10,'barco-kitesurf'), ('wingfoil','Wingfoil',11,'barco-wingfoil'), ('sup','SUP',12,'barco-sup'), ('big-surf','Big Surf',13,'barco-big-surf') on conflict (slug) do nothing;
update public.barcos b set orden = x.o from (values ('optimist',1),('ilca',2),('sunfish',3),('snipe',5),('j24',7),('cruceros',8)) x(s,o) where b.slug = x.s;
update public.barcos set nombre = 'J24 y J70' where slug = 'j24' and nombre = 'J';
update public.barcos set imagen = 'barco-' || slug || '-2' where slug in ('snipe','j24','cruceros') and coalesce(imagen,'barco-' || slug) = 'barco-' || slug;
-- Lo que antes era «Kite, windsurf y wing» se reparte abajo.
update public.productos set barcos = array_remove(barcos,'kite-wing') where 'kite-wing' = any(barcos);
delete from public.barcos where slug = 'kite-wing';
with por_id(barco, ids) as (values
  -- Cabos y poleas: más gruesos y grandes mientras más grande el barco.
  ('420','PR-42A62272 PR-4AEAB8AD PR-4627E787 PR-45357888 PR-4B63678E PR-476B97E5 PR-459E887D PR-45357828 PR-4383635E PR-4BD3EE9B PR-483939EA PR-4E7B63E7 PR-49873759 PR-45DEDB33 PR-49D8933B PR-488B38EA PR-42B6B89A PR-4BD55E38 PR-45DED2A2 PR-4A8385E2 PR-4D95536A PR-49DDDEE7 PR-45A792A6 PR-488625DB PR-42538ED8 PR-4B636E87 PR-45E8D2DE PR-4799B227 PR-47B62B28 PR-4E79D73A PR-4762595B PR-45DED296'),
  ('snipe','PR-42A62272 PR-4AEAB8AD PR-4627E787 PR-45357888 PR-4B63678E PR-476B97E5 PR-459E887D PR-4383635E PR-4BD3EE9B PR-483939EA PR-4E7B63E7 PR-49873759 PR-45DEDB33 PR-49D8933B PR-488B38EA PR-42B6B89A PR-4BD55E38 PR-45DED2A2 PR-4A8385E2 PR-4D95536A PR-49DDDEE7 PR-45A792A6 PR-488625DB PR-42538ED8 PR-45E8D2DE PR-4799B227 PR-47B62B28 PR-4E79D73A PR-4762595B PR-42D352B6 PR-4E733DAB PR-43AADD26 PR-48BAB52B'),
  ('lightning','PR-42A62272 PR-4AEAB8AD PR-4627E787 PR-45357888 PR-4B63678E PR-46E5DDA5 PR-49D85338 PR-43B8D993 PR-4AD7EAA8 PR-4383635E PR-4BD3EE9B PR-483939EA PR-4E7B63E7 PR-49873759 PR-45DEDB33 PR-488B38EA PR-42B6B89A PR-4BD55E38 PR-4D95536A PR-49DDDEE7 PR-45A792A6 PR-488625DB PR-42538ED8 PR-4B636E87 PR-45E8D2DE PR-4799B227 PR-47B62B28 PR-4E79D73A PR-4762595B PR-45DED296 PR-42D352B6 PR-4E733DAB PR-43AADD26 PR-48BAB52B'),
  ('j24','PR-4AEAB8AD PR-4627E787 PR-45357888 PR-4AD7EAA8 PR-4383635E PR-4BD3EE9B PR-483939EA PR-4E7B63E7 PR-49873759 PR-42538ED8 PR-4B636E87 PR-45E8D2DE PR-4799B227 PR-47B62B28 PR-4762595B PR-45DED296 PR-48A57DD5 PR-47B25B69'),
  ('cruceros','PR-45357888 PR-45E8D2DE PR-4799B227 PR-4762595B PR-45DED296'),
  -- Deportes de tabla, según las páginas de NOB.
  ('windsurf','PR-46EBD356 PR-47B532E6 PR-438785EA PR-4A3D56B9 PR-48B636B3 PR-4E9363BE PR-48A57928 PR-4256AABB PR-42DAD82E PR-465E6A56 PR-4A8595DE PR-4E9363EE PR-462E298A PR-489AD3A2 PR-4EE7B2D5 PR-48A57D85 PR-438BE89A PR-4B25E26B PR-475EADE2'),
  ('kitesurf','PR-47B532E6 PR-438785EA PR-4A3D56B9 PR-4E9363BE PR-48A57928 PR-4256AABB PR-42DAD82E PR-4A8595DE PR-4E9363EE PR-4B73DD68 PR-4B358A5E PR-489AD3A2 PR-4EE7B2D5 PR-4EEE5575 PR-48A57D85 PR-438BE89A PR-4B25E26B PR-475EADE2'),
  ('wingfoil','PR-47B532E6 PR-438785EA PR-42D5A353 PR-4A3D56B9 PR-4E9363BE PR-48A57928 PR-4256AABB PR-42DAD82E PR-4A8595DE PR-4E9363EE PR-462E298A PR-489AD3A2 PR-4EE7B2D5 PR-46A989B8 PR-438BE89A PR-4B25E26B PR-475EADE2'),
  ('sup','PR-45353687 PR-4A3D56B9 PR-47B5E776 PR-4E9363BE PR-48A57928 PR-4256AABB PR-42DAD82E PR-4E9363EE PR-489AD3A2 PR-4EE7B2D5 PR-4DDB53B6 PR-48A57D85 PR-438BE89A'),
  ('big-surf','PR-48B6B2E9 PR-465E6A56 PR-4A8595DE PR-4E9363EE PR-438BE89A PR-475EADE2 PR-4B25E26B')),
nuevos as (
  select barco, unnest(string_to_array(ids,' ')) id from por_id
  union
  -- Ropa y chalecos de vela: sirven en todos los barcos. Quedan fuera los de niño, los pads de colgarse y los de mascota.
  select b, p.id from public.productos p, unnest(array['420','snipe','lightning','j24','cruceros']) b
  where (p.categoria = 'ropa' and p.subcategoria in ('licras-uv','neopreno','casacas','gorros','guantes-botas','pantalones') or p.categoria = 'chalecos' and p.subcategoria in ('chalecos-vela','cubrechaleco'))
    and p.id not in ('PR-45DB9D37','PR-465AB339','PR-42D352B6','PR-4E733DAB','PR-43AADD26','PR-48BAB52B','PR-49EB369D','PR-4E977967','PR-4AAA69D7','PR-4D3B2DBE','PR-425A222B','PR-48A57DD5','PR-47B25B69')),
sumar as (select id, array_agg(barco) bs from nuevos group by id)
update public.productos p set barcos = (select array_agg(b.slug order by b.orden) from public.barcos b where b.slug = any(p.barcos || s.bs)) from sumar s where s.id = p.id and not p.barcos @> s.bs;
-- Instagram: orden según las vistas medidas en Buffer (mayo a diciembre de 2026). La web alterna videos y productos, y rota cada semana.
insert into public.banners(grupo, titulo, enlace, imagen, orden) select 'instagram', t, 'https://www.instagram.com/' || e || '/', i, o from (values
  ('Optimist rumbo al Sudopti','reel/DcyhpR_IJds','ig-sudopti',3), ('Los 5 infaltables de Cate','reel/DeYJxoAxa41','ig-infaltables',4), ('A quien te hizo mejor navegante','reel/DhA8VNjMQVU','ig-navegante',6), ('Almacén: productos Optimist','reel/DYXfn_pxC4K','ig-almacen',7),
  ('Caña de carbono ILCA E6','p/Dd7JJiaiLCx','ig-cana',12), ('Velas ILCA 4 MK2','p/DcY7EHTEQyY','ig-velas',11)) x(t,e,i,o) where not exists (select 1 from public.banners b where b.grupo = 'instagram' and b.enlace like '%' || x.e || '%');
update public.banners b set orden = x.o from (values ('Dg_RHQWpsJH',1),('Dc9Yzrso3WV',2),('DZ89Hf_RSfx',5),('DcWDjofRlLL',9),('DZXyjT_Ee8S',10),('DajWwU9MPwv',13),('DZDXgHACL4J',14),('DfP6EF9M1xM',15)) x(e,o) where b.grupo = 'instagram' and b.enlace like '%' || x.e || '%';
end $x$;
