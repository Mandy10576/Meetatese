-- Lets an administrator delete the demo shirts (web address starts with "sample-").
-- Stock history normally cannot be deleted, so this is done here, by an administrator only.
-- A sample product that appears in an order is refused, so order history is never damaged.
create function public.remove_sample_products()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  removed integer;
begin
  if not private.is_admin() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.order_items oi
    join public.products p on p.id = oi.product_id
    where p.slug like 'sample-%'
  ) then
    raise exception 'A sample product is part of an order' using errcode = '23503';
  end if;

  delete from public.inventory_reservations
   where variant_id in (select v.id from public.product_variants v join public.products p on p.id = v.product_id where p.slug like 'sample-%');
  delete from public.inventory_movements
   where variant_id in (select v.id from public.product_variants v join public.products p on p.id = v.product_id where p.slug like 'sample-%');
  delete from public.products where slug like 'sample-%';
  get diagnostics removed = row_count;
  return removed;
end $$;

revoke execute on function public.remove_sample_products() from public, anon;
grant execute on function public.remove_sample_products() to authenticated, service_role;
