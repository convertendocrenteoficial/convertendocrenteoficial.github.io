-- =============================================================================
-- PR 1 (Pilar B): Caderno de Fricção + limpeza das políticas duplicadas
-- Projeto Supabase: paerpofwmlgeiqjwltmf · 20/12/2026
-- Pode rodar mais de uma vez (idempotente). Tudo numa transação: ou entra tudo, ou nada.
-- =============================================================================
begin;

-- -----------------------------------------------------------------------------
-- 1. caderno_friccao: as reflexões privadas do membro ("Registrar minha reflexão")
--    Uma linha por caixa de texto de cada conteúdo.
-- -----------------------------------------------------------------------------
create table if not exists public.caderno_friccao (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conteudo_slug text not null check (conteudo_slug ~ '^[a-z0-9][a-z0-9_-]{0,119}$'),
  caixa_id text not null check (caixa_id ~ '^[A-Za-z0-9_-]{1,40}$'),
  lente text check (lente is null or char_length(lente) <= 160),
  texto text not null default '' check (char_length(texto) <= 20000),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, conteudo_slug, caixa_id)
);

create index if not exists caderno_friccao_user_idx on public.caderno_friccao (user_id, updated_at desc);

drop trigger if exists cc_caderno_friccao_updated on public.caderno_friccao;
create trigger cc_caderno_friccao_updated before update on public.caderno_friccao
  for each row execute function public.cc_toca_updated_at();

alter table public.caderno_friccao enable row level security;

-- Visitante sem login não toca em nada; cada membro só vê e mexe no que é seu.
revoke all on public.caderno_friccao from anon;
grant select, insert, update, delete on public.caderno_friccao to authenticated;

drop policy if exists cc_caderno_friccao_select on public.caderno_friccao;
drop policy if exists cc_caderno_friccao_insert on public.caderno_friccao;
drop policy if exists cc_caderno_friccao_update on public.caderno_friccao;
drop policy if exists cc_caderno_friccao_delete on public.caderno_friccao;
create policy cc_caderno_friccao_select on public.caderno_friccao
  for select to authenticated using ((select auth.uid()) = user_id);
create policy cc_caderno_friccao_insert on public.caderno_friccao
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy cc_caderno_friccao_update on public.caderno_friccao
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cc_caderno_friccao_delete on public.caderno_friccao
  for delete to authenticated using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- 2. Limpeza das políticas duplicadas (antigas + cc_*), SEM mudar quem acessa o quê.
--
--    Admin: "Admin gerencia ..." (get_my_role() = 'admin') é coberta por
--    cc_*_admin (cc_eh_admin(): role 'admin', sem diferenciar maiúsculas). Sai a antiga.
--
--    Leitura: as duas políticas SELECT viram UMA, com exatamente a união (OR) das duas
--    condições de hoje. Ninguém ganha nem perde acesso.
-- -----------------------------------------------------------------------------

-- analises_debates
drop policy if exists "Admin gerencia analises" on public.analises_debates;
drop policy if exists "Ler analises autorizadas" on public.analises_debates;
drop policy if exists cc_analises_ler_turma on public.analises_debates;
create policy cc_analises_ler_turma on public.analises_debates
  for select to authenticated using (
    public.cc_eh_admin()
    or (turma_id is not null and public.cc_tem_acesso_turma(turma_id))
    -- herdada de "Ler analises autorizadas" (aprovação antiga por role 'debates')
    or (publicado = true and public.get_my_role() = 'debates')
  );

-- conteudos_guias
drop policy if exists "Admin gerencia guias" on public.conteudos_guias;
drop policy if exists "Ler guias publicados" on public.conteudos_guias;
drop policy if exists cc_guias_ler_turma on public.conteudos_guias;
create policy cc_guias_ler_turma on public.conteudos_guias
  for select to authenticated using (
    public.cc_eh_admin()
    or (turma_id is null and public.cc_tem_acesso_algum())
    or (turma_id is not null and public.cc_tem_acesso_turma(turma_id))
    -- herdada de "Ler guias publicados": qualquer conta logada lê guia publicado.
    -- (Mantida para não mudar o acesso atual; restringir por turma fica para outra PR.)
    or publicado = true
  );

commit;

-- -----------------------------------------------------------------------------
-- Conferência (só leitura): deve listar 4 políticas em caderno_friccao
-- e 2 em cada uma das outras duas tabelas (cc_*_admin e cc_*_ler_turma).
-- -----------------------------------------------------------------------------
select tablename, policyname, cmd
  from pg_policies
 where schemaname = 'public'
   and tablename in ('caderno_friccao', 'analises_debates', 'conteudos_guias')
 order by tablename, policyname;
