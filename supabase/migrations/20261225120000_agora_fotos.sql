-- =============================================================================
-- Ágora · Foto de perfil e galeria "Recortes do meu mundo"
-- Projeto Supabase: paerpofwmlgeiqjwltmf · idempotente (pode rodar mais de uma vez)
-- Depende de 20261224120000_agora.sql. Se um dia aquele arquivo rodar de novo, rode este logo em seguida.
--
-- Só acrescenta. Contatos, sinais e as regras de RLS que já existiam ficam como estão.
--
-- Quem vê uma foto: a própria pessoa; membros aprovados, enquanto o card dela estiver ligado; e a administração,
-- em cards ligados ou ocultos pela moderação. Visitante deslogado nunca vê. O bucket é privado e o banco guarda
-- só o caminho do arquivo, nunca um link pronto que pudesse circular fora do app.
-- =============================================================================
begin;

/* ---------- 1. Colunas ---------- */
alter table public.agora_profiles add column if not exists avatar_path text;
alter table public.agora_profiles add column if not exists avatar_oculto boolean not null default false; -- a pessoa removeu: mostra só a inicial
alter table public.agora_profiles add column if not exists gallery_photos jsonb not null default '[]'::jsonb; -- [{id, path, caption, order}]

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'agora_profiles_galeria_check' and conrelid = 'public.agora_profiles'::regclass) then
    alter table public.agora_profiles add constraint agora_profiles_galeria_check
      check (case when jsonb_typeof(gallery_photos) = 'array' then jsonb_array_length(gallery_photos) <= 6 else false end);
  end if;
end $$;

-- "Sobre suas fotos" vira um motivo para puxar um fio.
alter table public.agora_fios drop constraint if exists agora_fios_ancora_check;
alter table public.agora_fios add constraint agora_fios_ancora_check check (ancora in ('trabalho', 'busca', 'referencia', 'momento', 'fotos'));

/* ---------- 2. Cards visíveis: a foto da Ágora no lugar da foto da conta, e a galeria no fim ---------- */
create or replace view public.agora_cards_visiveis with (security_invoker = true) as
  select a.user_id, a.card_id, coalesce(nullif(btrim(pm.nome), ''), 'Membro') as nome,
         case when a.avatar_path is not null then a.avatar_path when a.avatar_oculto then null else pm.avatar_url end as avatar,
         pm.lente_atual as lente, pm.estagio, a.area, a.profissao, a.cidade, a.uf, a.frase_tipo, a.frase, a.aberturas,
         a.formacao, a.posso_ajudar, a.buscando, a.referencia_tipo, a.referencia, a.created_at, a.gallery_photos as fotos
    from public.agora_profiles a
    join public.perfis_membros pm on pm.user_id = a.user_id
    join public.agora_lens_prompts lp on lp.lente_slug = pm.lente_atual
   where a.is_visible and not a.oculto_moderacao and public.agora_tem_acesso(a.user_id);
revoke all on public.agora_cards_visiveis from public, anon, authenticated;

/* ---------- 3. Bucket privado ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('agora-media', 'agora-media', false, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

/* ---------- 4. Regras do Storage ----------
   Arquivos: {id da conta}/a-{uuid}.webp (perfil) e {id da conta}/g-{uuid}.webp (galeria). */
create or replace function public.cc_agora_pode_enviar(p_nome text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null
     and p_nome ~ ('^' || auth.uid()::text || '/[ag]-[0-9a-f-]{36}\.(webp|jpg|png)$')
     and public.agora_tem_acesso(auth.uid())
     and (select count(*) from storage.objects o where o.bucket_id = 'agora-media' and o.name like auth.uid()::text || '/%') < 20; -- ninguém enche o Storage
$$;

create or replace function public.cc_agora_pode_ver(p_nome text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select case when auth.uid() is null or p_nome !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/' then false else
    (public.agora_tem_acesso(auth.uid()) and exists (
       select 1 from public.agora_cards_visiveis c join public.agora_profiles a on a.user_id = c.user_id
        where c.user_id = left(p_nome, 36)::uuid
          and (a.avatar_path = p_nome or a.gallery_photos @> jsonb_build_array(jsonb_build_object('path', p_nome)))))
    or (public.cc_eh_admin() and exists (
       select 1 from public.agora_profiles a where a.user_id = left(p_nome, 36)::uuid and (a.is_visible or a.oculto_moderacao)))
  end;
$$;
revoke all on function public.cc_agora_pode_enviar(text), public.cc_agora_pode_ver(text) from public, anon, authenticated;
grant execute on function public.cc_agora_pode_enviar(text), public.cc_agora_pode_ver(text) to authenticated;

drop policy if exists cc_agora_media_ler on storage.objects;
create policy cc_agora_media_ler on storage.objects for select to authenticated
  using (bucket_id = 'agora-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.cc_agora_pode_ver(name)));

drop policy if exists cc_agora_media_enviar on storage.objects;
create policy cc_agora_media_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'agora-media' and (storage.foldername(name))[1] = (select auth.uid())::text and public.cc_agora_pode_enviar(name));

drop policy if exists cc_agora_media_trocar on storage.objects;
create policy cc_agora_media_trocar on storage.objects for update to authenticated
  using (bucket_id = 'agora-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'agora-media' and (storage.foldername(name))[1] = (select auth.uid())::text and public.cc_agora_pode_enviar(name));

-- A administração só alcança para apagar o que também pode ver (regra de leitura acima).
drop policy if exists cc_agora_media_apagar on storage.objects;
create policy cc_agora_media_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'agora-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.cc_eh_admin()));

/* ---------- 5. O próprio card ---------- */
-- Igual à anterior, mais "midia": os arquivos da pessoa que nenhum card usa há mais de 10 minutos. O app apaga ao abrir o Meu Card.
create or replace function public.agora_meu_card()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return jsonb_build_object(
    'perfil', (select jsonb_build_object('nome', nome, 'avatar', avatar_url, 'lente', lente_atual, 'estagio', estagio,
      'anamnese', anamnese_ciclo_atual >= 1 and lente_atual is not null) from public.perfis_membros where user_id = v_eu),
    'card', (select to_jsonb(a) - 'user_id' - 'created_at' - 'updated_at' - 'ativado_em' from public.agora_profiles a where a.user_id = v_eu),
    'midia', jsonb_build_object('orfaos', (select coalesce(jsonb_agg(o.name), '[]'::jsonb) from storage.objects o
      where o.bucket_id = 'agora-media' and o.name like v_eu::text || '/%' and o.created_at < now() - interval '10 minutes'
        and not exists (select 1 from public.agora_profiles a where a.user_id = v_eu
          and (a.avatar_path = o.name or a.gallery_photos @> jsonb_build_array(jsonb_build_object('path', o.name)))))));
end;
$$;

-- Peça interna: confere se o arquivo é da pessoa e já chegou ao Storage, e garante a linha do card (que nasce desligado).
create or replace function public.agora_conferir_foto(p_eu uuid, p_path text, p_tipo text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.perfis_membros where user_id = p_eu and anamnese_ciclo_atual >= 1 and lente_atual is not null) then
    raise exception 'sem_anamnese' using errcode = 'P0001';
  end if;
  if p_path is not null and (p_path !~ ('^' || p_eu::text || '/' || p_tipo || '-[0-9a-f-]{36}\.(webp|jpg|png)$')
     or not exists (select 1 from storage.objects where bucket_id = 'agora-media' and name = p_path)) then
    raise exception 'foto_invalida' using errcode = 'P0001';
  end if;
  insert into public.agora_profiles (user_id) values (p_eu) on conflict (user_id) do nothing;
end;
$$;

-- p_path vazio tira a foto própria. p_oculto decide o que fica: a inicial (true) ou a foto da conta (false).
-- Devolve o arquivo antigo, para o app apagar.
create or replace function public.agora_salvar_avatar(p_path text default null, p_oculto boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_antigo text;
begin
  perform public.agora_conferir_foto(v_eu, p_path, 'a');
  select avatar_path into v_antigo from public.agora_profiles where user_id = v_eu for update;
  update public.agora_profiles set avatar_path = p_path, avatar_oculto = p_path is null and coalesce(p_oculto, false), updated_at = now() where user_id = v_eu;
  return jsonb_build_object('antigo', case when v_antigo is distinct from p_path then v_antigo end);
end;
$$;

-- Uma mudança por vez na galeria: 'adicionar', 'remover', 'legenda' ou 'mover' (p_posicao começa em 0).
-- Assim dois aparelhos abertos ao mesmo tempo não apagam as fotos um do outro. Devolve a galeria em ordem.
create or replace function public.agora_galeria(p_acao text, p_path text, p_legenda text default null, p_posicao int default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_fotos jsonb;
  v_foto jsonb;
begin
  perform public.agora_conferir_foto(v_eu, case when p_acao = 'adicionar' then p_path end, 'g');
  select gallery_photos into v_fotos from public.agora_profiles where user_id = v_eu for update;
  select f into v_foto from jsonb_array_elements(v_fotos) f where f->>'path' = p_path;

  if p_acao = 'adicionar' then
    if v_foto is null then
      if jsonb_array_length(v_fotos) >= 6 then
        raise exception 'galeria_cheia' using errcode = 'P0001';
      end if;
      v_fotos := v_fotos || jsonb_build_object('id', gen_random_uuid(), 'path', p_path, 'caption', null);
    end if;
  elsif p_acao = 'remover' then
    select coalesce(jsonb_agg(f order by n), '[]'::jsonb) into v_fotos from jsonb_array_elements(v_fotos) with ordinality x(f, n) where f->>'path' is distinct from p_path;
  elsif v_foto is null then
    raise exception 'foto_invalida' using errcode = 'P0001';
  elsif p_acao = 'legenda' then
    if char_length(btrim(p_legenda)) > 40 then
      raise exception 'A legenda vai até 40 caracteres.' using errcode = '23514';
    end if;
    select jsonb_agg(case when f->>'path' = p_path then f || jsonb_build_object('caption', nullif(btrim(p_legenda), '')) else f end order by n)
      into v_fotos from jsonb_array_elements(v_fotos) with ordinality x(f, n);
  elsif p_acao = 'mover' then
    select jsonb_agg(f order by pos, meia) into v_fotos from (
      select f, row_number() over (order by n) - 1 as pos, 0 as meia from jsonb_array_elements(v_fotos) with ordinality x(f, n) where f->>'path' <> p_path
      union all select v_foto, greatest(0, coalesce(p_posicao, 0)), -1) t;
  else
    raise exception 'Ação inválida.' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(f || jsonb_build_object('order', n) order by n), '[]'::jsonb) into v_fotos from jsonb_array_elements(v_fotos) with ordinality x(f, n);
  update public.agora_profiles set gallery_photos = v_fotos, updated_at = now() where user_id = v_eu;
  return v_fotos;
end;
$$;

/* ---------- 6. Moderação ---------- */
-- Fotos dos cards ligados e dos ocultos pela moderação. Card desligado pela própria pessoa não entra.
create or replace function public.agora_fotos_admin()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.agora_exigir_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('card_id', a.card_id, 'nome', coalesce(nullif(btrim(pm.nome), ''), 'Membro'), 'oculto', a.oculto_moderacao,
      'avatar', a.avatar_path, 'fotos', a.gallery_photos) order by a.updated_at desc), '[]'::jsonb)
    from public.agora_profiles a left join public.perfis_membros pm on pm.user_id = a.user_id
   where (a.is_visible or a.oculto_moderacao) and (a.avatar_path is not null or a.gallery_photos <> '[]'::jsonb));
end;
$$;

-- Tira a foto do card. O app apaga o arquivo em seguida, pela regra de Storage da administração.
create or replace function public.agora_remover_foto(p_card uuid, p_path text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.agora_exigir_admin();
  update public.agora_profiles a set
    avatar_oculto = a.avatar_oculto or a.avatar_path is not distinct from p_path, -- sobra a inicial
    avatar_path = nullif(a.avatar_path, p_path),
    gallery_photos = (select coalesce(jsonb_agg(f || jsonb_build_object('order', r) order by r), '[]'::jsonb)
      from (select f, row_number() over (order by n) as r from jsonb_array_elements(a.gallery_photos) with ordinality x(f, n) where f->>'path' is distinct from p_path) y),
    updated_at = now()
   where a.card_id = p_card and (a.is_visible or a.oculto_moderacao) and p_path is not null;
end;
$$;

/* ---------- 7. Permissões das funções novas ---------- */
revoke all on function public.agora_conferir_foto(uuid, text, text), public.agora_salvar_avatar(text, boolean), public.agora_galeria(text, text, text, int),
  public.agora_fotos_admin(), public.agora_remover_foto(uuid, text) from public, anon, authenticated;
grant execute on function public.agora_salvar_avatar(text, boolean), public.agora_galeria(text, text, text, int),
  public.agora_fotos_admin(), public.agora_remover_foto(uuid, text) to authenticated;

commit;

-- Conferência (só leitura): bucket privado, 4 regras no Storage e 3 colunas novas.
select (select not public from storage.buckets where id = 'agora-media') as bucket_privado,
       (select count(*) from pg_policies where schemaname = 'storage' and policyname like 'cc\_agora\_media\_%') as regras_do_storage,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'agora_profiles'
          and column_name in ('avatar_path', 'avatar_oculto', 'gallery_photos')) as colunas_novas;
