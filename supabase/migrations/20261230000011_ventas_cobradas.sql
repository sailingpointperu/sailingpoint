-- Cuentan como venta solo Pagado, En ruta y Entregado (regla de ventas-mensual). «Confirmado» de la exportación es «Aceptado» en Tiendada: aún sin cobrar.
do $x$ declare q text := pg_get_functiondef((select oid from pg_proc where proname = 'panel_inicio' and pronamespace = 'public'::regnamespace)); begin
  if (length(q) - length(replace(q, $$estado <> 'Cancelado'$$, ''))) / length($$estado <> 'Cancelado'$$) <> 3 then raise exception 'panel_inicio cambió: revisar'; end if;
  execute replace(q, $$estado <> 'Cancelado'$$, $$estado in ('Pagado','En ruta','Entregado')$$);
end $x$;
update public.ventas set estado = 'Aceptado' where estado = 'Confirmado';
