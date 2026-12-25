-- Planta do ciclo de 90 regas (Palco da Lente, Meu Perfil) · idempotente (pode rodar mais de uma vez)
-- Só acrescenta: 2 tabelas novas, 4 funções novas e 1 gatilho em cada tabela de prática. Não altera nenhum dado.
-- Regras: a planta nunca morre nem zera por ausência; no máximo 1 rega por dia civil de Brasília;
-- a prática de um dia libera a rega a partir do dia seguinte. O registro de prática guarda só o dia e o
-- lugar (Biblioteca, Cofre...), nunca o que a pessoa escreveu.
begin;

-- 1. Tabelas
create table if not exists public.planta_progresso (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plantada_em timestamptz,
  ciclo_numero int not null default 1 check (ciclo_numero >= 1),
  regas_no_ciclo int not null default 0 check (regas_no_ciclo between 0 and 90),
  frutos_colhidos int not null default 0 check (frutos_colhidos >= 0),
  ultima_rega_data date,
  ultima_acao_origem text,
  updated_at timestamptz not null default now()
);

create table if not exists public.planta_praticas (
  user_id uuid not null references auth.users(id) on delete cascade,
  dia date not null,
  origem text not null check (origem in ('biblioteca', 'cofre', 'atrito', 'contraponto', 'expedicao', 'agora')),
  registrada_em timestamptz not null default now(),
  primary key (user_id, dia, origem)
);

-- 2. Acesso: cada pessoa lê e apaga só o que é seu. Ninguém insere nem altera direto: só as funções abaixo.
alter table public.planta_progresso enable row level security;
alter table public.planta_praticas enable row level security;
revoke all on public.planta_progresso, public.planta_praticas from public, anon, authenticated;
grant select, delete on public.planta_progresso, public.planta_praticas to authenticated;

drop policy if exists cc_planta_progresso_select on public.planta_progresso;
create policy cc_planta_progresso_select on public.planta_progresso for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists cc_planta_progresso_delete on public.planta_progresso;
create policy cc_planta_progresso_delete on public.planta_progresso for delete to authenticated using ((select auth.uid()) = user_id);
drop policy if exists cc_planta_praticas_select on public.planta_praticas;
create policy cc_planta_praticas_select on public.planta_praticas for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists cc_planta_praticas_delete on public.planta_praticas;
create policy cc_planta_praticas_delete on public.planta_praticas for delete to authenticated using ((select auth.uid()) = user_id);

-- 3. O dia de hoje em Brasília (a virada é à meia-noite de lá, não a do servidor nem a do aparelho).
create or replace function public.planta_hoje()
returns date language sql stable set search_path = public, pg_temp as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;
revoke all on function public.planta_hoje() from public, anon, authenticated;

-- 4. Gatilho das práticas. Uma falha aqui nunca impede a pessoa de salvar o que fez.
create or replace function public.planta_registrar_pratica()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  n jsonb;
  o jsonb;
  v_eu uuid;
  v_quem uuid;
  v_slug text;
  v_origem text;
begin
  v_eu := auth.uid();
  if v_eu is null then return null; end if; -- manutenção pelo painel do Supabase não é prática
  n := to_jsonb(new);
  o := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  v_quem := coalesce(n ->> 'user_id', n ->> 'de_id')::uuid;
  v_slug := coalesce(n ->> 'conteudo_slug', '');

  case tg_table_name
    when 'caderno_friccao' then
      if btrim(coalesce(n ->> 'texto', '')) <> '' and (n ->> 'texto') is distinct from (o ->> 'texto') then
        v_origem := case
          when v_slug = 'atrito-do-dia' then 'atrito'
          when v_slug like 'contraponto-%' then 'contraponto'
          when v_slug like 'expedicao-%' then null -- conta quando a Expedição é concluída
          else 'biblioteca' end;
      end if;
    when 'calibracoes' then
      if tg_op = 'INSERT' or (n - 'updated_at') <> (o - 'updated_at') then v_origem := 'biblioteca'; end if;
    when 'eventos_jornada' then
      v_origem := case
        when tg_op <> 'INSERT' then null
        when n ->> 'tipo' in ('video_parte_concluida', 'leitura_engajada', 'bloco_1_concluido', 'bloco_2_concluido',
                              'espelho_protocolo_ok', 'exercicio_transferencia_ok') then 'biblioteca'
        when n ->> 'tipo' = 'cofre_revisitado' then 'cofre' end;
    when 'anamnese_dados_sensiveis' then
      if btrim(coalesce(n ->> 'conviccao_em_exame', '')) <> ''
         and (n ->> 'conviccao_em_exame') is distinct from (o ->> 'conviccao_em_exame') then v_origem := 'cofre'; end if;
    when 'progresso_conteudos' then
      -- Marcar um passo do protocolo conta; desmarcar, não.
      if v_slug ~ '^cofre-ciclo-[0-9]+$' and exists (
        select 1 from jsonb_each(n -> 'protocolo_passos') p
        where p.value not in ('false'::jsonb, 'null'::jsonb, '""'::jsonb)
          and p.value is distinct from (o -> 'protocolo_passos' -> p.key)) then v_origem := 'cofre'; end if;
    when 'expedicoes_membro' then
      if n ->> 'status' = 'concluida' and (o ->> 'status') is distinct from 'concluida' then v_origem := 'expedicao'; end if;
    when 'mural_posts' then
      if tg_op = 'INSERT' then v_origem := 'biblioteca'; end if;
    when 'agora_profiles' then
      -- Só mudanças que a pessoa fez no próprio card: moderação, aviso por e-mail e campos calculados ficam de fora.
      if tg_op = 'INSERT' or (n - array['updated_at', 'oculto_moderacao', 'avatar_oculto', 'profile_tier', 'city_normalized', 'email_notifications'])
         <> (o - array['updated_at', 'oculto_moderacao', 'avatar_oculto', 'profile_tier', 'city_normalized', 'email_notifications']) then v_origem := 'agora'; end if;
    when 'agora_lens_answers' then
      if (n ->> 'texto') is distinct from (o ->> 'texto') then v_origem := 'agora'; end if;
    when 'agora_fios' then
      if tg_op = 'INSERT' then v_origem := 'agora';
      elsif n ->> 'status' = 'aceito' and (o ->> 'status') is distinct from 'aceito' then
        v_origem := 'agora';
        v_quem := (n ->> 'para_id')::uuid; -- quem aceita o fio é quem recebeu
      end if;
    when 'agora_ressonancias', 'agora_indicacoes', 'agora_mesa_posts' then
      if tg_op = 'INSERT' then v_origem := 'agora'; end if;
    else null;
  end case;

  if v_origem is not null and v_quem = v_eu then
    insert into public.planta_praticas (user_id, dia, origem) values (v_eu, public.planta_hoje(), v_origem)
    on conflict (user_id, dia, origem) do update set registrada_em = now();
  end if;
  return null;
exception when others then
  return null;
end;
$$;
revoke all on function public.planta_registrar_pratica() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['caderno_friccao', 'calibracoes', 'eventos_jornada', 'anamnese_dados_sensiveis', 'progresso_conteudos',
    'expedicoes_membro', 'mural_posts', 'agora_profiles', 'agora_ressonancias', 'agora_fios', 'agora_lens_answers', 'agora_mesa_posts', 'agora_indicacoes'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists planta_pratica on public.%I', t);
      execute format('create trigger planta_pratica after insert or update on public.%I for each row execute function public.planta_registrar_pratica()', t);
    end if;
  end loop;
end $$;

-- 5. Como está a planta de quem chama, e se a rega de hoje está liberada.
create or replace function public.planta_estado()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := auth.uid();
  v_hoje date := public.planta_hoje();
  p public.planta_progresso;
  u public.planta_praticas;
  v_livre boolean;
begin
  if v_eu is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  select * into p from public.planta_progresso where user_id = v_eu;
  if p.plantada_em is not null then
    -- Prática de um dia anterior, feita desde a última rega (ou desde o plantio). Vale a mais recente.
    select * into u from public.planta_praticas
    where user_id = v_eu and dia < v_hoje
      and dia >= coalesce(p.ultima_rega_data, (p.plantada_em at time zone 'America/Sao_Paulo')::date)
    order by dia desc, registrada_em desc limit 1;
  end if;
  v_livre := u.dia is not null and p.regas_no_ciclo < 90 and p.ultima_rega_data is distinct from v_hoje;
  return jsonb_build_object(
    'plantada', p.plantada_em is not null,
    'ciclo_numero', coalesce(p.ciclo_numero, 1),
    'regas_no_ciclo', coalesce(p.regas_no_ciclo, 0),
    'frutos_colhidos', coalesce(p.frutos_colhidos, 0),
    'regada_hoje', coalesce(p.ultima_rega_data = v_hoje, false),
    'praticou_hoje', exists (select 1 from public.planta_praticas where user_id = v_eu and dia = v_hoje),
    'rega_liberada', v_livre,
    'acao_origem', case when v_livre then u.origem end,
    'acao_ontem', case when v_livre then u.dia = v_hoje - 1 end
  );
end;
$$;
revoke all on function public.planta_estado() from public, anon;
grant execute on function public.planta_estado() to authenticated;

-- 6. Plantar, regar e abrir o próximo ciclo. Tudo é conferido aqui; o "for update" segura o toque duplo.
create or replace function public.registrar_rega_planta(acao text default 'regar')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := auth.uid();
  v_hoje date := public.planta_hoje();
  p public.planta_progresso;
  e jsonb;
begin
  if v_eu is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  if acao is null or acao not in ('plantar', 'regar', 'novo_ciclo') then raise exception 'Ação inválida.' using errcode = '22023'; end if;

  if acao = 'plantar' then
    insert into public.planta_progresso (user_id, plantada_em) values (v_eu, now())
    on conflict (user_id) do update set plantada_em = now(), updated_at = now() where public.planta_progresso.plantada_em is null;
    return public.planta_estado() || jsonb_build_object('ok', true);
  end if;

  select * into p from public.planta_progresso where user_id = v_eu for update;
  if p.plantada_em is null then return public.planta_estado() || jsonb_build_object('ok', false, 'motivo', 'sem_semente'); end if;

  if acao = 'novo_ciclo' then
    if p.regas_no_ciclo < 90 then return public.planta_estado() || jsonb_build_object('ok', false, 'motivo', 'ciclo_em_curso'); end if;
    update public.planta_progresso
      set ciclo_numero = ciclo_numero + 1, regas_no_ciclo = 1, ultima_rega_data = v_hoje, updated_at = now()
      where user_id = v_eu;
    return public.planta_estado() || jsonb_build_object('ok', true);
  end if;

  e := public.planta_estado();
  if not (e ->> 'rega_liberada')::boolean then
    return e || jsonb_build_object('ok', false, 'motivo',
      case when p.regas_no_ciclo >= 90 then 'fruto_pronto' when p.ultima_rega_data = v_hoje then 'ja_regada' else 'sem_pratica' end);
  end if;
  update public.planta_progresso
    set regas_no_ciclo = regas_no_ciclo + 1,
        frutos_colhidos = frutos_colhidos + case when regas_no_ciclo = 89 then 1 else 0 end,
        ultima_rega_data = v_hoje, ultima_acao_origem = e ->> 'acao_origem', updated_at = now()
    where user_id = v_eu;
  return public.planta_estado() || jsonb_build_object('ok', true);
end;
$$;
revoke all on function public.registrar_rega_planta(text) from public, anon;
grant execute on function public.registrar_rega_planta(text) to authenticated;

commit;

-- Conferência (só leitura): tabelas_com_rls = 2, gatilhos = 13, e as três últimas colunas "true".
select
  (select count(*) from pg_class where oid in (to_regclass('public.planta_progresso'), to_regclass('public.planta_praticas')) and relrowsecurity) as tabelas_com_rls,
  (select count(*) from pg_trigger where tgname = 'planta_pratica') as gatilhos,
  has_function_privilege('authenticated', 'public.registrar_rega_planta(text)', 'execute') as membro_rega,
  not has_function_privilege('anon', 'public.registrar_rega_planta(text)', 'execute') as visitante_nao_rega,
  not has_table_privilege('authenticated', 'public.planta_progresso', 'insert')
    and not has_table_privilege('authenticated', 'public.planta_progresso', 'update') as so_as_funcoes_gravam;
