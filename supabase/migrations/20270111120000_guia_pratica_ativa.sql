-- Guia concluído: a Microcalibração final mais 1 prática ativa, que agora pode ser:
--   1 registro de 40 letras no Caderno daquele guia, OU 1 participação no Mural dele, OU 1 desafio relacionado respondido.
-- Só troca a função que confere. Não mexe em nenhum dado. Pode rodar mais de uma vez.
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
