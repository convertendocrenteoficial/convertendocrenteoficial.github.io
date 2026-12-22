-- Semente de boas-vindas e votação por turma · idempotente (pode rodar mais de uma vez)
-- 1. Todo membro aprovado em uma turma ganha 1 Semente de boas-vindas, uma única vez.
-- 2. Cada tema de votação pertence a uma turma: só ela vê e só ela vota (turma_id vazio = todas as turmas).
-- 3. Destaques da Mesa aparecem só para quem pode ler a análise a que se referem.
begin;

-- 1 -------------------------------------------------------------------------
alter table public.sementes_ledger drop constraint if exists sementes_ledger_motivo_check;
alter table public.sementes_ledger add constraint sementes_ledger_motivo_check check (motivo in (
  'bloco_1', 'bloco_2', 'espelho_protocolo', 'exercicio_transferencia', 'micro', 'expedicao',
  'semente_recebida', 'voto_pauta', 'boas_vindas'));

-- Devolve quantas Sementes entraram agora (1 na primeira vez, 0 nas outras). O app chama ao abrir.
create or replace function public.receber_semente_boas_vindas()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_novas int;
begin
  if v_uid is null then
    raise exception 'Faça login para receber Sementes.' using errcode = '42501';
  end if;
  if not public.cc_tem_acesso_algum() then
    return 0;
  end if;
  insert into public.sementes_ledger (user_id, delta, motivo, referencia)
  values (v_uid, 1, 'boas_vindas', 'boas-vindas')
  on conflict (user_id, motivo, referencia) where motivo <> 'voto_pauta' do nothing;
  get diagnostics v_novas = row_count;
  return v_novas;
end;
$$;
revoke all on function public.receber_semente_boas_vindas() from public, anon;
grant execute on function public.receber_semente_boas_vindas() to authenticated;

-- 2 -------------------------------------------------------------------------
alter table public.pautas_votacao add column if not exists turma_id bigint references public.turmas(id);
create index if not exists pautas_votacao_turma_idx on public.pautas_votacao (turma_id);

drop policy if exists cc_pautas_votacao_select on public.pautas_votacao;
create policy cc_pautas_votacao_select on public.pautas_votacao for select to authenticated
  using (
    public.cc_eh_admin()
    or (ativa and case when turma_id is null then public.cc_tem_acesso_algum() else public.cc_tem_acesso_turma(turma_id) end)
  );

create or replace function public.votar_pauta_com_sementes(p_pauta_id uuid, p_qtd integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_saldo int;
begin
  if v_uid is null then
    raise exception 'Faça login para votar.' using errcode = '42501';
  end if;
  if p_qtd is null or p_qtd < 1 or p_qtd > 10 then
    return jsonb_build_object('ok', false, 'motivo', 'quantidade_invalida');
  end if;
  if not exists (
    select 1 from public.pautas_votacao p
     where p.id = p_pauta_id and p.ativa
       and case when p.turma_id is null then public.cc_tem_acesso_algum() else public.cc_tem_acesso_turma(p.turma_id) end
  ) then
    return jsonb_build_object('ok', false, 'motivo', 'pauta_encerrada');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('cc-sementes:' || v_uid::text, 0));
  select coalesce(sum(l.delta), 0) into v_saldo from public.sementes_ledger l where l.user_id = v_uid;
  if v_saldo < p_qtd then
    return jsonb_build_object('ok', false, 'motivo', 'saldo_insuficiente', 'saldo', v_saldo);
  end if;

  insert into public.pautas_votos (pauta_id, user_id, sementes) values (p_pauta_id, v_uid, p_qtd);
  insert into public.sementes_ledger (user_id, delta, motivo, referencia) values (v_uid, -p_qtd, 'voto_pauta', p_pauta_id::text);
  return jsonb_build_object('ok', true, 'saldo', v_saldo - p_qtd);
end;
$$;
revoke all on function public.votar_pauta_com_sementes(uuid, integer) from public, anon;
grant execute on function public.votar_pauta_com_sementes(uuid, integer) to authenticated;

-- 3 -------------------------------------------------------------------------
create or replace function public.destaques_mesa_listar()
returns table (id uuid, debate_slug text, categoria text, autor_exibicao text, trecho text, criado_em timestamptz, e_meu boolean)
language sql
stable
security definer
set search_path = public
as $$
  select d.id, d.debate_slug, d.categoria, d.autor_exibicao, d.trecho, d.criado_em,
         (d.autor_user_id is not null and d.autor_user_id = auth.uid())
    from public.destaques_mesa d
   where d.ativo and auth.uid() is not null and public.cc_tem_acesso_algum()
     and (d.autor_user_id = auth.uid()
          or not exists (select 1 from public.conteudos c where c.slug = d.debate_slug)
          or exists (select 1 from public.conteudos c where c.slug = d.debate_slug
                      and public.cc_pode_ver_conteudo(c.turma, c.role_minima, c.is_public_sample, c.publicado)))
   order by d.criado_em desc
   limit 40;
$$;
revoke all on function public.destaques_mesa_listar() from public, anon;
grant execute on function public.destaques_mesa_listar() to authenticated;

commit;

-- Conferência: deve mostrar boas_vindas = true e votacao_por_turma = true.
select to_regprocedure('public.receber_semente_boas_vindas()') is not null as boas_vindas,
       exists (select 1 from information_schema.columns
                where table_schema = 'public' and table_name = 'pautas_votacao' and column_name = 'turma_id') as votacao_por_turma;
