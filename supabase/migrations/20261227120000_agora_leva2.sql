-- Ágora, Leva 2: o que a tela nova precisa do banco. Só acrescenta. Idempotente.
begin;

-- fio puxado a partir de um aviso da Mesa Aberta
alter table public.agora_fios drop constraint if exists agora_fios_ancora_check;
alter table public.agora_fios add constraint agora_fios_ancora_check check (ancora in ('trabalho', 'busca', 'referencia', 'momento', 'fotos', 'mesa'));

-- quem, entre os cards visíveis, escolheu mostrar a leitura (e se é a mesma de quem pergunta)
create or replace function public.agora_leituras()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_minha text;
begin
  -- a minha leitura serve só para comparar, mesmo que eu não a mostre aos outros
  select t.slug into v_minha from (
      select conteudo_slug as slug, updated_at as quando from public.progresso_conteudos where user_id = v_eu
      union all select conteudo_slug, updated_at from public.caderno_friccao where user_id = v_eu
      union all select alvo, criado_em from public.eventos_jornada where user_id = v_eu and tipo = 'leitura_engajada'
    ) t join public.conteudos c on c.slug = t.slug and c.publicado
   order by t.quando desc limit 1;
  return (select coalesce(jsonb_agg(jsonb_build_object('card_id', c.card_id, 'nome', c.nome, 'avatar', c.avatar, 'lente', c.lente,
            'titulo', l.v->>'titulo', 'mesmo', l.v->>'slug' = v_minha)), '[]'::jsonb)
    from public.agora_cards_visiveis c cross join lateral (select public.agora_leitura(c.user_id) as v) l
   where c.user_id <> v_eu and l.v is not null);
end;
$$;

-- Radar: quantos cards ligados estão no nível 1 e no 2
create or replace function public.admin_agora_niveis()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.cc_eh_admin() then
    raise exception 'Só a administração.' using errcode = '42501';
  end if;
  return (select jsonb_build_object(
      'nivel1', count(*) filter (where public.agora_tier(user_id) = 1),
      'nivel2', count(*) filter (where public.agora_tier(user_id) = 2))
    from public.agora_cards_visiveis);
end;
$$;

revoke all on function public.agora_leituras(), public.admin_agora_niveis() from public, anon;
grant execute on function public.agora_leituras(), public.admin_agora_niveis() to authenticated;

commit;
