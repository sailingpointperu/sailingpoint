-- Precios por cantidad que siguen activos en Tiendada (30/12/2026) y bajan el precio de un producto a la venta. Se puede repetir.
update public.productos set por_cantidad = '[{"desde":15,"precio":1.20}]' where id = 'PR-476B6E89' and por_cantidad = '[]';
update public.productos set por_cantidad = '[{"desde":2,"precio":579},{"desde":3,"precio":569},{"desde":4,"precio":559},{"desde":5,"precio":549}]' where id = 'PR-42DDB25E' and por_cantidad = '[]';
