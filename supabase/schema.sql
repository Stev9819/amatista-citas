-- Amatista · esquema para el SQL Editor de Supabase.
-- La app inserta el catálogo si la tabla services está vacía.
-- El PIN del panel vive en la app (NEXT_PUBLIC_ADMIN_PIN). Estas políticas
-- dejan operar a la anon key para el prototipo; cámbialas antes de producción.

create table if not exists services (
  id uuid primary key,
  name text not null,
  category text not null,
  price integer not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes > 0),
  active boolean not null default true,
  notice text,
  advance_hours integer not null default 0,
  sort_order integer not null default 0
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  whatsapp text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients (id),
  client_name text not null,
  client_whatsapp text not null,
  service_id uuid not null references services (id),
  service_name text not null,
  category text not null,
  specialist text not null check (specialist in ('susan', 'vanesa')),
  date date not null,
  start_time text not null,
  end_time text not null,
  price integer not null,
  duration_minutes integer not null,
  status text not null default 'confirmada'
    check (status in ('confirmada', 'completada', 'cancelada')),
  created_at timestamptz not null default now()
);

create table if not exists special_dates (
  date date primary key,
  is_open boolean not null,
  note text
);

create index if not exists appointments_date_idx on appointments (date, start_time);
create index if not exists appointments_whatsapp_idx on appointments (client_whatsapp);

alter table services enable row level security;
alter table clients enable row level security;
alter table appointments enable row level security;
alter table special_dates enable row level security;

grant select, insert, update, delete on services to anon, authenticated;
grant select, insert, update, delete on clients to anon, authenticated;
grant select, insert, update, delete on appointments to anon, authenticated;
grant select, insert, update, delete on special_dates to anon, authenticated;

drop policy if exists "amatista all services" on services;
drop policy if exists "amatista all clients" on clients;
drop policy if exists "amatista all appointments" on appointments;
drop policy if exists "amatista all special dates" on special_dates;

create policy "amatista all services" on services
  for all to anon, authenticated using (true) with check (true);
create policy "amatista all clients" on clients
  for all to anon, authenticated using (true) with check (true);
create policy "amatista all appointments" on appointments
  for all to anon, authenticated using (true) with check (true);
create policy "amatista all special dates" on special_dates
  for all to anon, authenticated using (true) with check (true);
