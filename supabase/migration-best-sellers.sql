-- Catálogo: tabla "los más vendidos" (solo lectura pública).
-- Pégalo en el SQL Editor de tu proyecto de Supabase.
create table if not exists best_sellers (
  appid bigint primary key,
  ventas int not null default 0
);

alter table best_sellers enable row level security;

create policy "lectura pública"
  on best_sellers
  for select
  to anon
  using (true);

-- Ejemplo de uso (Table Editor o SQL):
-- insert into best_sellers (appid, ventas) values (730, 120), (570, 98)
--   on conflict (appid) do update set ventas = excluded.ventas;
