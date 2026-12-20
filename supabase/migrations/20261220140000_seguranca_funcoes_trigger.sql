-- =============================================================================
-- Segurança (PR 3): remove EXECUTE de funções de gatilho que nunca devem ser chamadas por API.
-- Projeto Supabase: paerpofwmlgeiqjwltmf · 20/12/2026 · idempotente.
--
-- Triggers não precisam de EXECUTE para disparar: o privilégio é checado só na criação
-- do gatilho. Portanto revogar aqui não quebra o cadastro nem a promoção de papéis.
--
-- Fora desta migração, de propósito:
--  * cc_pode_ver_conteudo (anon): a policy cc_conteudos_ler, em conteudos, roda para anon
--    e a chama. Revogar quebraria a leitura de conteúdo público. Ela só devolve um booleano
--    a partir dos argumentos.
--  * cc_decidir_turma, decidir_solicitacao_debates e outras chamadas por authenticated:
--    já checam papel de admin dentro da função.
-- =============================================================================
begin;

revoke execute on function public.cc_protege_role() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.promote_existing_debate_user() from public, anon, authenticated;

commit;
