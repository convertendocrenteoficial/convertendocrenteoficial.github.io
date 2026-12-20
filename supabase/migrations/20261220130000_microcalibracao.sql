-- =============================================================================
-- PR 2 (Pilar A): Microcalibração semanal (60–90s) · CC-MET 1.2-RC2.1
-- Projeto Supabase: paerpofwmlgeiqjwltmf · 20/12/2026
-- Pode rodar mais de uma vez (idempotente). Tudo numa transação.
-- Regras CC-MET: nenhuma coluna de nota total/soma; nenhum ranking entre membros.
-- Cada membro só enxerga e altera as próprias linhas (RLS estrito, 4 políticas).
-- =============================================================================
begin;

create table if not exists public.calibracoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conteudo_slug text not null check (conteudo_slug ~ '^[a-z0-9][a-z0-9_-]{0,119}$'),
  semana text not null check (semana ~ '^[0-9]{4}-W[0-9]{2}$'),
  confianca_pct int check (confianca_pct is null or confianca_pct between 0 and 100),
  clareza int check (clareza is null or clareza between 1 and 5),
  relevancia int check (relevancia is null or relevancia between 1 and 5),
  suficiencia int check (suficiencia is null or suficiencia between 1 and 5),
  forca_inferencial int check (forca_inferencial is null or forca_inferencial between 1 and 5),
  exatidao int check (exatidao is null or exatidao between 1 and 5),
  acerto_alcance boolean,
  respostas_json jsonb not null default '{}'::jsonb check (jsonb_typeof(respostas_json) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, conteudo_slug)
);

create index if not exists calibracoes_user_idx on public.calibracoes (user_id, updated_at desc);

drop trigger if exists cc_calibracoes_updated on public.calibracoes;
create trigger cc_calibracoes_updated before update on public.calibracoes
  for each row execute function public.cc_toca_updated_at();

alter table public.calibracoes enable row level security;

revoke all on public.calibracoes from anon;
grant select, insert, update, delete on public.calibracoes to authenticated;

drop policy if exists cc_calibracoes_select on public.calibracoes;
drop policy if exists cc_calibracoes_insert on public.calibracoes;
drop policy if exists cc_calibracoes_update on public.calibracoes;
drop policy if exists cc_calibracoes_delete on public.calibracoes;
create policy cc_calibracoes_select on public.calibracoes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy cc_calibracoes_insert on public.calibracoes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy cc_calibracoes_update on public.calibracoes
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cc_calibracoes_delete on public.calibracoes
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;

-- Conferência (só leitura): 4 políticas, todas para authenticated, com auth.uid() = user_id.
select policyname, cmd, roles
  from pg_policies
 where schemaname = 'public' and tablename = 'calibracoes'
 order by policyname;
