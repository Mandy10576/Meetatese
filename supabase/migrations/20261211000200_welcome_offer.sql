-- The welcome offer shown in the top banner and the footer: 5% off, once per customer.
insert into public.coupons (code, description, discount_type, discount_value, per_user_limit)
values ('WELCOME5', '5% off your first order', 'percentage', 5, 1)
on conflict (code) do nothing;
