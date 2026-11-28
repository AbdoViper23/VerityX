-- VerityX: listings + order mirror. On-chain state is the source of truth for money and status.
-- Accessed only from server routes with the service role key (no client access, RLS on with no policies).

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_address text not null,
  title text not null,
  description text,
  image_url text,
  price_usd numeric(12,2) not null check (price_usd > 0),
  delivery_fee_usd numeric(12,2) not null default 0 check (delivery_fee_usd >= 0),
  courier_address text,
  delivery_window_minutes int not null default 4320 check (delivery_window_minutes > 0),
  created_at timestamptz not null default now()
);
create index if not exists listings_seller_idx on public.listings (seller_address, created_at desc);

create table if not exists public.orders (
  id uuid primary key,
  listing_id uuid references public.listings(id),
  seller_address text not null,
  buyer_address text not null,
  order_pda text not null,
  vault_ata text not null,
  total_base bigint not null,
  status text not null,
  deadline timestamptz not null,
  create_sig text,
  fund_sig text,
  settle_sig text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_seller_idx on public.orders (seller_address, created_at desc);
create index if not exists orders_listing_idx on public.orders (listing_id);

-- Deny anon/authenticated access; the service role bypasses RLS.
alter table public.listings enable row level security;
alter table public.orders enable row level security;
