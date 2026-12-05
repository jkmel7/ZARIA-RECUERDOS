-- ZARIA: esquema inicial
create extension if not exists pgcrypto;

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  edit_token_hash text not null,
  recipient text not null,
  sender text,
  title text,
  welcome text,
  theme text not null default 'romantico',
  song_url text,
  message text not null,
  signature text,
  media jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.memories enable row level security;
-- No se crean políticas públicas: la tabla solo se consulta/modifica desde Edge Function
-- utilizando SUPABASE_SERVICE_ROLE_KEY, que nunca se expone al navegador.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'zaria-media',
  'zaria-media',
  false,
  41943040,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 41943040,
  allowed_mime_types = excluded.allowed_mime_types;
