-- Momentos do Filósofo: cache, cota mensal e áudio privado. Idempotente.
-- RODAR NO SUPABASE ANTES de publicar a Edge Function gerar-momento-filosofo e o site.
begin;

/* ---------- 1. Tabela ---------- */
create table if not exists public.momentos_filosofo (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  ciclo_num      integer not null default 1 check (ciclo_num between 1 and 999),
  mes_ref        text not null check (mes_ref ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  gatilho        text not null check (gatilho in ('anamnese', 'contraponto', 'debate', 'expedicao')),
  chave_evento   text not null check (char_length(chave_evento) between 3 and 200),
  filosofo_slug  text not null check (filosofo_slug in ('socrates', 'popper', 'tomas-de-aquino', 'aristoteles', 'hume', 'arendt',
                                                        'montaigne', 'nietzsche', 'spinoza', 'beauvoir', 'hipatia', 'peirce')),
  status         text not null default 'gerando' check (status in ('gerando', 'pronto', 'apagado')),
  teste          boolean not null default false,
  fala_audio     text check (char_length(fala_audio) <= 200),
  meme_setup     text check (char_length(meme_setup) <= 80),
  meme_punchline text check (char_length(meme_punchline) <= 160),
  audio_path     text,
  duracao_seg    numeric(5, 2) check (duracao_seg > 0 and duracao_seg < 60),
  created_at     timestamptz not null default now(),
  constraint momentos_filosofo_evento_unico unique (user_id, chave_evento),
  constraint momentos_filosofo_pasta check (audio_path is null or split_part(audio_path, '/', 1) = user_id::text),
  constraint momentos_filosofo_completo check (status <> 'pronto' or (fala_audio is not null and meme_setup is not null and meme_punchline is not null))
);
create index if not exists momentos_filosofo_mes_idx on public.momentos_filosofo (user_id, mes_ref) where not teste;

/* ---------- 2. RLS: o membro só LÊ os próprios. Quem grava é a Edge Function (service_role). ----------
   Se o membro pudesse inserir ou apagar linhas, poderia forjar momentos ou zerar a própria cota. */
alter table public.momentos_filosofo enable row level security;
revoke all on public.momentos_filosofo from public, anon, authenticated;
grant select on public.momentos_filosofo to authenticated;
grant all on public.momentos_filosofo to service_role;
drop policy if exists cc_momentos_select on public.momentos_filosofo;
create policy cc_momentos_select on public.momentos_filosofo
  for select to authenticated using ((select auth.uid()) = user_id);

/* ---------- 3. Reserva atômica: cache, cota e corrida entre dois toques ---------- */
create or replace function public.momento_reservar(
  p_user uuid, p_ciclo integer, p_gatilho text, p_chave text, p_filosofo text, p_teste boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_mes   text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM');
  v_linha public.momentos_filosofo;
  v_usos  integer;
  v_teto  constant integer := 6;
begin
  perform pg_advisory_xact_lock(hashtextextended('momento:' || p_user::text, 0));

  -- Geração que caiu no meio não prende a cota.
  delete from public.momentos_filosofo
   where user_id = p_user and status = 'gerando' and created_at < now() - interval '3 minutes';

  select count(*) into v_usos from public.momentos_filosofo
   where user_id = p_user and mes_ref = v_mes and not teste;

  if not p_teste then
    select * into v_linha from public.momentos_filosofo where user_id = p_user and chave_evento = p_chave;
    if found then
      return jsonb_build_object('situacao', case when v_linha.status = 'pronto' then 'cache' else 'gerando' end,
                                'momento', to_jsonb(v_linha), 'restantes_mes', greatest(v_teto - v_usos, 0));
    end if;
    if v_usos >= v_teto then
      return jsonb_build_object('situacao', 'cota', 'restantes_mes', 0);
    end if;
  end if;

  insert into public.momentos_filosofo (user_id, ciclo_num, mes_ref, gatilho, chave_evento, filosofo_slug, teste)
  values (p_user, p_ciclo, v_mes, p_gatilho,
          case when p_teste then 'teste:' || gen_random_uuid()::text else p_chave end, p_filosofo, p_teste)
  returning * into v_linha;

  return jsonb_build_object('situacao', 'nova', 'momento', to_jsonb(v_linha),
                            'restantes_mes', greatest(v_teto - v_usos - case when p_teste then 0 else 1 end, 0));
end;
$$;
revoke all on function public.momento_reservar(uuid, integer, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.momento_reservar(uuid, integer, text, text, text, boolean) to service_role;

/* ---------- 4. "Apagar tudo": some o conteúdo, fica só a contagem do mês ---------- */
create or replace function public.momentos_apagar()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_eu uuid := auth.uid();
  v_n  integer;
begin
  if v_eu is null then raise exception 'login'; end if;
  update public.momentos_filosofo
     set status = 'apagado', chave_evento = 'apagado:' || id::text,
         fala_audio = null, meme_setup = null, meme_punchline = null, audio_path = null, duracao_seg = null
   where user_id = v_eu and status <> 'apagado';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.momentos_apagar() from public, anon;
grant execute on function public.momentos_apagar() to authenticated;

/* ---------- 5. Bucket privado e pasta por membro ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('momentos-audio', 'momentos-audio', false, 2097152, array['audio/wav'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists cc_momentos_audio_ler on storage.objects;
create policy cc_momentos_audio_ler on storage.objects for select to authenticated
  using (bucket_id = 'momentos-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists cc_momentos_audio_apagar on storage.objects;
create policy cc_momentos_audio_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'momentos-audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;

-- Conferência: RLS ligado, 1 política na tabela, 2 no Storage e bucket privado.
select (select relrowsecurity from pg_class where oid = 'public.momentos_filosofo'::regclass) as rls,
       (select count(*) from pg_policies where tablename = 'momentos_filosofo') as politicas_tabela,
       (select count(*) from pg_policies where schemaname = 'storage' and policyname like 'cc_momentos_audio%') as politicas_audio,
       (select not public from storage.buckets where id = 'momentos-audio') as bucket_privado;
