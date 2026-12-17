-- New selling price: Rs 4,799 for every size of the 11 pure linen shirts, inclusive of taxes.
-- Orders already placed keep the price they were placed at.
update public.product_variants v
set price = 4799
from public.products p
where p.id = v.product_id
  and p.slug like '%-pure-linen-shirt-men';
