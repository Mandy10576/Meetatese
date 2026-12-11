-- Launch price: Rs 2,625 for every size of the 11 pure linen shirts, inclusive of taxes.
update public.product_variants v
set price = 2625
from public.products p
where p.id = v.product_id
  and p.slug like '%-pure-linen-shirt-men';

-- Take the old demo shirts out of the shop, so the launch collection is shown instead.
-- They are only hidden (Draft), not deleted: an admin can remove them from the dashboard.
update public.products
set status = 'draft'
where slug like 'sample-%' and status = 'active';
