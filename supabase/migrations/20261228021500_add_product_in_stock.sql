alter table public.products add column if not exists in_stock boolean not null default true;
create index if not exists products_in_stock_idx on public.products(in_stock);
