-- Ágora, Leva 1: nível do perfil, quórum de cidade, Mesa Aberta, Pares da Semana,
-- leitura recente e avisos por e-mail. Idempotente. Não altera tabelas de outras áreas,
-- nem as funções e policies que a Ágora já tem.
begin;

/* ---------- 1. Colunas novas ---------- */
alter table public.agora_profiles add column if not exists city_normalized text;
alter table public.agora_profiles add column if not exists meetup_opt_in boolean not null default false;
alter table public.agora_profiles add column if not exists email_notifications boolean not null default true;
alter table public.agora_profiles add column if not exists profile_tier smallint not null default 1;
alter table public.agora_profiles add column if not exists compartilhar_leitura boolean not null default false;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'agora_profiles_tier_check' and conrelid = 'public.agora_profiles'::regclass) then
    alter table public.agora_profiles add constraint agora_profiles_tier_check check (profile_tier in (1, 2));
  end if;
end $$;

create index if not exists agora_profiles_cidade on public.agora_profiles (city_normalized) where meetup_opt_in;

/* ---------- 2. Cidade normalizada: "Brasília/DF" e "brasilia - df" viram brasilia|df ---------- */
create or replace function public.agora_norm_cidade(p_cidade text, p_uf text)
returns text language plpgsql immutable set search_path = public, pg_temp as $$
declare
  v text := translate(lower(btrim(coalesce(p_cidade, ''))),
                      'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
                      'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn');
  v_uf text := lower(nullif(btrim(coalesce(p_uf, '')), ''));
  m text[];
begin
  -- UF escrita junto da cidade ("x/df", "x - df", "x, df", "x (df)")
  m := regexp_match(v, '^(.*?)\s*[/,(|-]\s*(ac|al|ap|am|ba|ce|df|es|go|ma|mt|ms|mg|pa|pb|pr|pe|pi|rj|rn|rs|ro|rr|sc|sp|se|to)\s*\)?$');
  if m is not null then
    v := m[1];
    v_uf := coalesce(v_uf, m[2]);
  end if;
  v := btrim(regexp_replace(v, '[^a-z0-9]+', ' ', 'g'));
  if v_uf is not null then
    v := regexp_replace(v, ' ' || v_uf || '$', ''); -- "brasilia df"
  end if;
  if v = '' or v_uf is null then
    return null;
  end if;
  return v || '|' || v_uf;
end;
$$;

/* ---------- 3. Nível do perfil (calculado no banco) ---------- */
create or replace function public.agora_calcula_tier(a public.agora_profiles)
returns smallint language sql stable security definer set search_path = public, pg_temp as $$
  select case when
        (a.area is not null or nullif(btrim(a.profissao), '') is not null)
    and nullif(btrim(a.cidade), '') is not null
    and nullif(btrim(a.frase), '') is not null
    and (nullif(btrim(a.posso_ajudar), '') is not null or nullif(btrim(a.buscando), '') is not null)
    and (nullif(btrim(a.referencia), '') is not null
         or a.avatar_path is not null
         or jsonb_array_length(a.gallery_photos) > 0
         or (not a.avatar_oculto and exists (select 1 from public.perfis_membros pm
              where pm.user_id = a.user_id and pm.avatar_url is not null)))
    and ((a.whatsapp is not null and a.whatsapp_nivel <> 'hidden')
         or (a.instagram is not null and a.instagram_nivel <> 'hidden')
         or (a.linkedin is not null and a.linkedin_nivel <> 'hidden'))
  then 2 else 1 end::smallint;
$$;

-- Nível na hora da consulta (a foto da conta pode mudar sem a pessoa salvar o card).
create or replace function public.agora_tier(p_uid uuid)
returns smallint language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select public.agora_calcula_tier(a) from public.agora_profiles a where a.user_id = p_uid), 1::smallint);
$$;

create or replace function public.agora_perfil_derivados()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.city_normalized := public.agora_norm_cidade(new.cidade, new.uf);
  new.profile_tier := public.agora_calcula_tier(new);
  return new;
end;
$$;

drop trigger if exists agora_profiles_derivados on public.agora_profiles;
create trigger agora_profiles_derivados before insert or update on public.agora_profiles
  for each row execute function public.agora_perfil_derivados();

-- preenche quem já tem card (não muda updated_at)
update public.agora_profiles set user_id = user_id;

/* ---------- 4. Preferências (separadas do card, para "salvar card" nunca zerar) ---------- */
create or replace function public.agora_preferencias(p_encontro boolean default null, p_email boolean default null, p_leitura boolean default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  r public.agora_profiles;
begin
  update public.agora_profiles set
    meetup_opt_in = coalesce(p_encontro, meetup_opt_in),
    email_notifications = coalesce(p_email, email_notifications),
    compartilhar_leitura = coalesce(p_leitura, compartilhar_leitura)
   where user_id = v_eu returning * into r;
  if r.user_id is null then
    raise exception 'sem_card' using errcode = 'P0001';
  end if;
  return jsonb_build_object('meetup_opt_in', r.meetup_opt_in, 'email_notifications', r.email_notifications,
    'compartilhar_leitura', r.compartilhar_leitura, 'profile_tier', public.agora_tier(v_eu));
end;
$$;

/* ---------- 5. Quórum da cidade ---------- */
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
     where p.city_normalized = a.city_normalized and p.meetup_opt_in and not p.oculto_moderacao and public.agora_tem_acesso(p.user_id);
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
     where p.meetup_opt_in and p.city_normalized is not null and not p.oculto_moderacao and public.agora_tem_acesso(p.user_id)
     group by p.city_normalized) x);
end;
$$;

/* ---------- 6. Mesa Aberta ---------- */
create table if not exists public.agora_mesa_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.agora_profiles(user_id) on delete cascade, -- apagar o card leva os avisos
  category text not null check (category in ('troca_profissional', 'debate', 'cafe_encontro', 'indicacao')),
  content text not null check (char_length(btrim(content)) between 1 and 200 and char_length(content) <= 200),
  city_normalized text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  is_closed boolean not null default false
);
create index if not exists agora_mesa_ativos on public.agora_mesa_posts (expires_at desc) where not is_closed;
create index if not exists agora_mesa_autor on public.agora_mesa_posts (user_id);
alter table public.agora_mesa_posts enable row level security;
revoke all on public.agora_mesa_posts from public, anon, authenticated;

-- 1 aviso ativo por pessoa e validade máxima de 7 dias
create or replace function public.agora_mesa_regras()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('agora_mesa:' || new.user_id, 0));
  new.expires_at := least(new.expires_at, new.created_at + interval '7 days');
  if not new.is_closed and new.expires_at > now() and exists (
       select 1 from public.agora_mesa_posts m
        where m.user_id = new.user_id and m.id <> new.id and not m.is_closed and m.expires_at > now()) then
    raise exception 'mesa_ja_tem_aviso' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists agora_mesa_regras on public.agora_mesa_posts;
create trigger agora_mesa_regras before insert or update on public.agora_mesa_posts
  for each row execute function public.agora_mesa_regras();

create or replace function public.agora_mesa_listar(p_categoria text default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select m.id, m.category, m.content, m.city_normalized, m.created_at, m.expires_at,
           c.card_id, c.nome, c.avatar, c.lente, c.cidade, c.uf, m.user_id = v_eu as e_meu
      from public.agora_mesa_posts m join public.agora_cards_visiveis c on c.user_id = m.user_id
     where not m.is_closed and m.expires_at > now() and (p_categoria is null or m.category = p_categoria)
     order by m.created_at desc limit 60) x);
end;
$$;

create or replace function public.agora_mesa_publicar(p_categoria text, p_texto text, p_na_cidade boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_id uuid;
begin
  if not exists (select 1 from public.agora_cards_visiveis where user_id = v_eu) then
    return jsonb_build_object('ok', false, 'motivo', 'card_inativo');
  end if;
  if public.agora_tier(v_eu) <> 2 then
    return jsonb_build_object('ok', false, 'motivo', 'perfil_incompleto');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('agora_mesa:' || v_eu, 0));
  if exists (select 1 from public.agora_mesa_posts where user_id = v_eu and not is_closed and expires_at > now()) then
    return jsonb_build_object('ok', false, 'motivo', 'ja_tem');
  end if;
  insert into public.agora_mesa_posts (user_id, category, content, city_normalized)
  values (v_eu, p_categoria, btrim(p_texto),
          case when p_na_cidade then (select city_normalized from public.agora_profiles where user_id = v_eu) end)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- o autor ou a administração tiram o aviso do ar
create or replace function public.agora_mesa_encerrar(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := auth.uid();
begin
  if v_eu is null then
    raise exception 'Faça login.' using errcode = '42501';
  end if;
  update public.agora_mesa_posts set is_closed = true where id = p_id and (user_id = v_eu or public.cc_eh_admin());
  return jsonb_build_object('ok', found);
end;
$$;

/* ---------- 7. Leitura recente (só leitura; só o título; só se a pessoa ligar) ---------- */
create or replace function public.agora_leitura(p_uid uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('slug', c.slug, 'titulo', c.titulo)
    from (
      select conteudo_slug as slug, updated_at as quando from public.progresso_conteudos where user_id = p_uid
      union all
      select conteudo_slug, updated_at from public.caderno_friccao where user_id = p_uid
      union all
      select alvo, criado_em from public.eventos_jornada where user_id = p_uid and tipo = 'leitura_engajada'
    ) t
    join public.conteudos c on c.slug = t.slug and c.publicado
   where exists (select 1 from public.agora_profiles a where a.user_id = p_uid and a.compartilhar_leitura)
   order by t.quando desc
   limit 1;
$$;

create or replace function public.agora_leitura_do_card(p_card uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return (select public.agora_leitura(c.user_id) from public.agora_cards_visiveis c where c.card_id = p_card);
end;
$$;

/* ---------- 8. Pares da Semana ---------- */
-- guarda a escolha, para ela não mudar quando entra gente nova
create table if not exists public.agora_pares (
  user_id uuid not null references public.agora_profiles(user_id) on delete cascade,
  semana text not null,
  tipo text not null check (tipo in ('espelho', 'ponte_pratica', 'contraste')),
  par_id uuid not null references public.agora_profiles(user_id) on delete cascade,
  primary key (user_id, semana, tipo),
  unique (user_id, semana, par_id),
  check (user_id <> par_id)
);
alter table public.agora_pares enable row level security;
revoke all on public.agora_pares from public, anon, authenticated;

create or replace function public.agora_palavras(p text)
returns text[] language sql immutable set search_path = public, pg_temp as $$
  select coalesce(array_agg(distinct w), '{}') from regexp_split_to_table(
    translate(lower(coalesce(p, '')), 'áàâãéêíóôõúç', 'aaaaeeiooouc'), '[^a-z0-9]+') w
   where char_length(w) >= 5 and w not in ('sobre', 'pessoas', 'alguem', 'gosto', 'quero', 'posso', 'ajudar', 'buscando', 'tambem', 'porque', 'quando', 'muito');
$$;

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
    or public.agora_canal_aberto(p_uid, p.par_id)
    or exists (select 1 from public.agora_fios f where f.status = 'pendente'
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
        end as pontos
        from public.agora_cards_visiveis c join public.agora_profiles a on a.user_id = c.user_id
       where c.user_id <> p_uid
         and not public.agora_canal_aberto(p_uid, c.user_id)
         and not exists (select 1 from public.agora_fios f where f.status = 'pendente'
               and least(f.de_id, f.para_id) = least(p_uid, c.user_id) and greatest(f.de_id, f.para_id) = greatest(p_uid, c.user_id))
         and not exists (select 1 from public.agora_pares p where p.user_id = p_uid and p.semana = v_semana and p.par_id = c.user_id)
    ) x
    where x.pontos > 0
    order by x.pontos desc, md5(p_uid::text || v_semana || x.user_id::text)
    limit 1;
    if v_par is not null then
      insert into public.agora_pares (user_id, semana, tipo, par_id) values (p_uid, v_semana, v_tipo, v_par);
    end if;
  end loop;
end;
$$;

create or replace function public.get_agora_weekly_pairs()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  perform public.agora_montar_pares(v_eu);
  return (select coalesce(jsonb_agg(to_jsonb(x) - 'ordem' order by x.ordem), '[]'::jsonb) from (
    select p.tipo, array_position(array['espelho', 'ponte_pratica', 'contraste'], p.tipo) as ordem,
           c.card_id, c.nome, c.avatar, c.lente, c.area, c.profissao, c.cidade, c.uf, c.frase_tipo, c.frase,
           public.agora_leitura(c.user_id) as leitura
      from public.agora_pares p join public.agora_cards_visiveis c on c.user_id = p.par_id
     where p.user_id = v_eu) x);
end;
$$;

/* ---------- 9. E-mail ---------- */
-- registro para não mandar o mesmo aviso duas vezes (ex.: tirar e marcar de novo a Afinidade)
create table if not exists public.agora_emails_enviados (
  tipo text not null,
  chave text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tipo, chave, user_id)
);
alter table public.agora_emails_enviados enable row level security;
revoke all on public.agora_emails_enviados from public, anon, authenticated;

-- quem deve receber: só a função de e-mail (service_role) chama
create or replace function public.agora_email_destinos(p_tipo text, p_id uuid default null)
returns table (user_id uuid, email text, chave text)
language plpgsql security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
declare r record;
begin
  if p_tipo = 'fio' then
    return query
      select f.para_id, p.email, f.id::text from public.agora_fios f
        join public.agora_profiles a on a.user_id = f.para_id and a.email_notifications
        join public.profiles p on p.id = f.para_id
       where f.id = p_id and f.status = 'pendente' and public.agora_tem_acesso(f.para_id);
  elsif p_tipo = 'afinidade' then
    return query
      select a.user_id, p.email, least(s.de_id, s.para_id)::text || ':' || greatest(s.de_id, s.para_id)::text
        from public.agora_ressonancias s
        join public.agora_profiles a on a.user_id in (s.de_id, s.para_id) and a.email_notifications
        join public.profiles p on p.id = a.user_id
       where s.id = p_id and public.agora_mutuo(s.de_id, s.para_id) and public.agora_tem_acesso(a.user_id);
  elsif p_tipo = 'pares' then
    for r in select a.user_id as uid from public.agora_profiles a where a.email_notifications and a.is_visible loop
      perform public.agora_montar_pares(r.uid);
    end loop;
    return query
      select distinct pa.user_id, p.email, pa.semana from public.agora_pares pa
        join public.agora_profiles a on a.user_id = pa.user_id and a.email_notifications
        join public.profiles p on p.id = pa.user_id
       where pa.semana = to_char((now() at time zone 'America/Sao_Paulo'), 'IYYY-"W"IW')
         and public.agora_tem_acesso(pa.user_id);
  end if;
end;
$$;

-- aviso ao servidor. Nunca trava a ação: sem pg_net ou sem os segredos, não faz nada.
create or replace function public.agora_avisar_email(p_tipo text, p_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_url text; v_segredo text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'agora_email_url';
  select decrypted_secret into v_segredo from vault.decrypted_secrets where name = 'agora_email_secret';
  if v_url is null or v_segredo is null then
    return;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using v_url, jsonb_build_object('tipo', p_tipo, 'id', p_id),
          jsonb_build_object('Content-Type', 'application/json', 'x-agora-secret', v_segredo);
exception when others then
  raise warning 'agora_avisar_email: %', sqlerrm;
end;
$$;

create or replace function public.agora_fio_email()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.agora_avisar_email('fio', new.id);
  return null;
end;
$$;
drop trigger if exists agora_fios_email on public.agora_fios;
create trigger agora_fios_email after insert on public.agora_fios
  for each row execute function public.agora_fio_email();

create or replace function public.agora_afinidade_email()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if public.agora_mutuo(new.de_id, new.para_id) then
    perform public.agora_avisar_email('afinidade', new.id);
  end if;
  return null;
end;
$$;
drop trigger if exists agora_ressonancias_email on public.agora_ressonancias;
create trigger agora_ressonancias_email after insert on public.agora_ressonancias
  for each row execute function public.agora_afinidade_email();

do $$ begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net indisponível: e-mails ficam desligados (%).', sqlerrm;
end $$;

/* ---------- 10. Permissões ---------- */
revoke all on function
  public.agora_norm_cidade(text, text), public.agora_calcula_tier(public.agora_profiles), public.agora_tier(uuid),
  public.agora_perfil_derivados(), public.agora_mesa_regras(), public.agora_leitura(uuid), public.agora_palavras(text),
  public.agora_montar_pares(uuid), public.agora_email_destinos(text, uuid), public.agora_avisar_email(text, uuid),
  public.agora_fio_email(), public.agora_afinidade_email()
  from public, anon, authenticated;

revoke all on function
  public.agora_preferencias(boolean, boolean, boolean), public.get_agora_city_quorum(), public.admin_get_city_quorums(),
  public.agora_mesa_listar(text), public.agora_mesa_publicar(text, text, boolean), public.agora_mesa_encerrar(uuid),
  public.agora_leitura_do_card(uuid), public.get_agora_weekly_pairs()
  from public, anon;
grant execute on function
  public.agora_preferencias(boolean, boolean, boolean), public.get_agora_city_quorum(), public.admin_get_city_quorums(),
  public.agora_mesa_listar(text), public.agora_mesa_publicar(text, text, boolean), public.agora_mesa_encerrar(uuid),
  public.agora_leitura_do_card(uuid), public.get_agora_weekly_pairs()
  to authenticated;

grant execute on function public.agora_email_destinos(text, uuid) to service_role;
grant select, insert, delete on public.agora_emails_enviados to service_role;

commit;
