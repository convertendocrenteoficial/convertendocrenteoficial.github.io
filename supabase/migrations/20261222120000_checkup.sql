-- Correções do check-up de 22/12/2026 · idempotente (pode rodar mais de uma vez)
-- 1. Conta nova nunca recebe o começo do e-mail como nome.
-- 2. Contas atuais que ficaram com o começo do e-mail passam a usar o nome do Google.
-- 3. Semente recebida acima do teto da semana entra na semana seguinte (antes se perdia).
-- 4. Reavaliação abre no dia 90 pelo calendário de Brasília, a mesma conta do app.
-- 5. Voto por pessoa e autoria das reações só são lidos pela própria pessoa; a administração vê as somas (resumo_retencao_admin).
begin;

-- 1 -------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_role text;
begin
  if new.email is null then
    return new;
  end if;

  v_email := lower(trim(new.email));

  if exists (select 1 from public.autorizados_debates where email = v_email) then
    v_role := 'debates';
  else
    v_role := 'membro';
  end if;

  -- Sem nome digitado nem nome do Google, fica vazio: a pessoa informa no pedido de turma.
  insert into public.profiles (id, email, nome, role)
  values (
    new.id,
    v_email,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'nome'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      ''),
    v_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 2 -------------------------------------------------------------------------
with nomes as (
  select u.id, split_part(lower(u.email), '@', 1) as do_email,
         left(coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(u.raw_user_meta_data ->> 'name'), '')), 120) as do_google
    from auth.users u
)
update public.profiles p set nome = n.do_google
  from nomes n
 where n.id = p.id and n.do_google is not null and lower(trim(p.nome)) = n.do_email;

with nomes as (
  select u.id, split_part(lower(u.email), '@', 1) as do_email,
         left(coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(u.raw_user_meta_data ->> 'name'), '')), 120) as do_google
    from auth.users u
)
update public.perfis_membros m set nome = n.do_google
  from nomes n
 where n.id = m.user_id and n.do_google is not null and lower(trim(m.nome)) = n.do_email;

-- 3 -------------------------------------------------------------------------
-- Cada envio do Mural (mural_sementes_envios) vale 1 Semente para o autor. O que não coube no teto de 10 por semana
-- fica sem linha em sementes_ledger, e esta função credita quando houver espaço. O app chama ao abrir.
create or replace function public.creditar_sementes_recebidas()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_espaco int;
  v_creditadas int;
begin
  if v_uid is null then
    raise exception 'Faça login para receber Sementes.' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('cc-sementes:' || v_uid::text, 0));

  select 10 - coalesce(sum(l.delta), 0) into v_espaco from public.sementes_ledger l
   where l.user_id = v_uid and l.delta > 0 and l.criado_em >= public.cc_inicio_semana();
  if v_espaco <= 0 then
    return 0;
  end if;

  insert into public.sementes_ledger (user_id, delta, motivo, referencia)
  select v_uid, 1, 'semente_recebida', r.referencia
    from (
      select 's-' || md5(e.post_id::text || ':' || e.remetente_id::text) as referencia, e.criado_em
        from public.mural_sementes_envios e
        join public.mural_posts p on p.id = e.post_id
       where p.user_id = v_uid
    ) r
   where not exists (
     select 1 from public.sementes_ledger l
      where l.user_id = v_uid and l.motivo = 'semente_recebida' and l.referencia = r.referencia)
   order by r.criado_em
   limit v_espaco;
  get diagnostics v_creditadas = row_count;
  return v_creditadas;
end;
$$;
revoke all on function public.creditar_sementes_recebidas() from public, anon;
grant execute on function public.creditar_sementes_recebidas() to authenticated;

-- 4 -------------------------------------------------------------------------
create or replace function public.cc_ciclos_historico_guarda()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_atual int;
  v_inicio timestamptz;
  v_dias int;
begin
  if public.cc_eh_admin() then
    return new;
  end if;
  select p.anamnese_ciclo_atual, p.anamnese_concluida_em into v_atual, v_inicio
    from public.perfis_membros p where p.user_id = new.user_id;
  if v_atual is null or v_atual < 1 then
    raise exception 'Conclua a anamnese antes de registrar um ciclo.' using errcode = '42501';
  end if;
  if new.numero_ciclo = 1 then
    return new; -- retrato da linha de base (cópia; a original continua em anamnese_ciclos)
  end if;
  if new.numero_ciclo <> v_atual + 1 then
    raise exception 'O próximo ciclo é o %.', v_atual + 1 using errcode = '42501';
  end if;
  if v_atual > 1 then
    select a.created_at into v_inicio from public.anamnese_ciclos a
     where a.user_id = new.user_id and a.ciclo_num = v_atual;
  end if;
  -- Dia 1 = o dia da anamnese; o dia 90 é 89 dias de calendário depois (igual a diaDoCiclo em js/perfil-dados.js).
  v_dias := (now() at time zone 'America/Sao_Paulo')::date - (v_inicio at time zone 'America/Sao_Paulo')::date;
  if v_dias is null or v_dias < 89 then
    raise exception 'A reavaliação abre no fim do ciclo de 90 dias.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- 5 -------------------------------------------------------------------------
drop policy if exists cc_pautas_votos_select on public.pautas_votos;
create policy cc_pautas_votos_select on public.pautas_votos for select to authenticated
  using ((select auth.uid()) = user_id);

-- O Mural mostra as reações pela função cc_mural_listar, que nunca diz quem reagiu.
drop policy if exists cc_mural_reacoes_select on public.mural_reacoes;
create policy cc_mural_reacoes_select on public.mural_reacoes for select to authenticated
  using ((select auth.uid()) = user_id);

commit;
