-- Guia concluído: a Microcalibração final mais 1 prática ativa, que agora pode ser:
--   1 registro de 40 letras no Caderno daquele guia, OU 1 participação no Mural dele, OU 1 desafio relacionado respondido.
-- Só troca duas funções que conferem. Não mexe em nenhum dado. Pode rodar mais de uma vez.
-- Quem usa: a política de eventos_jornada (marco "guia_concluido") e creditar_semente_marco (+1 Semente).

create or replace function public.cc_guia_concluido(p_slug text)
returns boolean language sql stable set search_path to 'public' as $$
  select p_slug like 'guia-%'
     and exists (select 1 from public.calibracoes k where k.user_id = auth.uid() and k.conteudo_slug = p_slug
                    and coalesce(k.respostas_json ->> 'final', '') <> '')
     and (
       exists (select 1 from public.caderno_friccao c where c.user_id = auth.uid() and c.conteudo_slug = p_slug
                  and char_length(btrim(c.texto, E' \n\r\t')) >= 40)
       or exists (select 1 from public.mural_posts m where m.user_id = auth.uid() and m.conteudo_slug = p_slug
                  and not m.oculto_moderacao)
       or exists (select 1 from public.desafios_respostas r
                    join public.desafios_acervo a on a.id = r.desafio_id
                    join public.conteudos g on g.slug = p_slug
                   where r.user_id = auth.uid()
                     and g.conteudo_json #> '{guia,abas,gancho,desafiosRelacionados}' ? a.slug)
     );
$$;
revoke all on function public.cc_guia_concluido(text) from public, anon;
grant execute on function public.cc_guia_concluido(text) to authenticated;

-- Estágios: concluir um Guia passa a valer tanto quanto concluir um debate.
--   debate: exercício do debate OU guia concluído.
--   micro:  microcalibração de um debate OU guia concluído; se o guia tem casos de auditoria, falta também
--           ter avaliado os 5 critérios de pelo menos um deles.
-- O resto da função é igual ao que já está no ar. Ninguém perde estágio: meu_estagio nunca rebaixa.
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
    'debate', exists (select 1 from public.eventos_jornada e where e.user_id = p_uid
                  and e.tipo in ('exercicio_transferencia_ok', 'guia_concluido')),
    'cofre', exists (select 1 from public.progresso_conteudos g where g.user_id = p_uid and g.conteudo_slug ~ '^cofre-ciclo-[0-9]+$'
                  and (g.concluido or g.protocolo_passos @> '{"p1":true,"p2":true,"p3":true,"p4":true,"p5":true,"p6":true}'::jsonb)),
    'micro', exists (select 1 from public.eventos_jornada e where e.user_id = p_uid and e.tipo = 'micro_concluida'
                  and coalesce(e.alvo, '') not like 'guia-%')
      or exists (select 1 from public.calibracoes k where k.user_id = p_uid and k.conteudo_slug not like 'guia-%')
      or exists (select 1 from public.eventos_jornada e where e.user_id = p_uid and e.tipo = 'guia_concluido'
                  and (not exists (select 1 from public.conteudos g where g.slug = e.alvo
                         and coalesce(g.conteudo_json #> '{guia,abas,friccao,casosAuditoria}', '[]'::jsonb) not in ('[]'::jsonb, 'null'::jsonb))
                    or exists (select 1 from public.calibracoes k where k.user_id = p_uid and k.conteudo_slug = e.alvo
                         and num_nulls(k.clareza, k.relevancia, k.suficiencia, k.forca_inferencial, k.exatidao) = 0))),
    'investigacao', exists (select 1 from public.mural_posts r join public.mural_posts o on o.id = r.parent_id
                  where r.user_id = p_uid and o.user_id <> p_uid),
    'reavaliacao', exists (select 1 from public.ciclos_historico h where h.user_id = p_uid and h.numero_ciclo >= 2)
  );
$$;
revoke all on function public.cc_passos_estagio(uuid) from public, anon, authenticated;
