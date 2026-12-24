-- Ágora: além da Biblioteca, a pessoa pode escrever o livro que está lendo. Só acrescenta. Idempotente.
begin;

alter table public.agora_profiles add column if not exists lendo_livro text check (char_length(lendo_livro) <= 120);

-- "livro:..." permite juntar quem escreveu o mesmo título, sem ligar para maiúscula e acento
create or replace function public.agora_chave_livro(p text)
returns text language sql immutable set search_path = public, pg_temp as $$
  select 'livro:' || nullif(btrim(regexp_replace(translate(lower(p), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), '[^a-z0-9]+', ' ', 'g')), '');
$$;

create or replace function public.agora_lendo(p_titulo text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  update public.agora_profiles set lendo_livro = nullif(btrim(p_titulo), ''), updated_at = now() where user_id = v_eu;
  if not found then
    raise exception 'card_inativo' using errcode = 'P0001';
  end if;
end;
$$;

-- o título escrito vale mais que o da Biblioteca; nada aparece com a chave desligada
create or replace function public.agora_leitura(p_uid uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    (select jsonb_build_object('slug', public.agora_chave_livro(a.lendo_livro), 'titulo', a.lendo_livro)
       from public.agora_profiles a where a.user_id = p_uid and a.compartilhar_leitura and a.lendo_livro is not null),
    (select jsonb_build_object('slug', c.slug, 'titulo', c.titulo)
       from (
         select conteudo_slug as slug, updated_at as quando from public.progresso_conteudos where user_id = p_uid
         union all select conteudo_slug, updated_at from public.caderno_friccao where user_id = p_uid
         union all select alvo, criado_em from public.eventos_jornada where user_id = p_uid and tipo = 'leitura_engajada'
       ) t
       join public.conteudos c on c.slug = t.slug and c.publicado
      where exists (select 1 from public.agora_profiles a where a.user_id = p_uid and a.compartilhar_leitura)
      order by t.quando desc
      limit 1));
$$;

create or replace function public.agora_leituras()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_minha text;
begin
  -- a minha leitura serve só para comparar, mesmo que eu não a mostre aos outros
  select coalesce(
    (select public.agora_chave_livro(lendo_livro) from public.agora_profiles where user_id = v_eu),
    (select t.slug from (
        select conteudo_slug as slug, updated_at as quando from public.progresso_conteudos where user_id = v_eu
        union all select conteudo_slug, updated_at from public.caderno_friccao where user_id = v_eu
        union all select alvo, criado_em from public.eventos_jornada where user_id = v_eu and tipo = 'leitura_engajada'
      ) t join public.conteudos c on c.slug = t.slug and c.publicado
      order by t.quando desc limit 1)) into v_minha;
  return (select coalesce(jsonb_agg(jsonb_build_object('card_id', c.card_id, 'nome', c.nome, 'avatar', c.avatar, 'lente', c.lente,
            'titulo', l.v->>'titulo', 'mesmo', l.v->>'slug' = v_minha)), '[]'::jsonb)
    from public.agora_cards_visiveis c cross join lateral (select public.agora_leitura(c.user_id) as v) l
   where c.user_id <> v_eu and l.v is not null);
end;
$$;

revoke all on function public.agora_chave_livro(text) from public, anon, authenticated;
revoke all on function public.agora_lendo(text) from public, anon;
grant execute on function public.agora_lendo(text) to authenticated;

commit;
