-- Guias de Leitura e Fricção: conexões com a jornada.
-- Pode rodar mais de uma vez. Não apaga nem altera nenhum dado de membro.
-- Rode ANTES de publicar a versão do site que usa estas regras.

begin;

-- 0) Já aplicado em 27/12/2026; fica aqui só para o repositório registrar o que existe no banco.
grant insert, update on public.conteudos to authenticated;

-- 1) Dois eventos novos na telemetria: guia concluído e desafio respondido a partir de um guia.
alter table public.eventos_jornada drop constraint if exists eventos_jornada_tipo_check;
alter table public.eventos_jornada add constraint eventos_jornada_tipo_check check (tipo in (
  'video_parte_concluida', 'leitura_engajada', 'bloco_1_concluido', 'bloco_2_concluido', 'espelho_protocolo_ok',
  'exercicio_transferencia_ok', 'micro_concluida', 'caderno_salvo', 'cofre_revisitado', 'lente_audio_ouvido',
  'stories_gerado', 'contraponto_respondido', 'mural_postado', 'mural_reacao_recebida', 'expedicao_concluida',
  'ciclo_reavaliado', 'guia_concluido', 'desafio_respondido'));
create unique index if not exists eventos_jornada_guia_unico on public.eventos_jornada (user_id, alvo) where tipo = 'guia_concluido';

-- 2) Conclusão honesta: Microcalibração final do guia + pelo menos 1 registro de 40 letras no Caderno daquele guia.
create or replace function public.cc_guia_concluido(p_slug text)
returns boolean language sql stable set search_path to 'public' as $$
  select p_slug like 'guia-%'
     and exists (select 1 from public.calibracoes k where k.user_id = auth.uid() and k.conteudo_slug = p_slug
                    and coalesce(k.respostas_json ->> 'final', '') <> '')
     and exists (select 1 from public.caderno_friccao c where c.user_id = auth.uid() and c.conteudo_slug = p_slug
                    and char_length(btrim(c.texto, E' \n\r\t')) >= 40);
$$;
revoke all on function public.cc_guia_concluido(text) from public, anon;
grant execute on function public.cc_guia_concluido(text) to authenticated;

-- O banco confere: sem as duas coisas, o marco não entra.
drop policy if exists cc_eventos_jornada_insert on public.eventos_jornada;
create policy cc_eventos_jornada_insert on public.eventos_jornada for insert to authenticated
  with check ((select auth.uid()) = user_id and tipo <> 'mural_reacao_recebida'
              and (tipo <> 'guia_concluido' or public.cc_guia_concluido(alvo)));

-- 3) Estágios: no Broto, registro de guia vale a partir de 40 letras; no Tronco, só vale a Microcalibração de um debate.
create or replace function public.cc_passos_estagio(p_uid uuid)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'anamnese', exists (select 1 from public.perfis_membros p where p.user_id = p_uid and p.anamnese_ciclo_atual >= 1),
    'caderno', exists (select 1 from public.eventos_jornada e where e.user_id = p_uid and e.tipo = 'caderno_salvo'
                  and coalesce(e.alvo, '') not like 'guia-%')
      or exists (select 1 from public.caderno_friccao c where c.user_id = p_uid and trim(c.texto) <> ''
                  and c.conteudo_slug <> 'atrito-do-dia'
                  and c.conteudo_slug !~ '^(contraponto|expedicao)-'
                  and (c.conteudo_slug not like 'guia-%' or char_length(btrim(c.texto, E' \n\r\t')) >= 40)),
    'debate', exists (select 1 from public.eventos_jornada e where e.user_id = p_uid and e.tipo = 'exercicio_transferencia_ok'),
    'cofre', exists (select 1 from public.progresso_conteudos g where g.user_id = p_uid and g.conteudo_slug ~ '^cofre-ciclo-[0-9]+$'
                  and (g.concluido or g.protocolo_passos @> '{"p1":true,"p2":true,"p3":true,"p4":true,"p5":true,"p6":true}'::jsonb)),
    'micro', exists (select 1 from public.eventos_jornada e where e.user_id = p_uid and e.tipo = 'micro_concluida'
                  and coalesce(e.alvo, '') not like 'guia-%')
      or exists (select 1 from public.calibracoes k where k.user_id = p_uid and k.conteudo_slug not like 'guia-%'),
    'investigacao', exists (select 1 from public.mural_posts r join public.mural_posts o on o.id = r.parent_id
                  where r.user_id = p_uid and o.user_id <> p_uid),
    'reavaliacao', exists (select 1 from public.ciclos_historico h where h.user_id = p_uid and h.numero_ciclo >= 2)
  );
$$;

-- 4) Sementes: a do guia (+1, a mesma de hoje) só sai com o guia concluído. Debates e tetos não mudam.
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
    if not exists (select 1 from public.calibracoes c where c.user_id = v_uid and c.conteudo_slug = p_referencia)
       or (p_referencia like 'guia-%' and not public.cc_guia_concluido(p_referencia)) then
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

-- 5) Ágora: conversas recentes dos guias, só das turmas que a pessoa pode ver. Sem contagem e sem ranking.
create or replace function public.agora_debates_guias()
returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  return (
    with turmas_minhas as (
      select t.id, t.nome from public.turmas t where t.ativa and public.cc_tem_acesso_turma(t.id)
    ), conversas as (
      select p.id, p.turma_id, tm.nome as turma, p.conteudo_slug as slug, c.titulo, p.tag, left(p.texto, 220) as trecho,
             coalesce(nullif(trim(pm.nome), ''), 'Membro') as nome, pm.avatar_url as avatar, pm.lente_atual as lente,
             greatest(p.created_at, (select max(r.created_at) from public.mural_posts r where r.parent_id = p.id and not r.oculto_moderacao)) as quando
        from public.mural_posts p
        join turmas_minhas tm on tm.id = p.turma_id
        join public.conteudos c on c.slug = p.conteudo_slug and c.publicado
        left join public.perfis_membros pm on pm.user_id = p.user_id
       where p.parent_id is null and not p.oculto_moderacao and p.conteudo_slug like 'guia-%'
    ), por_turma as (
      select *, row_number() over (partition by turma_id order by quando desc) as n from conversas
    )
    select coalesce(jsonb_agg(to_jsonb(x) - 'n' order by x.quando desc), '[]'::jsonb) from por_turma x where x.n <= 12
  );
end;
$$;
revoke all on function public.agora_debates_guias() from public, anon;
grant execute on function public.agora_debates_guias() to authenticated;

commit;
