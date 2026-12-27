create extension if not exists pgcrypto;

create table if not exists public.customer_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,
  full_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id text primary key,
  name text not null,
  description text,
  price_paise integer not null check (price_paise >= 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  customer_name text not null,
  phone text not null,
  address jsonb not null,
  subtotal_paise integer not null check (subtotal_paise >= 0),
  shipping_paise integer not null default 0 check (shipping_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  payment_method text not null check (payment_method in ('razorpay','cod')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','cod')),
  order_status text not null default 'placed',
  razorpay_order_id text unique,
  shiprocket_order_id text,
  tracking_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id),
  product_name text not null,
  unit_price_paise integer not null check (unit_price_paise >= 0),
  quantity integer not null check (quantity > 0)
);

alter table public.customer_profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Customers read own profile" on public.customer_profiles
  for select to authenticated using (auth.uid() = id);
create policy "Customers update own profile" on public.customer_profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "Public can view active products" on public.products
  for select to anon, authenticated using (active = true);
create policy "Customers read own orders" on public.orders
  for select to authenticated using (auth.uid() = user_id);
create policy "Customers read own order items" on public.order_items
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid())
  );

-- Order creation, inventory changes, payment verification, and admin writes must
-- be performed by trusted server-side code, not by a browser using the anon key.
