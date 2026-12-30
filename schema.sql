-- SURON DEAL USA: run this entire file in Supabase SQL Editor.
-- Creates the catalog, store settings, orders, admin authorization and photo bucket.
create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to anon, authenticated;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('Bikes','Parts','Accessories')),
  price numeric(12,2) not null check (price >= 0),
  description text not null default '',
  image_url text not null default '',
  stock integer not null default 0 check (stock >= 0),
  featured boolean not null default false,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;
drop policy if exists "Public can read published products" on public.products;
create policy "Public can read published products" on public.products for select to anon, authenticated using (published = true or public.is_store_admin());
drop policy if exists "Admins insert products" on public.products;
create policy "Admins insert products" on public.products for insert to authenticated with check (public.is_store_admin());
drop policy if exists "Admins update products" on public.products;
create policy "Admins update products" on public.products for update to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
drop policy if exists "Admins delete products" on public.products;
create policy "Admins delete products" on public.products for delete to authenticated using (public.is_store_admin());

create table if not exists public.store_settings (
  id integer primary key check (id = 1),
  store_name text not null default 'SURON DEAL USA',
  email text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  announcement text not null default 'Electric bikes, parts & gear across the USA'
);
alter table public.store_settings enable row level security;
insert into public.store_settings(id) values(1) on conflict(id) do nothing;
drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings" on public.store_settings for select to anon, authenticated using (true);
drop policy if exists "Admins update store settings" on public.store_settings;
create policy "Admins update store settings" on public.store_settings for update to authenticated using (public.is_store_admin()) with check (public.is_store_admin());
drop policy if exists "Admins insert store settings" on public.store_settings;
create policy "Admins insert store settings" on public.store_settings for insert to authenticated with check (public.is_store_admin());

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  shipping_address jsonb not null,
  notes text not null default '',
  items jsonb not null,
  total numeric(12,2) not null check (total >= 0),
  status text not null default 'new' check (status in ('new','contacted','confirmed','cancelled','fulfilled')),
  created_at timestamptz not null default now()
);
alter table public.orders enable row level security;
drop policy if exists "Customers can submit order requests" on public.orders;
create policy "Customers can submit order requests" on public.orders for insert to anon, authenticated
  with check (length(customer_name) between 2 and 120 and length(customer_email) between 5 and 254 and length(customer_phone) between 5 and 40 and jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 50);
drop policy if exists "Admins can view orders" on public.orders;
create policy "Admins can view orders" on public.orders for select to authenticated using (public.is_store_admin());
drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update orders" on public.orders for update to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

-- API role grants (row-level security still controls which rows/actions are allowed).
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.store_settings to anon, authenticated;
grant insert, update on public.store_settings to authenticated;
grant insert on public.orders to anon, authenticated;
grant select, update on public.orders to authenticated;

-- Public image viewing; only authenticated store admins can upload, change or delete images.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('product-images','product-images',true,10485760,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict(id) do update set public=true, file_size_limit=10485760, allowed_mime_types=array['image/jpeg','image/png','image/webp','image/avif'];
drop policy if exists "Anyone can view product images" on storage.objects;
create policy "Anyone can view product images" on storage.objects for select using (bucket_id='product-images');
drop policy if exists "Admins upload product images" on storage.objects;
create policy "Admins upload product images" on storage.objects for insert to authenticated with check (bucket_id='product-images' and public.is_store_admin());
drop policy if exists "Admins update product images" on storage.objects;
create policy "Admins update product images" on storage.objects for update to authenticated using (bucket_id='product-images' and public.is_store_admin()) with check (bucket_id='product-images' and public.is_store_admin());
drop policy if exists "Admins delete product images" on storage.objects;
create policy "Admins delete product images" on storage.objects for delete to authenticated using (bucket_id='product-images' and public.is_store_admin());

-- After creating your own user in Supabase Authentication > Users, copy its UUID
-- and run this as project owner in SQL Editor:
-- insert into public.admin_users(user_id) values ('YOUR-AUTH-USER-UUID');
