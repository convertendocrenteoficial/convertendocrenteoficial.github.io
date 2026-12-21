-- =============================================================================
-- PR C: Gamificação epistêmica, telemetria de retenção e painel admin
-- Projeto Supabase: paerpofwmlgeiqjwltmf · 21/12/2026 · idempotente (pode rodar mais de uma vez)
--
-- O QUE CRIA
--   eventos_jornada        marcos da jornada de cada membro (sem nenhum texto do Cofre ou do Caderno)
--   sementes_ledger        livro-caixa de Sementes (créditos e débitos; saldo = soma)
--   pautas_votacao         pautas abertas para votação (próximo debate ou livro); escrita só admin
--   pautas_votos           Sementes que cada membro colocou em cada pauta
--   destaques_mesa         Destaques da Mesa (4 categorias qualitativas, sem ordem); escrita só admin
--   expedicoes_membro      Expedições de Fricção aceitas/concluídas (ligadas a um registro do Caderno)
--   ciclos_historico       retrato de cada ciclo de 90 dias; a linha de base (anamnese_ciclos, ciclo 1)
--                          nunca é regravada
--   mural_sementes_envios  quem semeou qual post (só para o limite de 3 por semana; o autor não vê)
--
-- RPCs (SECURITY DEFINER, sempre com auth.uid() validado)
--   creditar_semente_marco(p_motivo, p_referencia, p_delta)  teto por debate (5) e semanal (10)
--   votar_pauta_com_sementes(p_pauta_id, p_qtd)                débito atômico do saldo
--   semear_colega_mural(p_post_id)                             3 por semana, nunca a si mesmo
--   resumo_retencao_admin()                                    só agregados de 30 dias, só admin
--   destaques_mesa_listar()                                    leitura dos destaques sem expor ids
--
-- PRINCÍPIOS: nenhuma nota somada, nenhum ranking de membros, nenhum streak que zera.
-- Admin = public.cc_eh_admin() (mesma regra do resto do projeto).
-- =============================================================================
begin;

-- Semana de referência dos tetos: segunda 00:00 no horário de Brasília.
create or replace function public.cc_inicio_semana()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select (date_trunc('week', now() at time zone 'America/Sao_Paulo')) at time zone 'America/Sao_Paulo';
$$;
revoke all on function public.cc_inicio_semana() from public, anon;
grant execute on function public.cc_inicio_semana() to authenticated;

-- -----------------------------------------------------------------------------
-- 1. eventos_jornada
-- -----------------------------------------------------------------------------
create table if not exists public.eventos_jornada (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in (
    'video_parte_concluida', 'leitura_engajada', 'bloco_1_concluido', 'bloco_2_concluido',
    'espelho_protocolo_ok', 'exercicio_transferencia_ok', 'micro_concluida', 'caderno_salvo',
    'cofre_revisitado', 'lente_audio_ouvido', 'stories_gerado', 'contraponto_respondido',
    'mural_postado', 'mural_reacao_recebida', 'expedicao_concluida', 'ciclo_reavaliado')),
  alvo text check (alvo is null or alvo ~ '^[a-z0-9][a-z0-9_:#-]{0,159}$'),
  -- meta: só marcadores curtos (origem, tag, números). Nunca texto do membro.
  meta jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object' and pg_column_size(meta) <= 1024),
  criado_em timestamptz not null default now()
);
create index if not exists eventos_jornada_user_idx on public.eventos_jornada (user_id, criado_em desc);
create index if not exists eventos_jornada_tipo_idx on public.eventos_jornada (tipo, criado_em desc);
-- Marcos acontecem uma vez por alvo (o app ignora a duplicata em silêncio).
create unique index if not exists eventos_jornada_marco_unico on public.eventos_jornada (user_id, tipo, coalesce(alvo, ''))
  where tipo in ('video_parte_concluida', 'bloco_1_concluido', 'bloco_2_concluido', 'espelho_protocolo_ok',
                 'exercicio_transferencia_ok', 'micro_concluida', 'contraponto_respondido',
                 'expedicao_concluida', 'ciclo_reavaliado');

-- -----------------------------------------------------------------------------
-- 2. sementes_ledger
-- -----------------------------------------------------------------------------
create table if not exists public.sementes_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null check (delta <> 0 and delta between -100 and 3),
  motivo text not null check (motivo in (
    'bloco_1', 'bloco_2', 'espelho_protocolo', 'exercicio_transferencia', 'micro', 'expedicao',
    'semente_recebida', 'voto_pauta')),
  referencia text not null check (char_length(referencia) between 1 and 160),
  criado_em timestamptz not null default now()
);
create index if not exists sementes_ledger_user_idx on public.sementes_ledger (user_id, criado_em desc);
-- Créditos (debate, micro, expedição, semente recebida) nunca se repetem; votos podem se repetir.
create unique index if not exists sementes_ledger_credito_unico on public.sementes_ledger (user_id, motivo, referencia)
  where motivo <> 'voto_pauta';

-- -----------------------------------------------------------------------------
-- 3. pautas_votacao + pautas_votos
-- -----------------------------------------------------------------------------
create table if not exists public.pautas_votacao (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(trim(titulo)) between 3 and 160),
  tipo text not null check (tipo in ('debate', 'livro')),
  descricao text check (descricao is null or char_length(descricao) <= 600),
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists public.pautas_votos (
  id uuid primary key default gen_random_uuid(),
  pauta_id uuid not null references public.pautas_votacao(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sementes integer not null check (sementes > 0),
  criado_em timestamptz not null default now()
);
create index if not exists pautas_votos_pauta_idx on public.pautas_votos (pauta_id);
create index if not exists pautas_votos_user_idx on public.pautas_votos (user_id);

-- -----------------------------------------------------------------------------
-- 4. destaques_mesa
-- -----------------------------------------------------------------------------
create table if not exists public.destaques_mesa (
  id uuid primary key default gen_random_uuid(),
  debate_slug text not null check (debate_slug ~ '^[a-z0-9][a-z0-9_-]{0,119}$'),
  categoria text not null check (categoria in ('melhor_objecao', 'guardiao_fonte', 'coragem_revisar', 'constancia_mesa')),
  autor_exibicao text not null check (char_length(trim(autor_exibicao)) between 1 and 80),
  trecho text check (trecho is null or char_length(trecho) <= 400),
  -- Só para o aviso privado no perfil do autor. Nunca sai na listagem pública.
  autor_user_id uuid references auth.users(id) on delete set null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists destaques_mesa_ativo_idx on public.destaques_mesa (ativo, criado_em desc);

-- -----------------------------------------------------------------------------
-- 5. expedicoes_membro
-- -----------------------------------------------------------------------------
create table if not exists public.expedicoes_membro (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug text not null check (slug in ('advogado-objecao', 'guardiao-fonte', 'luxo-ainda-nao-sei', 'possibilidade-garantia')),
  status text not null default 'ativa' check (status in ('ativa', 'concluida')),
  caderno_id uuid references public.caderno_friccao(id) on delete set null,
  iniciada_em timestamptz not null default now(),
  concluida_em timestamptz,
  unique (user_id, slug),
  constraint expedicoes_concluida_ck check (status = 'ativa' or concluida_em is not null)
);

-- -----------------------------------------------------------------------------
-- 6. ciclos_historico (a linha de base em anamnese_ciclos, ciclo 1, nunca é regravada)
-- -----------------------------------------------------------------------------
create table if not exists public.ciclos_historico (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  numero_ciclo integer not null check (numero_ciclo >= 1),
  lente_slug text check (lente_slug is null or lente_slug ~ '^[a-z][a-z-]{1,30}$'),
  regua_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(regua_snapshot) = 'object' and pg_column_size(regua_snapshot) <= 4096),
  criado_em timestamptz not null default now(),
  unique (user_id, numero_ciclo)
);

-- Novo ciclo só depois de 90 dias do ciclo atual e sempre o próximo número (admin pode testar antes).
create or replace function public.cc_ciclos_historico_guarda()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_atual int;
  v_inicio timestamptz;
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
  if v_inicio is null or now() < v_inicio + interval '89 days' then
    raise exception 'A reavaliação abre no fim do ciclo de 90 dias.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists cc_ciclos_historico_guarda on public.ciclos_historico;
create trigger cc_ciclos_historico_guarda before insert on public.ciclos_historico
  for each row execute function public.cc_ciclos_historico_guarda();
revoke execute on function public.cc_ciclos_historico_guarda() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. mural_sementes_envios (apoio do "Semear (+1)")
-- -----------------------------------------------------------------------------
create table if not exists public.mural_sementes_envios (
  id uuid primary key default gen_random_uuid(),
  remetente_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.mural_posts(id) on delete cascade,
  criado_em timestamptz not null default now(),
  unique (remetente_id, post_id)
);
create index if not exists mural_sementes_envios_rem_idx on public.mural_sementes_envios (remetente_id, criado_em desc);

-- -----------------------------------------------------------------------------
-- 8. RLS e privilégios
-- -----------------------------------------------------------------------------
alter table public.eventos_jornada       enable row level security;
alter table public.sementes_ledger       enable row level security;
alter table public.pautas_votacao        enable row level security;
alter table public.pautas_votos          enable row level security;
alter table public.destaques_mesa        enable row level security;
alter table public.expedicoes_membro     enable row level security;
alter table public.ciclos_historico      enable row level security;
alter table public.mural_sementes_envios enable row level security;

revoke all on public.eventos_jornada, public.sementes_ledger, public.pautas_votacao, public.pautas_votos,
  public.destaques_mesa, public.expedicoes_membro, public.ciclos_historico, public.mural_sementes_envios from anon;
revoke all on public.eventos_jornada, public.sementes_ledger, public.pautas_votacao, public.pautas_votos,
  public.destaques_mesa, public.expedicoes_membro, public.ciclos_historico, public.mural_sementes_envios from authenticated;

grant select, insert, delete         on public.eventos_jornada       to authenticated;
grant select, delete                 on public.sementes_ledger       to authenticated; -- crédito/débito só por RPC
grant select, insert, update, delete on public.pautas_votacao        to authenticated; -- escrita barrada pela RLS (admin)
grant select, delete                 on public.pautas_votos          to authenticated; -- voto só por RPC
grant select, insert, update, delete on public.destaques_mesa        to authenticated; -- escrita barrada pela RLS (admin)
grant select, insert, update, delete on public.expedicoes_membro     to authenticated;
grant select, insert, delete         on public.ciclos_historico      to authenticated; -- sem update: histórico não se reescreve
grant select, delete                 on public.mural_sementes_envios to authenticated; -- envio só por RPC

do $$
declare
  t text;
begin
  foreach t in array array['eventos_jornada', 'sementes_ledger', 'pautas_votacao', 'pautas_votos', 'destaques_mesa',
                           'expedicoes_membro', 'ciclos_historico', 'mural_sementes_envios'] loop
    execute format('drop policy if exists cc_%1$s_select on public.%1$I', t);
    execute format('drop policy if exists cc_%1$s_insert on public.%1$I', t);
    execute format('drop policy if exists cc_%1$s_update on public.%1$I', t);
    execute format('drop policy if exists cc_%1$s_delete on public.%1$I', t);
    execute format('drop policy if exists cc_%1$s_admin on public.%1$I', t);
  end loop;
end $$;

-- eventos_jornada: só os próprios. "mural_reacao_recebida" só nasce pela RPC semear_colega_mural.
create policy cc_eventos_jornada_select on public.eventos_jornada for select to authenticated
  using ((select auth.uid()) = user_id);
create policy cc_eventos_jornada_insert on public.eventos_jornada for insert to authenticated
  with check ((select auth.uid()) = user_id and tipo <> 'mural_reacao_recebida');
create policy cc_eventos_jornada_delete on public.eventos_jornada for delete to authenticated
  using ((select auth.uid()) = user_id);

-- sementes_ledger: lê e apaga (LGPD) só o próprio; nenhuma inserção direta.
create policy cc_sementes_ledger_select on public.sementes_ledger for select to authenticated
  using ((select auth.uid()) = user_id);
create policy cc_sementes_ledger_delete on public.sementes_ledger for delete to authenticated
  using ((select auth.uid()) = user_id);

-- pautas_votacao: membro lê as ativas; admin lê e escreve tudo.
create policy cc_pautas_votacao_select on public.pautas_votacao for select to authenticated
  using (ativa or public.cc_eh_admin());
create policy cc_pautas_votacao_admin on public.pautas_votacao for all to authenticated
  using (public.cc_eh_admin()) with check (public.cc_eh_admin());

-- pautas_votos: membro lê e apaga (LGPD) os seus; admin lê todos (para o painel).
create policy cc_pautas_votos_select on public.pautas_votos for select to authenticated
  using ((select auth.uid()) = user_id or public.cc_eh_admin());
create policy cc_pautas_votos_delete on public.pautas_votos for delete to authenticated
  using ((select auth.uid()) = user_id);

-- destaques_mesa: a vitrine passa por destaques_mesa_listar(); direto na tabela, só admin
-- (e o próprio autor destacado, que pode ler e apagar a linha dele pela LGPD).
create policy cc_destaques_mesa_select on public.destaques_mesa for select to authenticated
  using (public.cc_eh_admin() or (select auth.uid()) = autor_user_id);
create policy cc_destaques_mesa_delete on public.destaques_mesa for delete to authenticated
  using (public.cc_eh_admin() or (select auth.uid()) = autor_user_id);
create policy cc_destaques_mesa_admin on public.destaques_mesa for all to authenticated
  using (public.cc_eh_admin()) with check (public.cc_eh_admin());

-- expedicoes_membro: tudo só nas próprias linhas; o vínculo precisa ser com um registro do próprio Caderno.
create policy cc_expedicoes_membro_select on public.expedicoes_membro for select to authenticated
  using ((select auth.uid()) = user_id);
create policy cc_expedicoes_membro_insert on public.expedicoes_membro for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'ativa' and caderno_id is null);
create policy cc_expedicoes_membro_update on public.expedicoes_membro for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (caderno_id is null or exists (select 1 from public.caderno_friccao c where c.id = caderno_id and c.user_id = (select auth.uid())))
  );
create policy cc_expedicoes_membro_delete on public.expedicoes_membro for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ciclos_historico: lê, cria (com a trava de 90 dias) e apaga (LGPD) só os próprios.
create policy cc_ciclos_historico_select on public.ciclos_historico for select to authenticated
  using ((select auth.uid()) = user_id);
create policy cc_ciclos_historico_insert on public.ciclos_historico for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy cc_ciclos_historico_delete on public.ciclos_historico for delete to authenticated
  using ((select auth.uid()) = user_id);

-- mural_sementes_envios: o remetente vê e apaga os próprios envios; o autor do post nunca vê quem semeou.
create policy cc_mural_sementes_envios_select on public.mural_sementes_envios for select to authenticated
  using ((select auth.uid()) = remetente_id);
create policy cc_mural_sementes_envios_delete on public.mural_sementes_envios for delete to authenticated
  using ((select auth.uid()) = remetente_id);

-- -----------------------------------------------------------------------------
-- 9. RPC: creditar_semente_marco
--    Valores fixos por marco: Bloco 1 +1, Bloco 2 +1, Espelho+Protocolo +1, Exercício+Transferência +2
--    (máx. 5 por debate), Microcalibração +1, Expedição +3. Teto semanal: 10 Sementes por membro.
--    Acima do teto semanal nada se perde: o crédito fica pendente e o app tenta de novo na semana seguinte.
-- -----------------------------------------------------------------------------
create or replace function public.creditar_semente_marco(p_motivo text, p_referencia text, p_delta integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_esperado int;
  v_evento text;
  v_debate int;
  v_semana int;
begin
  if v_uid is null then
    raise exception 'Faça login para receber Sementes.' using errcode = '42501';
  end if;
  if p_referencia is null or p_referencia !~ '^[a-z0-9][a-z0-9_-]{0,119}$' then
    return jsonb_build_object('ok', false, 'motivo', 'referencia_invalida');
  end if;
  v_esperado := case p_motivo
    when 'bloco_1' then 1 when 'bloco_2' then 1 when 'espelho_protocolo' then 1
    when 'exercicio_transferencia' then 2 when 'micro' then 1 when 'expedicao' then 3 end;
  if v_esperado is null then
    return jsonb_build_object('ok', false, 'motivo', 'motivo_invalido');
  end if;
  if p_delta is distinct from v_esperado then
    return jsonb_build_object('ok', false, 'motivo', 'delta_invalido', 'esperado', v_esperado);
  end if;

  -- O marco precisa existir de verdade.
  if p_motivo in ('bloco_1', 'bloco_2', 'espelho_protocolo', 'exercicio_transferencia') then
    v_evento := case p_motivo
      when 'bloco_1' then 'bloco_1_concluido' when 'bloco_2' then 'bloco_2_concluido'
      when 'espelho_protocolo' then 'espelho_protocolo_ok' else 'exercicio_transferencia_ok' end;
    if not exists (select 1 from public.eventos_jornada e where e.user_id = v_uid and e.tipo = v_evento and e.alvo = p_referencia) then
      return jsonb_build_object('ok', false, 'motivo', 'sem_marco');
    end if;
  elsif p_motivo = 'micro' then
    if not exists (select 1 from public.calibracoes c where c.user_id = v_uid and c.conteudo_slug = p_referencia) then
      return jsonb_build_object('ok', false, 'motivo', 'sem_marco');
    end if;
  elsif p_motivo = 'expedicao' then
    if not exists (
      select 1 from public.expedicoes_membro x
        join public.caderno_friccao c on c.id = x.caderno_id and c.user_id = v_uid
       where x.user_id = v_uid and x.slug = p_referencia and x.status = 'concluida'
         and char_length(trim(c.texto)) >= 40
    ) then
      return jsonb_build_object('ok', false, 'motivo', 'sem_marco');
    end if;
  end if;

  -- Um crédito por vez por membro (evita corrida entre abas).
  perform pg_advisory_xact_lock(hashtextextended('cc-sementes:' || v_uid::text, 0));

  if exists (select 1 from public.sementes_ledger l where l.user_id = v_uid and l.motivo = p_motivo and l.referencia = p_referencia) then
    return jsonb_build_object('ok', true, 'creditada', false, 'motivo', 'ja_creditado');
  end if;

  if p_motivo in ('bloco_1', 'bloco_2', 'espelho_protocolo', 'exercicio_transferencia') then
    select coalesce(sum(l.delta), 0) into v_debate from public.sementes_ledger l
     where l.user_id = v_uid and l.referencia = p_referencia
       and l.motivo in ('bloco_1', 'bloco_2', 'espelho_protocolo', 'exercicio_transferencia');
    if v_debate + p_delta > 5 then
      return jsonb_build_object('ok', false, 'motivo', 'teto_debate');
    end if;
  end if;

  select coalesce(sum(l.delta), 0) into v_semana from public.sementes_ledger l
   where l.user_id = v_uid and l.delta > 0 and l.criado_em >= public.cc_inicio_semana();
  if v_semana + p_delta > 10 then
    return jsonb_build_object('ok', false, 'motivo', 'teto_semanal', 'restante', greatest(0, 10 - v_semana));
  end if;

  insert into public.sementes_ledger (user_id, delta, motivo, referencia) values (v_uid, p_delta, p_motivo, p_referencia);
  return jsonb_build_object('ok', true, 'creditada', true, 'delta', p_delta);
end;
$$;
revoke all on function public.creditar_semente_marco(text, text, integer) from public, anon;
grant execute on function public.creditar_semente_marco(text, text, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 10. RPC: votar_pauta_com_sementes
-- -----------------------------------------------------------------------------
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
  if not exists (select 1 from public.pautas_votacao p where p.id = p_pauta_id and p.ativa) then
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

-- -----------------------------------------------------------------------------
-- 11. RPC: semear_colega_mural
--     Até 3 envios por semana por remetente, um por post, nunca no próprio post.
--     O autor recebe +1 (respeitando o teto semanal dele) e um aviso privado (evento mural_reacao_recebida).
--     Não existe contador público: o post não mostra quantas Sementes recebeu.
-- -----------------------------------------------------------------------------
create or replace function public.semear_colega_mural(p_post_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_post record;
  v_envios int;
  v_semana int;
  v_creditada boolean := false;
begin
  if v_uid is null then
    raise exception 'Faça login para semear.' using errcode = '42501';
  end if;
  select p.id, p.user_id, p.turma_id, p.conteudo_slug, p.oculto_moderacao into v_post
    from public.mural_posts p where p.id = p_post_id;
  if not found or v_post.oculto_moderacao or not (public.cc_eh_admin() or public.cc_tem_acesso_turma(v_post.turma_id)) then
    return jsonb_build_object('ok', false, 'motivo', 'post_indisponivel');
  end if;
  if v_post.user_id = v_uid then
    return jsonb_build_object('ok', false, 'motivo', 'auto_envio');
  end if;

  -- Trava os dois membros sempre na mesma ordem (evita impasse entre dois envios cruzados).
  perform pg_advisory_xact_lock(hashtextextended('cc-sementes:' || least(v_uid::text, v_post.user_id::text), 0));
  perform pg_advisory_xact_lock(hashtextextended('cc-sementes:' || greatest(v_uid::text, v_post.user_id::text), 0));

  if exists (select 1 from public.mural_sementes_envios e where e.remetente_id = v_uid and e.post_id = p_post_id) then
    return jsonb_build_object('ok', false, 'motivo', 'ja_semeado');
  end if;
  select count(*) into v_envios from public.mural_sementes_envios e
   where e.remetente_id = v_uid and e.criado_em >= public.cc_inicio_semana();
  if v_envios >= 3 then
    return jsonb_build_object('ok', false, 'motivo', 'limite_semanal');
  end if;

  insert into public.mural_sementes_envios (remetente_id, post_id) values (v_uid, p_post_id);

  select coalesce(sum(l.delta), 0) into v_semana from public.sementes_ledger l
   where l.user_id = v_post.user_id and l.delta > 0 and l.criado_em >= public.cc_inicio_semana();
  if v_semana < 10 then
    insert into public.sementes_ledger (user_id, delta, motivo, referencia)
    values (v_post.user_id, 1, 'semente_recebida', 's-' || md5(p_post_id::text || ':' || v_uid::text));
    v_creditada := true;
  end if;

  insert into public.eventos_jornada (user_id, tipo, alvo, meta)
  values (v_post.user_id, 'mural_reacao_recebida', v_post.conteudo_slug, jsonb_build_object('creditada', v_creditada));

  return jsonb_build_object('ok', true, 'restantes', 2 - v_envios);
end;
$$;
revoke all on function public.semear_colega_mural(uuid) from public, anon;
grant execute on function public.semear_colega_mural(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 12. RPC: destaques_mesa_listar (vitrine do Acervo; nunca devolve user_id)
-- -----------------------------------------------------------------------------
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
   order by d.criado_em desc
   limit 40;
$$;
revoke all on function public.destaques_mesa_listar() from public, anon;
grant execute on function public.destaques_mesa_listar() to authenticated;

-- -----------------------------------------------------------------------------
-- 13. RPC: resumo_retencao_admin (só agregados dos últimos 30 dias; nenhum texto, nenhum nome)
-- -----------------------------------------------------------------------------
create or replace function public.resumo_retencao_admin()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_desde timestamptz := now() - interval '30 days';
  v jsonb;
begin
  if auth.uid() is null or not public.cc_eh_admin() then
    raise exception 'Só a administração vê o Pulso da Comunidade.' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'gerado_em', now(),
    'anamnese', (
      select jsonb_build_object(
        'perfis', count(*),
        'concluidas', count(*) filter (where p.anamnese_ciclo_atual >= 1),
        'concluidas_30d', count(*) filter (where p.anamnese_concluida_em >= v_desde),
        'reavaliadas', count(*) filter (where p.anamnese_ciclo_atual >= 2))
      from public.perfis_membros p),
    'funil', coalesce((
      select jsonb_agg(f order by f->>'debate')
        from (
          select jsonb_build_object(
            'debate', e.alvo,
            'bloco_1', count(distinct e.user_id) filter (where e.tipo = 'bloco_1_concluido'),
            'bloco_2', count(distinct e.user_id) filter (where e.tipo = 'bloco_2_concluido'),
            'espelho_protocolo', count(distinct e.user_id) filter (where e.tipo = 'espelho_protocolo_ok'),
            'exercicio_transferencia', count(distinct e.user_id) filter (where e.tipo = 'exercicio_transferencia_ok'),
            'micro_concluida', count(distinct e.user_id) filter (where e.tipo = 'micro_concluida'),
            'mural_postado', count(distinct e.user_id) filter (where e.tipo = 'mural_postado')) as f
            from public.eventos_jornada e
           where e.criado_em >= v_desde and e.alvo is not null
             and e.tipo in ('bloco_1_concluido', 'bloco_2_concluido', 'espelho_protocolo_ok',
                            'exercicio_transferencia_ok', 'micro_concluida', 'mural_postado')
           group by e.alvo
        ) s), '[]'::jsonb),
    'lentes_audio', coalesce((
      select jsonb_agg(jsonb_build_object('lente', alvo, 'total', n, 'membros', m) order by n desc)
        from (select e.alvo, count(*) as n, count(distinct e.user_id) as m from public.eventos_jornada e
               where e.tipo = 'lente_audio_ouvido' and e.criado_em >= v_desde and e.alvo is not null
               group by e.alvo order by count(*) desc limit 5) s), '[]'::jsonb),
    'lentes_stories', coalesce((
      select jsonb_agg(jsonb_build_object('lente', alvo, 'total', n, 'membros', m) order by n desc)
        from (select e.alvo, count(*) as n, count(distinct e.user_id) as m from public.eventos_jornada e
               where e.tipo = 'stories_gerado' and e.criado_em >= v_desde and e.alvo is not null
               group by e.alvo order by count(*) desc limit 5) s), '[]'::jsonb),
    'pautas', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'titulo', titulo, 'tipo', tipo, 'ativa', ativa, 'sementes', sementes, 'votantes', votantes)
                       order by sementes desc, criado_em desc)
        from (select p.id, p.titulo, p.tipo, p.ativa, p.criado_em,
                     coalesce(sum(v.sementes), 0) as sementes, count(distinct v.user_id) as votantes
                from public.pautas_votacao p left join public.pautas_votos v on v.pauta_id = p.id
               where p.ativa or p.criado_em >= v_desde
               group by p.id) s), '[]'::jsonb),
    'membros_ativos_30d', (select count(distinct e.user_id) from public.eventos_jornada e where e.criado_em >= v_desde),
    'sem_retorno_14d', (
      select count(*) from public.perfis_membros p
       where p.anamnese_ciclo_atual >= 1
         and coalesce(p.anamnese_concluida_em, p.updated_at) < now() - interval '14 days'
         and not exists (select 1 from public.eventos_jornada e
                          where e.user_id = p.user_id and e.criado_em >= now() - interval '14 days'
                            and e.tipo <> 'mural_reacao_recebida')),
    'sementes_30d', (select coalesce(sum(l.delta), 0) from public.sementes_ledger l where l.delta > 0 and l.criado_em >= v_desde)
  ) into v;
  return v;
end;
$$;
revoke all on function public.resumo_retencao_admin() from public, anon;
grant execute on function public.resumo_retencao_admin() to authenticated;

commit;

-- Conferência rápida depois de rodar (deve listar 8 tabelas com rowsecurity = true):
-- select tablename, rowsecurity from pg_tables where schemaname = 'public'
--  and tablename in ('eventos_jornada','sementes_ledger','pautas_votacao','pautas_votos','destaques_mesa',
--                    'expedicoes_membro','ciclos_historico','mural_sementes_envios');
