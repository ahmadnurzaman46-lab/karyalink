-- ============================================================================
-- KaryaLink Open Source (MIT) — Supabase PostgreSQL Schema & Row Level Security
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor untuk mengaktifkan
-- Database Cloud, Penyimpanan File 1GB Gratis, dan Pengamanan Admin Server-Side.
-- ============================================================================

-- 1. Tabel Konfigurasi Toko & E-Wallet (Hanya Admin Terautentikasi yg bisa ubah)
create table if not exists public.site_config (
  id text primary key default 'default-store',
  header jsonb not null default '{}'::jsonb,
  theme jsonb not null default '{}'::jsonb,
  categories jsonb not null default '[]'::jsonb,
  assets jsonb not null default '[]'::jsonb,
  payments jsonb not null default '{}'::jsonb,
  community jsonb not null default '{}'::jsonb,
  custom_html jsonb not null default '[]'::jsonb,
  footer jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Tabel Pesanan & Pengamanan Pembelian
create table if not exists public.orders (
  id text primary key,
  buyer_name text not null,
  buyer_email text not null,
  method text not null,
  ref_id text,
  unique_code int default 0,
  license_key text,
  total_idr bigint not null default 0,
  status text not null default 'Menunggu Verifikasi',
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 3. Tabel Kiriman Multi-File User / Komunitas
create table if not exists public.user_uploads (
  id uuid primary key default gen_random_uuid(),
  sender text not null,
  note text,
  files jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. Aktifkan Row Level Security (Anti-Pembajakan Data!)
alter table public.site_config enable row level security;
alter table public.orders enable row level security;
alter table public.user_uploads enable row level security;

-- Pengunjung publik HANYA boleh MEMBACA katalog & konfigurasi toko (tidak bisa ubah E-Wallet!)
create policy "Public read site_config"
  on public.site_config for select
  using (true);

-- Hanya Admin yang login lewat Supabase Auth yang boleh mengubah E-Wallet & isi website
create policy "Admin write site_config"
  on public.site_config for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- Pengunjung boleh membuat pesanan baru (INSERT), hanya Admin yang boleh menyetujui (UPDATE)
create policy "Public create orders"
  on public.orders for insert
  with check (true);

create policy "Admin manage orders"
  on public.orders for all
  using (auth.role() = 'authenticated');

-- Pengunjung boleh mengirim berkas komunitas (INSERT), Admin dapat membaca/menghapus
create policy "Public submit uploads"
  on public.user_uploads for insert
  with check (true);

create policy "Admin manage uploads"
  on public.user_uploads for all
  using (auth.role() = 'authenticated');

-- 5. Bucket Storage Gratis (1 GB di Supabase Free Tier)
insert into storage.buckets (id, name, public)
values ('karyalink-assets', 'karyalink-assets', true)
on conflict (id) do nothing;
