-- A reservation that has been turned into a real sale (stock removed) is "fulfilled".
-- This is its own file because a new enum value cannot be used in the transaction that adds it.
alter type public.reservation_status add value if not exists 'fulfilled';
