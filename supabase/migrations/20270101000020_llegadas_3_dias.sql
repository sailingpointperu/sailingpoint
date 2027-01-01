-- La fecha automática pasa de 10 a 3 días después de la llegada estimada (Sailing Point, 1/1/2027).
create or replace view public.importacion_fechas with (security_invoker = true) as
  select i.pedido, i.web_fecha, a.automatica, coalesce(i.web_fecha, a.automatica) as fecha from public.importaciones i left join lateral (
    select max(o.eta)::date + 3 as automatica from public.importacion_unidades u join public.ordenes o on o.codigo = any(u.ordenes)
    where u.pedido = i.pedido and o.eta is not null and o.estado in ('Importación confirmada','Retraso logístico')) a on true
  where i.llego is null and i.estado !~* '^archivad';
