-- Ágora: lapidação (encerrar canal, bloquear, denunciar, fios vencem em 14 dias, atividade recente, quórum só com card ligado).
-- Não apaga tabela, coluna nem dado. Cria o que falta e troca funções já existentes. Pode rodar mais de uma vez.
begin;

/* ---------- 1. Tabelas e colunas novas ---------- */
alter table public.agora_profiles add column if not exists last_seen_at timestamptz; -- só ordena os Pares; ninguém vê
alter table public.agora_fios add column if not exists expirado_em timestamptz;

create table if not exists public.agora_bloqueios (
  de_id uuid not null references auth.users(id) on delete cascade,
  para_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (de_id, para_id),
  check (de_id <> para_id)
);

-- um par por linha (a_id < b_id); só um fio aceito depois desta data reabre o canal
create table if not exists public.agora_canais_encerrados (
  a_id uuid not null references auth.users(id) on delete cascade,
  b_id uuid not null references auth.users(id) on delete cascade,
  por_id uuid not null references auth.users(id) on delete cascade,
  encerrado_em timestamptz not null default now(),
  primary key (a_id, b_id),
  check (a_id < b_id)
);

create table if not exists public.agora_denuncias (
  id uuid primary key default gen_random_uuid(),
  de_id uuid not null references auth.users(id) on delete cascade,
  alvo_id uuid not null references auth.users(id) on delete cascade,
  mesa_id uuid,          -- preenchido quando a denúncia é de um aviso da Mesa
  trecho text,           -- cópia do aviso no momento da denúncia
  motivo text not null check (char_length(btrim(motivo)) between 3 and 200),
  created_at timestamptz not null default now(),
  resolvido_em timestamptz
);

alter table public.agora_bloqueios enable row level security;
alter table public.agora_canais_encerrados enable row level security;
alter table public.agora_denuncias enable row level security;
revoke all on public.agora_bloqueios, public.agora_canais_encerrados, public.agora_denuncias from public, anon, authenticated;

/* ---------- 2. Regras centrais ---------- */
-- p_alvo some para p_quem? Quem bloqueou nunca vê; o outro lado também não, salvo a administração.
create or replace function public.agora_escondido(p_alvo uuid, p_quem uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_quem is not null and (
    exists (select 1 from public.agora_bloqueios where de_id = p_quem and para_id = p_alvo)
    or (exists (select 1 from public.agora_bloqueios where de_id = p_alvo and para_id = p_quem)
        and not exists (select 1 from public.profiles p where p.id = p_quem and lower(coalesce(p.role::text, '')) = 'admin')));
$$;

create or replace function public.agora_encerrado_em(p_a uuid, p_b uuid)
returns timestamptz language sql stable security definer set search_path = public, pg_temp as $$
  select encerrado_em from public.agora_canais_encerrados where a_id = least(p_a, p_b) and b_id = greatest(p_a, p_b);
$$;

-- A vitrine é a base de toda listagem: o bloqueio entra aqui e vale para cards, sinais, Mesa, respostas e fotos.
create or replace view public.agora_cards_visiveis with (security_invoker = true) as
  select a.user_id, a.card_id, coalesce(nullif(btrim(pm.nome), ''), 'Membro') as nome,
         case when a.avatar_path is not null then a.avatar_path when a.avatar_oculto then null else pm.avatar_url end as avatar,
         pm.lente_atual as lente, pm.estagio, a.area, a.profissao, a.cidade, a.uf, a.frase_tipo, a.frase, a.aberturas,
         a.formacao, a.posso_ajudar, a.buscando, a.referencia_tipo, a.referencia, a.created_at, a.gallery_photos as fotos,
         a.featured_track
    from public.agora_profiles a
    join public.perfis_membros pm on pm.user_id = a.user_id
    join public.agora_lens_prompts lp on lp.lente_slug = pm.lente_atual
   where a.is_visible and not a.oculto_moderacao and public.agora_tem_acesso(a.user_id)
     and not public.agora_escondido(a.user_id, auth.uid());

create or replace function public.agora_mutuo(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.agora_ressonancias where de_id = p_a and para_id = p_b)
     and exists (select 1 from public.agora_ressonancias where de_id = p_b and para_id = p_a)
     and public.agora_encerrado_em(p_a, p_b) is null;
$$;

create or replace function public.agora_canal_aberto(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.agora_mutuo(p_a, p_b) or exists (
    select 1 from public.agora_fios f where f.status = 'aceito' and ((f.de_id = p_a and f.para_id = p_b) or (f.de_id = p_b and f.para_id = p_a))
      and f.respondido_em > coalesce(public.agora_encerrado_em(p_a, p_b), '-infinity'));
$$;

-- Situação do fio para quem olha. Ignorado e sem resposta aparecem iguais, para a recusa não se revelar:
-- nos dois casos o par é liberado depois de 14 dias.
create or replace function public.agora_fio_estado(p_eu uuid, p_outro uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when exists (select 1 from public.agora_fios where status = 'aceito' and ((de_id = p_eu and para_id = p_outro) or (de_id = p_outro and para_id = p_eu))
           and respondido_em > coalesce(public.agora_encerrado_em(p_eu, p_outro), '-infinity')) then 'aceito'
    when exists (select 1 from public.agora_fios where status = 'pendente' and de_id = p_outro and para_id = p_eu
           and created_at > now() - interval '14 days') then 'recebido'
    when exists (select 1 from public.agora_fios f where f.de_id = p_eu and f.para_id = p_outro and f.created_at > now() - interval '14 days'
           -- quem encerrou o canal pode puxar de novo na hora; o outro lado espera o prazo
           and not exists (select 1 from public.agora_canais_encerrados e where e.a_id = least(p_eu, p_outro) and e.b_id = greatest(p_eu, p_outro)
                 and e.por_id = p_eu and f.created_at < e.encerrado_em)) then 'enviado'
    else 'nenhum' end;
$$;

create or replace function public.agora_puxar_fio(p_card uuid, p_ancora text, p_texto text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_para uuid := public.agora_destino(v_eu, p_card);
  v_estado text;
begin
  perform pg_advisory_xact_lock(hashtextextended('agora_fio:' || least(v_eu, v_para) || greatest(v_eu, v_para), 0));
  v_estado := public.agora_fio_estado(v_eu, v_para);
  if v_estado <> 'nenhum' then
    return jsonb_build_object('ok', false, 'motivo', v_estado);
  end if;
  if (select count(*) from public.agora_fios where de_id = v_eu and created_at > now() - interval '1 day') >= 10 then
    return jsonb_build_object('ok', false, 'motivo', 'limite');
  end if;
  -- pendentes deste par que já venceram (ou ficaram antes de um encerramento) deixam de ocupar a vaga
  update public.agora_fios set status = 'ignorado', respondido_em = now(), expirado_em = now()
   where status = 'pendente' and least(de_id, para_id) = least(v_eu, v_para) and greatest(de_id, para_id) = greatest(v_eu, v_para);
  insert into public.agora_fios (de_id, para_id, ancora, texto) values (v_eu, v_para, p_ancora, btrim(p_texto));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.agora_responder_fio(p_fio uuid, p_aceitar boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  update public.agora_fios set status = case when p_aceitar then 'aceito' else 'ignorado' end, respondido_em = now(), visto_em = coalesce(visto_em, now())
   where id = p_fio and para_id = v_eu and status = 'pendente' and created_at > now() - interval '14 days'
     and not public.agora_escondido(de_id, v_eu);
  return jsonb_build_object('ok', found);
end;
$$;

create or replace function public.agora_mapa(p_area text default null, p_uf text default null, p_cidade text default null, p_abertura text default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return jsonb_build_object(
    'eu', (select jsonb_build_object('lente', pm.lente_atual, 'anamnese', pm.anamnese_ciclo_atual >= 1 and pm.lente_atual is not null,
             'visivel', exists (select 1 from public.agora_cards_visiveis v where v.user_id = v_eu))
             from (select 1) um left join public.perfis_membros pm on pm.user_id = v_eu),
    'nao_lidos', (select count(*) from public.agora_ressonancias s join public.agora_cards_visiveis v on v.user_id = s.de_id where s.para_id = v_eu and s.visto_em is null)
      + (select count(*) from public.agora_fios s join public.agora_cards_visiveis v on v.user_id = s.de_id where s.para_id = v_eu and s.status = 'pendente' and s.visto_em is null
          and s.created_at > now() - interval '14 days')
      + (select count(*) from public.agora_fios s join public.agora_cards_visiveis v on v.user_id = s.para_id where s.de_id = v_eu and s.status = 'aceito' and s.aceite_visto_em is null)
      + (select count(*) from public.agora_indicacoes s join public.agora_cards_visiveis v on v.user_id = s.de_id where s.para_id = v_eu and s.visto_em is null),
    'lentes', (select coalesce(jsonb_agg(jsonb_build_object('slug', lp.lente_slug, 'sintese', lp.sintese, 'pergunta', lp.pergunta,
        'membros', (select count(*) from public.agora_cards_visiveis c where c.lente = lp.lente_slug and public.agora_passa_filtro(c, p_area, p_uf, p_cidade, p_abertura)),
        'censo', (select coalesce(jsonb_agg(x.area order by x.n desc, x.area), '[]'::jsonb) from (
            select c.area, count(*) n from public.agora_cards_visiveis c where c.lente = lp.lente_slug and c.area is not null and c.area <> 'outra'
             group by c.area order by count(*) desc, c.area limit 3) x))), '[]'::jsonb)
      from public.agora_lens_prompts lp),
    'locais', (select coalesce(jsonb_agg(jsonb_build_object('uf', l.uf, 'cidade', l.cidade) order by l.uf, l.cidade nulls first), '[]'::jsonb) from (
        select uf, min(btrim(cidade)) cidade from public.agora_cards_visiveis where uf is not null group by uf, lower(btrim(cidade))) l)
  );
end;
$$;

create or replace function public.agora_abrir_card(p_card uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  c public.agora_cards_visiveis;
begin
  select * into c from public.agora_cards_visiveis where card_id = p_card;
  if c.user_id is null then
    raise exception 'card_indisponivel' using errcode = 'P0001';
  end if;
  return to_jsonb(c) - 'user_id' - 'created_at' || jsonb_build_object(
    'e_meu', c.user_id = v_eu,
    'minha_lente', (select lente_atual from public.perfis_membros where user_id = v_eu),
    'mutuo', public.agora_mutuo(v_eu, c.user_id),
    'meu_motivo', (select motivo from public.agora_ressonancias where de_id = v_eu and para_id = c.user_id),
    'fio', public.agora_fio_estado(v_eu, c.user_id),
    'canal', public.agora_canal_aberto(v_eu, c.user_id),
    'contatos', public.agora_contatos(c.user_id, v_eu));
end;
$$;

create or replace function public.agora_caixa()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return jsonb_build_object(
    'ressonancias', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select c.card_id, c.nome, c.avatar, c.lente, s.motivo, s.visto_em is null as novo, public.agora_mutuo(v_eu, s.de_id) as mutuo, s.created_at as criado_em
        from public.agora_ressonancias s join public.agora_cards_visiveis c on c.user_id = s.de_id where s.para_id = v_eu order by s.created_at desc limit 50) x),
    'fios', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select s.id, c.card_id, c.nome, c.avatar, c.lente, s.ancora, s.texto,
             case when s.status = 'aceito' and s.respondido_em <= public.agora_encerrado_em(v_eu, s.de_id) then 'encerrado' else s.status end as status,
             s.visto_em is null and s.status = 'pendente' as novo, s.created_at as criado_em
        from public.agora_fios s join public.agora_cards_visiveis c on c.user_id = s.de_id
       where s.para_id = v_eu and (s.status = 'aceito' or (s.status = 'pendente' and s.created_at > now() - interval '14 days')) order by s.created_at desc limit 50) x),
    'enviados', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select c.card_id, c.nome, c.avatar, c.lente, s.ancora, s.texto, case when s.status = 'aceito' and s.respondido_em <= public.agora_encerrado_em(v_eu, s.para_id) then 'encerrado'
                  when s.status = 'aceito' then 'aceito'
                  when s.created_at <= now() - interval '14 days' then 'expirado' else 'enviado' end as status,
             s.status = 'aceito' and s.aceite_visto_em is null as novo, s.created_at as criado_em
        from public.agora_fios s join public.agora_cards_visiveis c on c.user_id = s.para_id where s.de_id = v_eu order by s.created_at desc limit 50) x),
    'indicacoes', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select c.card_id, c.nome, c.avatar, c.lente, s.tipo, s.titulo, s.nota, s.media_meta, s.visto_em is null as novo, s.created_at as criado_em
        from public.agora_indicacoes s join public.agora_cards_visiveis c on c.user_id = s.de_id where s.para_id = v_eu order by s.created_at desc limit 50) x));
end;
$$;

create or replace function public.agora_meu_card()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return jsonb_build_object(
    'perfil', (select jsonb_build_object('nome', nome, 'avatar', avatar_url, 'lente', lente_atual, 'estagio', estagio,
      'anamnese', anamnese_ciclo_atual >= 1 and lente_atual is not null) from public.perfis_membros where user_id = v_eu),
    'card', (select to_jsonb(a) - 'user_id' - 'created_at' - 'updated_at' - 'ativado_em' - 'last_seen_at' from public.agora_profiles a where a.user_id = v_eu),
    'midia', jsonb_build_object('orfaos', (select coalesce(jsonb_agg(o.name), '[]'::jsonb) from storage.objects o
      where o.bucket_id = 'agora-media' and o.name like v_eu::text || '/%' and o.created_at < now() - interval '10 minutes'
        and not exists (select 1 from public.agora_profiles a where a.user_id = v_eu
          and (a.avatar_path = o.name or a.gallery_photos @> jsonb_build_array(jsonb_build_object('path', o.name)))))));
end;
$$;

-- a vitrine passa a dizer a Afinidade que EU marquei (só eu vejo)
create or replace function public.agora_listar_cards(p_lente text default null, p_area text default null, p_uf text default null,
  p_cidade text default null, p_abertura text default null, p_pular int default 0)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  -- 24 por página + 1 para a tela saber se há mais. Ordem de chegada, nunca popularidade.
  return (select coalesce(jsonb_agg(to_jsonb(x) - 'ordem' order by x.ordem), '[]'::jsonb) from (
    select row_number() over (order by c.created_at desc, c.card_id) as ordem, c.card_id, c.nome, c.avatar, c.lente, c.estagio, c.area, c.profissao, c.cidade, c.uf,
           c.frase_tipo, c.frase, c.aberturas, c.user_id = v_eu as e_meu, public.agora_mutuo(v_eu, c.user_id) as mutuo,
           c.featured_track is not null as tem_musica,
           (select motivo from public.agora_ressonancias r where r.de_id = v_eu and r.para_id = c.user_id) as meu_motivo
      from public.agora_cards_visiveis c
     where (p_lente is null or c.lente = p_lente) and public.agora_passa_filtro(c, p_area, p_uf, p_cidade, p_abertura)
     order by c.created_at desc, c.card_id
     limit 25 offset greatest(0, coalesce(p_pular, 0))) x);
end;
$$;

/* ---------- 3. Pares (ativos primeiro) e quórum (só card ligado) ---------- */

create or replace function public.agora_montar_pares(p_uid uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_semana text := to_char((now() at time zone 'America/Sao_Paulo'), 'IYYY-"W"IW');
  eu public.agora_cards_visiveis;
  v_cidade text;
  v_tipo text;
  v_par uuid;
begin
  select * into eu from public.agora_cards_visiveis where user_id = p_uid;
  if eu.user_id is null then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('agora_pares:' || p_uid, 0));
  select city_normalized into v_cidade from public.agora_profiles where user_id = p_uid;

  -- sai quem deixou de estar visível ou já virou conexão/fio
  delete from public.agora_pares p where p.user_id = p_uid and (p.semana <> v_semana
    or not exists (select 1 from public.agora_cards_visiveis c where c.user_id = p.par_id)
    or public.agora_escondido(p.par_id, p_uid)
    or public.agora_canal_aberto(p_uid, p.par_id)
    or exists (select 1 from public.agora_fios f where f.status = 'pendente' and f.created_at > now() - interval '14 days'
         and least(f.de_id, f.para_id) = least(p_uid, p.par_id) and greatest(f.de_id, f.para_id) = greatest(p_uid, p.par_id)));

  foreach v_tipo in array array['espelho', 'ponte_pratica', 'contraste'] loop
    continue when exists (select 1 from public.agora_pares where user_id = p_uid and semana = v_semana and tipo = v_tipo);
    v_par := null;
    select x.user_id into v_par from (
      select c.user_id,
        case v_tipo
          when 'espelho' then
            (case when c.lente = eu.lente then 4 else 0 end)
            + (case when c.area = eu.area and c.area <> 'outra' then 2 else 0 end)
            + (case when public.agora_palavras(c.referencia) && public.agora_palavras(eu.referencia) then 1 else 0 end)
          when 'ponte_pratica' then
            (case when public.agora_palavras(c.posso_ajudar) && public.agora_palavras(eu.buscando) then 4 else 0 end)
            + (case when public.agora_palavras(c.buscando) && public.agora_palavras(eu.posso_ajudar) then 4 else 0 end)
            + (case when a.city_normalized = v_cidade then 2 else 0 end)
            + (case when c.area = eu.area and c.area <> 'outra' then 1 else 0 end)
          else
            (case when c.lente <> eu.lente and public.agora_tier(c.user_id) = 2 then 1 else 0 end)
        end as pontos,
        coalesce(a.last_seen_at > now() - interval '14 days', false) as ativo
        from public.agora_cards_visiveis c join public.agora_profiles a on a.user_id = c.user_id
       where c.user_id <> p_uid
         and not public.agora_escondido(c.user_id, p_uid)
         and not public.agora_canal_aberto(p_uid, c.user_id)
         and not exists (select 1 from public.agora_fios f where f.status = 'pendente' and f.created_at > now() - interval '14 days'
               and least(f.de_id, f.para_id) = least(p_uid, c.user_id) and greatest(f.de_id, f.para_id) = greatest(p_uid, c.user_id))
         and not exists (select 1 from public.agora_pares p where p.user_id = p_uid and p.semana = v_semana and p.par_id = c.user_id)
    ) x
    where x.pontos > 0
    order by x.ativo desc, x.pontos desc, md5(p_uid::text || v_semana || x.user_id::text)
    limit 1;
    if v_par is not null then
      insert into public.agora_pares (user_id, semana, tipo, par_id) values (p_uid, v_semana, v_tipo, v_par);
    end if;
  end loop;
end;
$$;

create or replace function public.get_agora_city_quorum()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  a public.agora_profiles;
  v_total int := 0;
begin
  select * into a from public.agora_profiles where user_id = v_eu;
  if a.city_normalized is not null then
    select count(*) into v_total from public.agora_profiles p
     where p.city_normalized = a.city_normalized and p.meetup_opt_in and p.is_visible and not p.oculto_moderacao and public.agora_tem_acesso(p.user_id);
  end if;
  return jsonb_build_object(
    'city_display', case when a.city_normalized is not null then btrim(a.cidade) || coalesce('/' || a.uf, '') end,
    'city_normalized', a.city_normalized,
    'count_opt_in', v_total,
    'quorum_target', 5,
    'user_opted_in', coalesce(a.meetup_opt_in, false),
    'quorum_reached', v_total >= 5);
end;
$$;

create or replace function public.admin_get_city_quorums()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.cc_eh_admin() then
    raise exception 'Só a administração.' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.count_opt_in desc, x.city_normalized), '[]'::jsonb) from (
    select p.city_normalized,
           min(btrim(p.cidade) || coalesce('/' || p.uf, '')) as city_display,
           count(*) as count_opt_in,
           count(*) >= 5 as quorum_reached,
           jsonb_agg(jsonb_build_object(
             'card_id', p.card_id,
             'nome', coalesce(nullif(btrim(pm.nome), ''), 'Membro'),
             'filosofo', pm.lente_atual,
             'cidade', btrim(p.cidade), 'uf', p.uf,
             -- contato marcado como oculto não aparece nem para a administração
             'contatos', jsonb_strip_nulls(jsonb_build_object(
               'whatsapp', case when p.whatsapp_nivel <> 'hidden' then p.whatsapp end,
               'instagram', case when p.instagram_nivel <> 'hidden' then p.instagram end,
               'linkedin', case when p.linkedin_nivel <> 'hidden' then p.linkedin end))
           ) order by pm.nome) as membros
      from public.agora_profiles p
      left join public.perfis_membros pm on pm.user_id = p.user_id
     where p.meetup_opt_in and p.city_normalized is not null and p.is_visible and not p.oculto_moderacao and public.agora_tem_acesso(p.user_id)
     group by p.city_normalized) x);
end;
$$;

/* ---------- 4. Ações novas ---------- */
create or replace function public.agora_presenca()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  update public.agora_profiles set last_seen_at = now()
   where user_id = v_eu and (last_seen_at is null or last_seen_at < now() - interval '1 hour');
end;
$$;

-- peça interna: de qual conta é este card (mesmo desligado)
create or replace function public.agora_dono(p_eu uuid, p_card uuid)
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  select user_id into v from public.agora_profiles where card_id = p_card;
  if v is null or v = p_eu then
    raise exception 'card_indisponivel' using errcode = 'P0001';
  end if;
  return v;
end;
$$;

-- peça interna: fecha o canal do par e apaga a espera de fios
create or replace function public.agora_fechar(p_eu uuid, p_outro uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.agora_canais_encerrados (a_id, b_id, por_id) values (least(p_eu, p_outro), greatest(p_eu, p_outro), p_eu)
  on conflict (a_id, b_id) do update set por_id = excluded.por_id, encerrado_em = now();
  update public.agora_fios set status = 'ignorado', respondido_em = now()
   where status = 'pendente' and least(de_id, para_id) = least(p_eu, p_outro) and greatest(de_id, para_id) = greatest(p_eu, p_outro);
end;
$$;

create or replace function public.agora_encerrar_canal(p_card uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_outro uuid := public.agora_dono(v_eu, p_card);
begin
  if not public.agora_canal_aberto(v_eu, v_outro) then
    return jsonb_build_object('ok', false, 'motivo', 'sem_canal');
  end if;
  perform public.agora_fechar(v_eu, v_outro);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.agora_bloquear(p_card uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_outro uuid := public.agora_dono(v_eu, p_card);
begin
  insert into public.agora_bloqueios (de_id, para_id) values (v_eu, v_outro) on conflict do nothing;
  perform public.agora_fechar(v_eu, v_outro); -- desbloquear depois não reabre contato sozinho
  delete from public.agora_pares where (user_id = v_eu and par_id = v_outro) or (user_id = v_outro and par_id = v_eu);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.agora_desbloquear(p_card uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_outro uuid := public.agora_dono(v_eu, p_card);
begin
  delete from public.agora_bloqueios where de_id = v_eu and para_id = v_outro;
  return jsonb_build_object('ok', found);
end;
$$;

create or replace function public.agora_bloqueados()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('card_id', a.card_id, 'nome', coalesce(nullif(btrim(pm.nome), ''), 'Membro'))
            order by b.created_at desc), '[]'::jsonb)
    from public.agora_bloqueios b
    join public.agora_profiles a on a.user_id = b.para_id
    left join public.perfis_membros pm on pm.user_id = b.para_id
   where b.de_id = v_eu);
end;
$$;

create or replace function public.agora_denunciar(p_card uuid, p_motivo text, p_mesa uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_outro uuid := public.agora_dono(v_eu, p_card);
  v_trecho text;
begin
  if char_length(btrim(coalesce(p_motivo, ''))) not between 3 and 200 then
    return jsonb_build_object('ok', false, 'motivo', 'motivo_curto');
  end if;
  if (select count(*) from public.agora_denuncias where de_id = v_eu and created_at > now() - interval '1 day') >= 10 then
    return jsonb_build_object('ok', false, 'motivo', 'limite');
  end if;
  if p_mesa is not null then
    select content into v_trecho from public.agora_mesa_posts where id = p_mesa and user_id = v_outro;
  end if;
  -- uma denúncia aberta por alvo: a nova atualiza o motivo
  update public.agora_denuncias set motivo = btrim(p_motivo), created_at = now()
   where de_id = v_eu and alvo_id = v_outro and mesa_id is not distinct from p_mesa and resolvido_em is null;
  if not found then
    insert into public.agora_denuncias (de_id, alvo_id, mesa_id, trecho, motivo) values (v_eu, v_outro, p_mesa, v_trecho, btrim(p_motivo));
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_agora_denuncias()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.agora_exigir_admin();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select d.id, d.motivo, d.trecho, d.mesa_id, d.created_at, a.card_id, a.oculto_moderacao as oculto,
           coalesce(nullif(btrim(pa.nome), ''), 'Membro') as alvo, coalesce(nullif(btrim(pd.nome), ''), 'Membro') as autor
      from public.agora_denuncias d
      left join public.agora_profiles a on a.user_id = d.alvo_id
      left join public.perfis_membros pa on pa.user_id = d.alvo_id
      left join public.perfis_membros pd on pd.user_id = d.de_id
     where d.resolvido_em is null
     order by d.created_at desc limit 100) x);
end;
$$;

create or replace function public.admin_agora_resolver_denuncia(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.agora_exigir_admin();
  update public.agora_denuncias set resolvido_em = now() where id = p_id and resolvido_em is null;
  return jsonb_build_object('ok', found);
end;
$$;

/* ---------- 5. Permissões ---------- */
revoke all on function public.agora_escondido(uuid, uuid), public.agora_encerrado_em(uuid, uuid), public.agora_dono(uuid, uuid),
  public.agora_fechar(uuid, uuid) from public, anon, authenticated;
revoke all on function public.agora_presenca(), public.agora_encerrar_canal(uuid), public.agora_bloquear(uuid), public.agora_desbloquear(uuid),
  public.agora_bloqueados(), public.agora_denunciar(uuid, text, uuid), public.admin_agora_denuncias(), public.admin_agora_resolver_denuncia(uuid)
  from public, anon;
grant execute on function public.agora_presenca(), public.agora_encerrar_canal(uuid), public.agora_bloquear(uuid), public.agora_desbloquear(uuid),
  public.agora_bloqueados(), public.agora_denunciar(uuid, text, uuid), public.admin_agora_denuncias(), public.admin_agora_resolver_denuncia(uuid)
  to authenticated;

commit;
