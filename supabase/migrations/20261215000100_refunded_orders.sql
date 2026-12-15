-- An online order whose money has gone back cannot be confirmed, packed or shipped. It can still be cancelled.
-- A part refund is fine: the customer has still paid for what is being sent.
create or replace function private.check_order_transition()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status and not (
       (old.status = 'pending'          and new.status in ('confirmed', 'cancelled'))
    or (old.status = 'confirmed'        and new.status in ('processing', 'cancelled'))
    or (old.status = 'processing'       and new.status in ('shipped', 'cancelled'))
    or (old.status = 'shipped'          and new.status in ('delivered', 'returned'))
    or (old.status = 'delivered'        and new.status = 'return_requested')
    or (old.status = 'return_requested' and new.status in ('returned', 'delivered'))
  ) then
    raise exception 'Order cannot move from % to %', old.status, new.status using errcode = '23514';
  end if;
  if new.status is distinct from old.status and new.status in ('confirmed', 'processing', 'shipped')
     and new.payment_method = 'razorpay'
     and not exists (select 1 from public.payments p where p.order_id = new.id and p.status in ('paid', 'partially_refunded')) then
    if exists (select 1 from public.payments p where p.order_id = new.id and p.status = 'refunded') then
      raise exception 'This order was refunded. Cancel it to put the stock back.' using errcode = '23514';
    end if;
    raise exception 'This order has not been paid yet' using errcode = '23514';
  end if;
  return new;
end $$;
