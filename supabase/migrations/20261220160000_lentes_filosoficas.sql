-- =============================================================================
-- PR 4: 12 Lentes Filosóficas (lente do ciclo) + admin pode apagar no Mural
-- Projeto Supabase: paerpofwmlgeiqjwltmf · 20/12/2026 · idempotente
-- A lente é calculada no navegador SÓ com Blocos B, C, D e calibracoes (nunca Bloco A).
-- O Mural passa a mostrar a lente atual do autor (só o slug da lente; nada privado).
-- =============================================================================
begin;

-- 1. Histórico entre ciclos e lente atual (pílula no Mural)
alter table public.anamnese_ciclos add column if not exists lente_slug text;
alter table public.perfis_membros add column if not exists lente_atual text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'anamnese_ciclos_lente_slug_ck') then
    alter table public.anamnese_ciclos add constraint anamnese_ciclos_lente_slug_ck
      check (lente_slug is null or lente_slug ~ '^[a-z][a-z-]{1,30}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'perfis_membros_lente_atual_ck') then
    alter table public.perfis_membros add constraint perfis_membros_lente_atual_ck
      check (lente_atual is null or lente_atual ~ '^[a-z][a-z-]{1,30}$');
  end if;
end $$;

-- 2. Mural: o admin também pode apagar (moderação); o autor continua podendo apagar o seu.
drop policy if exists cc_mural_posts_delete on public.mural_posts;
create policy cc_mural_posts_delete on public.mural_posts for delete to authenticated
  using ((select auth.uid()) = user_id or public.cc_eh_admin());

-- 3. Listagem do Mural com a lente atual do autor (muda o formato do retorno: recria a função)
drop function if exists public.cc_mural_listar(bigint, text);
create or replace function public.cc_mural_listar(p_turma_id bigint, p_conteudo_slug text)
returns table (
  id               uuid,
  parent_id        uuid,
  tag              text,
  texto            text,
  destaque_pauta   boolean,
  oculto_moderacao boolean,
  e_meu            boolean,
  autor_nome       text,
  autor_avatar     text,
  autor_estagio    text,
  autor_lente      text,
  reacoes_presentes text[],
  minhas_reacoes    text[],
  created_at       timestamptz,
  updated_at       timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  if auth.uid() is null or not (public.cc_eh_admin() or public.cc_tem_acesso_turma(p_turma_id)) then
    raise exception 'Sem acesso a esta turma.' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.parent_id,
    p.tag,
    p.texto,
    p.destaque_pauta,
    p.oculto_moderacao,
    (p.user_id = auth.uid()),
    coalesce(nullif(trim(pm.nome), ''), 'Membro'),
    pm.avatar_url,
    coalesce(pm.estagio, 'semente'),
    pm.lente_atual,
    coalesce((select array_agg(distinct r.tipo order by r.tipo) from public.mural_reacoes r where r.post_id = p.id), '{}'::text[]),
    coalesce((select array_agg(r.tipo order by r.tipo) from public.mural_reacoes r where r.post_id = p.id and r.user_id = auth.uid()), '{}'::text[]),
    p.created_at,
    p.updated_at
  from public.mural_posts p
  left join public.perfis_membros pm on pm.user_id = p.user_id
  where p.turma_id = p_turma_id
    and p.conteudo_slug = p_conteudo_slug
    and (p.oculto_moderacao = false or public.cc_eh_admin())
  order by p.created_at asc, p.id asc;
end;
$$;
revoke all on function public.cc_mural_listar(bigint, text) from public, anon;
grant execute on function public.cc_mural_listar(bigint, text) to authenticated;

commit;

-- Conferência (só leitura)
select column_name, table_name from information_schema.columns
 where table_schema = 'public' and column_name in ('lente_slug', 'lente_atual');
select policyname, qual from pg_policies where tablename = 'mural_posts' and policyname = 'cc_mural_posts_delete';
