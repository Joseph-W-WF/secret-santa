-- Wishlist priority goes from 1–3 stars to 1–5 stars.
-- Existing items keep their meaning: 1★ stays 1★, 2★ (middle) becomes 3★, 3★ (top) becomes 5★.
alter table public.wishlist_items drop constraint wishlist_items_priority_check;

update public.wishlist_items
set priority = case priority when 2 then 3 when 3 then 5 else priority end;

alter table public.wishlist_items
  add constraint wishlist_items_priority_check check (priority between 1 and 5);

alter table public.wishlist_items alter column priority set default 3;
