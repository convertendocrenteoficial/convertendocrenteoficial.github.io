-- =====================================================================
-- Mural da Turma · Investigação Recíproca (PR 3 · Pilar C)
-- Projeto Supabase: paerpofwmlgeiqjwltmf · 20/12/2026
--
-- O QUE CRIA
--   - mural_posts      : perguntas, premissas, consequências e pedidos de fonte por conteúdo e turma
--                        (1 nível de resposta, via parent_id)
--   - mural_reacoes    : 4 reações epistêmicas por post (uma por pessoa e tipo)
--   - cc_mural_guardar_campos() : trigger que impede não-admin de mudar destaque/ocultação e valida respostas
--   - cc_mural_listar() : leitura segura para a interface (nome, avatar e estágio; nunca e-mail,
--                        Bloco A, convicção do Cofre ou notas do Caderno)
--
-- DECISÕES
--   - A chave de turma é turma_id (bigint), a mesma de turma_membros e de cc_tem_acesso_turma().
--   - Reações: a interface mostra só a presença de cada tipo e quem marcou (sem contagem).
--   - Apagar um post apaga em cascata as respostas de outros membros a ele (parent_id on delete cascade).
--     A interface avisa isso antes de apagar.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------
create table if not exists public.mural_posts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  turma_id         bigint not null references public.turmas(id) on delete cascade,
  conteudo_slug    text not null check (conteudo_slug ~ '^[a-z0-9][a-z0-9_-]{0,119}$'),
  parent_id        uuid references public.mural_posts(id) on delete cascade,
  tag              text not null check (tag in ('pergunta_pauta','examinar_premissa','testar_consequencia','pedir_fonte')),
  texto            text not null check (char_length(trim(texto)) between 10 and 1200),
  destaque_pauta   boolean not null default false,
  oculto_moderacao boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint mural_posts_resposta_ck check (parent_id is null or tag in ('examinar_premissa','testar_consequencia','pedir_fonte')),
  constraint mural_posts_sem_auto_pai_ck check (parent_id is null or parent_id <> id)
);
create index if not exists mural_posts_conteudo_idx on public.mural_posts (turma_id, conteudo_slug, created_at);
create index if not exists mural_posts_parent_idx   on public.mural_posts (parent_id);
create index if not exists mural_posts_user_idx     on public.mural_posts (user_id);

create table if not exists public.mural_reacoes (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.mural_posts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  tipo       text not null check (tipo in ('friccao','expandiu','pediu_fonte','boa_objecao')),
  created_at timestamptz not null default now(),
  constraint mural_reacoes_unica unique (post_id, user_id, tipo)
);
create index if not exists mural_reacoes_post_idx on public.mural_reacoes (post_id);
create index if not exists mural_reacoes_user_idx on public.mural_reacoes (user_id);

drop trigger if exists cc_mural_posts_updated on public.mural_posts;
create trigger cc_mural_posts_updated before update on public.mural_posts
  for each row execute function public.cc_toca_updated_at();

-- ---------------------------------------------------------------------
-- 2. Trava: quem não é admin não muda destaque/ocultação nem a autoria; respostas com 1 nível
-- ---------------------------------------------------------------------
create or replace function public.cc_mural_guardar_campos()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_admin boolean := public.cc_eh_admin();
  v_pai   record;
begin
  if tg_op = 'INSERT' then
    if not v_admin and (new.destaque_pauta or new.oculto_moderacao) then
      raise exception 'Só a moderação pode marcar destaque ou ocultar uma contribuição.' using errcode = '42501';
    end if;
    if new.parent_id is not null then
      -- a leitura do pai respeita a RLS de quem está escrevendo: pai oculto ou de outra turma não é encontrado
      select p.turma_id, p.conteudo_slug, p.parent_id into v_pai
        from public.mural_posts p where p.id = new.parent_id;
      if not found then
        raise exception 'A contribuição respondida não está disponível.' using errcode = '42501';
      end if;
      if v_pai.turma_id <> new.turma_id or v_pai.conteudo_slug <> new.conteudo_slug then
        raise exception 'A resposta precisa ser da mesma turma e do mesmo conteúdo.' using errcode = '42501';
      end if;
      if v_pai.parent_id is not null then
        raise exception 'A investigação aceita só um nível de resposta.' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  if not v_admin and (
       new.user_id is distinct from old.user_id
    or new.turma_id is distinct from old.turma_id
    or new.conteudo_slug is distinct from old.conteudo_slug
    or new.parent_id is distinct from old.parent_id
    or new.tag is distinct from old.tag
    or new.destaque_pauta is distinct from old.destaque_pauta
    or new.oculto_moderacao is distinct from old.oculto_moderacao
    or new.created_at is distinct from old.created_at
  ) then
    raise exception 'Só o texto da sua contribuição pode ser alterado.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists cc_mural_posts_guarda on public.mural_posts;
create trigger cc_mural_posts_guarda before insert or update on public.mural_posts
  for each row execute function public.cc_mural_guardar_campos();

-- ---------------------------------------------------------------------
-- 3. RLS e privilégios
-- ---------------------------------------------------------------------
alter table public.mural_posts   enable row level security;
alter table public.mural_reacoes enable row level security;

revoke all on public.mural_posts, public.mural_reacoes from anon;
grant select, insert, update, delete on public.mural_posts, public.mural_reacoes to authenticated;

drop policy if exists cc_mural_posts_select       on public.mural_posts;
drop policy if exists cc_mural_posts_insert       on public.mural_posts;
drop policy if exists cc_mural_posts_update_autor on public.mural_posts;
drop policy if exists cc_mural_posts_update_admin on public.mural_posts;
drop policy if exists cc_mural_posts_delete       on public.mural_posts;

create policy cc_mural_posts_select on public.mural_posts for select to authenticated
  using (public.cc_eh_admin() or (oculto_moderacao = false and public.cc_tem_acesso_turma(turma_id)));

create policy cc_mural_posts_insert on public.mural_posts for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and destaque_pauta = false
    and oculto_moderacao = false
    and public.cc_tem_acesso_turma(turma_id)
  );

create policy cc_mural_posts_update_autor on public.mural_posts for update to authenticated
  using ((select auth.uid()) = user_id and oculto_moderacao = false)
  with check ((select auth.uid()) = user_id and oculto_moderacao = false);

create policy cc_mural_posts_update_admin on public.mural_posts for update to authenticated
  using (public.cc_eh_admin()) with check (public.cc_eh_admin());

create policy cc_mural_posts_delete on public.mural_posts for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists cc_mural_reacoes_select on public.mural_reacoes;
drop policy if exists cc_mural_reacoes_insert on public.mural_reacoes;
drop policy if exists cc_mural_reacoes_delete on public.mural_reacoes;

-- Reação só existe onde o post é visível para quem reage (a subconsulta passa pela RLS de mural_posts)
create policy cc_mural_reacoes_select on public.mural_reacoes for select to authenticated
  using (exists (select 1 from public.mural_posts p where p.id = post_id));

create policy cc_mural_reacoes_insert on public.mural_reacoes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.mural_posts p where p.id = post_id)
  );

create policy cc_mural_reacoes_delete on public.mural_reacoes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Trigger não precisa de EXECUTE para disparar: fechamos a chamada direta pela API
revoke execute on function public.cc_mural_guardar_campos() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Leitura segura para a interface
--    Devolve só nome de exibição, avatar e estágio. Não devolve e-mail, Bloco A, Cofre nem Caderno.
--    Não devolve contagem de reações: só quais tipos existem e quais o próprio usuário marcou.
-- ---------------------------------------------------------------------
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
