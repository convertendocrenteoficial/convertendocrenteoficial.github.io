-- Ágora, mídias: 6 formatos de indicação (+ os antigos), dados da mídia e música-tema. Só acrescenta. Idempotente.
begin;

alter table public.agora_indicacoes drop constraint if exists agora_indicacoes_tipo_check;
alter table public.agora_indicacoes add constraint agora_indicacoes_tipo_check
  check (tipo in ('livro', 'musica', 'filme', 'documentario', 'podcast', 'artigo_video', 'texto', 'video'));
alter table public.agora_indicacoes add column if not exists media_meta jsonb default null;
alter table public.agora_profiles add column if not exists featured_track jsonb default null;

-- Nada que vem do navegador é guardado como chegou: só chaves conhecidas, textos curtos e endereços https.
-- O que carrega dentro do app (capa, áudio, player) vem de lista conhecida; o link que abre em nova aba é livre.
create or replace function public.agora_limpar_midia(p jsonb)
returns jsonb language plpgsql immutable set search_path = public, pg_temp as $$
declare
  r jsonb := '{}'::jsonb;
  k text;
  v text;
  host text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return null;
  end if;
  foreach k in array array['provider', 'kind', 'title', 'subtitle', 'description_snippet', 'slug', 'artwork_url', 'preview_url', 'external_url', 'embed_url'] loop
    v := case when jsonb_typeof(p -> k) = 'string' then btrim(p ->> k) end;
    continue when v is null or v = '';
    if k = 'provider' then
      continue when v not in ('itunes', 'spotify', 'youtube', 'apple', 'link', 'google_books', 'open_library', 'biblioteca');
    elsif k = 'kind' then
      continue when v not in ('music', 'podcast', 'book', 'video', 'link');
    elsif k = 'slug' then
      continue when v !~ '^[a-z0-9][a-z0-9_-]{0,119}$';
    elsif k in ('title', 'subtitle', 'description_snippet') then
      v := left(v, 200);
    elsif k = 'external_url' then
      continue when length(v) > 2000 or v !~ '^https://[^/?#@[:space:]]+([/?#][^[:space:]]*)?$';
    else
      continue when length(v) > 600 or v !~ '^https://[A-Za-z0-9.-]+(:443)?([/?#][^[:space:]"''<>\\]*)?$';
      host := lower(substring(v from '^https://([A-Za-z0-9.-]+)'));
      if k = 'embed_url' then
        continue when v !~ '^https://open\.spotify\.com/embed/(track|episode|album|show)/[A-Za-z0-9]{10,40}\?theme=0$'
                  and v !~ '^https://www\.youtube-nocookie\.com/embed/[A-Za-z0-9_-]{11}$';
      elsif k = 'artwork_url' then
        continue when host !~ '(^|\.)mzstatic\.com$' and host not in ('i.ytimg.com', 'books.google.com', 'books.googleusercontent.com', 'covers.openlibrary.org');
      elsif k = 'preview_url' then
        -- o áudio de podcast mora no servidor de quem publica, por isso só ele aceita qualquer endereço https
        continue when host !~ '(^|\.)(apple\.com|mzstatic\.com)$' and not coalesce(p ->> 'provider' = 'itunes' and p ->> 'kind' = 'podcast', false);
      end if;
    end if;
    r := r || jsonb_build_object(k, v);
  end loop;
  foreach k in array array['duration_ms', 'year', 'page_count'] loop
    if jsonb_typeof(p -> k) = 'number' and (p ->> k)::numeric between 1 and 100000000 then
      r := r || jsonb_build_object(k, floor((p ->> k)::numeric));
    end if;
  end loop;
  return nullif(r, '{}'::jsonb);
end;
$$;

drop function if exists public.agora_indicar(uuid, text, text, text);
create or replace function public.agora_indicar(p_card uuid, p_tipo text, p_titulo text, p_nota text default null, p_meta jsonb default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_para uuid := public.agora_destino(v_eu, p_card);
begin
  if (select count(*) from public.agora_indicacoes where de_id = v_eu and created_at > now() - interval '1 day') >= 10
     or (select count(*) from public.agora_indicacoes where de_id = v_eu and para_id = v_para and created_at > now() - interval '7 days') >= 3 then
    return jsonb_build_object('ok', false, 'motivo', 'limite');
  end if;
  insert into public.agora_indicacoes (de_id, para_id, tipo, titulo, nota, media_meta)
  values (v_eu, v_para, p_tipo, btrim(p_titulo), nullif(btrim(p_nota), ''), public.agora_limpar_midia(p_meta));
  return jsonb_build_object('ok', true);
end;
$$;

-- Música-tema: separada do "salvar card" para nunca ser zerada por ele. null remove.
create or replace function public.agora_musica_tema(p_faixa jsonb default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v jsonb := public.agora_limpar_midia(p_faixa);
begin
  if p_faixa is not null and (v is null or not coalesce(v ->> 'kind' in ('music', 'video'), false)) then
    raise exception 'musica_invalida' using errcode = 'P0001';
  end if;
  update public.agora_profiles set featured_track = v, updated_at = now() where user_id = v_eu;
  if not found then
    raise exception 'card_inativo' using errcode = 'P0001';
  end if;
  return v;
end;
$$;

create or replace function public.agora_calcula_tier(a public.agora_profiles)
returns smallint language sql stable security definer set search_path = public, pg_temp as $$
  select case when
        (a.area is not null or nullif(btrim(a.profissao), '') is not null)
    and nullif(btrim(a.cidade), '') is not null
    and nullif(btrim(a.frase), '') is not null
    and (nullif(btrim(a.posso_ajudar), '') is not null or nullif(btrim(a.buscando), '') is not null)
    and (nullif(btrim(a.referencia), '') is not null
         or a.featured_track is not null
         or a.avatar_path is not null
         or jsonb_array_length(a.gallery_photos) > 0
         or (not a.avatar_oculto and exists (select 1 from public.perfis_membros pm
              where pm.user_id = a.user_id and pm.avatar_url is not null)))
    and ((a.whatsapp is not null and a.whatsapp_nivel <> 'hidden')
         or (a.instagram is not null and a.instagram_nivel <> 'hidden')
         or (a.linkedin is not null and a.linkedin_nivel <> 'hidden'))
  then 2 else 1 end::smallint;
$$;

create or replace view public.agora_cards_visiveis with (security_invoker = true) as
  select a.user_id, a.card_id, coalesce(nullif(btrim(pm.nome), ''), 'Membro') as nome,
         case when a.avatar_path is not null then a.avatar_path when a.avatar_oculto then null else pm.avatar_url end as avatar,
         pm.lente_atual as lente, pm.estagio, a.area, a.profissao, a.cidade, a.uf, a.frase_tipo, a.frase, a.aberturas,
         a.formacao, a.posso_ajudar, a.buscando, a.referencia_tipo, a.referencia, a.created_at, a.gallery_photos as fotos,
         a.featured_track
    from public.agora_profiles a
    join public.perfis_membros pm on pm.user_id = a.user_id
    join public.agora_lens_prompts lp on lp.lente_slug = pm.lente_atual
   where a.is_visible and not a.oculto_moderacao and public.agora_tem_acesso(a.user_id);

-- na vitrine, só o sinal de que existe música
create or replace function public.agora_listar_cards(p_lente text default null, p_area text default null, p_uf text default null,
  p_cidade text default null, p_abertura text default null, p_pular int default 0)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  -- 24 por página + 1 para a tela saber se há mais. Ordem de chegada, nunca popularidade.
  return (select coalesce(jsonb_agg(to_jsonb(x) - 'ordem' order by x.ordem), '[]'::jsonb) from (
    select row_number() over (order by c.created_at desc, c.card_id) as ordem, c.card_id, c.nome, c.avatar, c.lente, c.estagio, c.area, c.profissao, c.cidade, c.uf,
           c.frase_tipo, c.frase, c.aberturas, c.user_id = v_eu as e_meu, public.agora_mutuo(v_eu, c.user_id) as mutuo,
           c.featured_track is not null as tem_musica
      from public.agora_cards_visiveis c
     where (p_lente is null or c.lente = p_lente) and public.agora_passa_filtro(c, p_area, p_uf, p_cidade, p_abertura)
     order by c.created_at desc, c.card_id
     limit 25 offset greatest(0, coalesce(p_pular, 0))) x);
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
      select s.id, c.card_id, c.nome, c.avatar, c.lente, s.ancora, s.texto, s.status, s.visto_em is null and s.status = 'pendente' as novo, s.created_at as criado_em
        from public.agora_fios s join public.agora_cards_visiveis c on c.user_id = s.de_id
       where s.para_id = v_eu and s.status <> 'ignorado' order by s.created_at desc limit 50) x),
    'enviados', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select c.card_id, c.nome, c.avatar, c.lente, s.ancora, s.texto, case when s.status = 'aceito' then 'aceito' else 'enviado' end as status,
             s.status = 'aceito' and s.aceite_visto_em is null as novo, s.created_at as criado_em
        from public.agora_fios s join public.agora_cards_visiveis c on c.user_id = s.para_id where s.de_id = v_eu order by s.created_at desc limit 50) x),
    'indicacoes', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select c.card_id, c.nome, c.avatar, c.lente, s.tipo, s.titulo, s.nota, s.media_meta, s.visto_em is null as novo, s.created_at as criado_em
        from public.agora_indicacoes s join public.agora_cards_visiveis c on c.user_id = s.de_id where s.para_id = v_eu order by s.created_at desc limit 50) x));
end;
$$;

-- Radar: formatos mais indicados (os antigos "texto" e "video" contam como Artigo / Vídeo)
create or replace function public.admin_agora_formatos()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.agora_exigir_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('tipo', x.tipo, 'n', x.n) order by x.n desc, x.tipo), '[]'::jsonb) from (
    select case when tipo in ('texto', 'video') then 'artigo_video' else tipo end as tipo, count(*) as n
      from public.agora_indicacoes group by 1) x);
end;
$$;

revoke all on function public.agora_limpar_midia(jsonb) from public, anon, authenticated;
revoke all on function public.agora_indicar(uuid, text, text, text, jsonb), public.agora_musica_tema(jsonb), public.admin_agora_formatos() from public, anon;
grant execute on function public.agora_indicar(uuid, text, text, text, jsonb), public.agora_musica_tema(jsonb), public.admin_agora_formatos() to authenticated;

commit;
