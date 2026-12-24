-- Caderno de Fricção: "Atrito do dia" · idempotente (pode rodar mais de uma vez)
-- Não altera nenhum dado. O acesso continua o de sempre: cada pessoa só lê, grava e apaga o que é seu.
begin;

-- 1. Trava do registro: só os 3 gatilhos (começo da caixa_id) e texto de 15 a 600 caracteres.
--    Vale só para conteudo_slug = 'atrito-do-dia'; as outras entradas do Caderno não mudam.
alter table public.caderno_friccao drop constraint if exists caderno_friccao_atrito_check;
alter table public.caderno_friccao add constraint caderno_friccao_atrito_check check (
  conteudo_slug <> 'atrito-do-dia'
  or (caixa_id ~ '^(argumento|vies|mudanca)-[a-z0-9]+$' and char_length(btrim(texto)) between 15 and 600)
);

-- 2. Estágio: o atrito do dia não conta como "reflexão no Caderno" (o Broto continua vindo das análises).
--    Mesma função de 20261222200000_estagios_membro.sql; só a linha do 'atrito-do-dia' é nova.
create or replace function public.cc_passos_estagio(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'anamnese', exists (select 1 from public.perfis_membros p where p.user_id = p_uid and p.anamnese_ciclo_atual >= 1),
    'caderno', exists (select 1 from public.eventos_jornada e where e.user_id = p_uid and e.tipo = 'caderno_salvo')
      or exists (select 1 from public.caderno_friccao c where c.user_id = p_uid and trim(c.texto) <> ''
                  and c.conteudo_slug <> 'atrito-do-dia'
                  and c.conteudo_slug !~ '^(contraponto|expedicao)-'),
    'debate', exists (select 1 from public.eventos_jornada e where e.user_id = p_uid and e.tipo = 'exercicio_transferencia_ok'),
    'cofre', exists (select 1 from public.progresso_conteudos g where g.user_id = p_uid and g.conteudo_slug ~ '^cofre-ciclo-[0-9]+$'
                  and (g.concluido or g.protocolo_passos @> '{"p1":true,"p2":true,"p3":true,"p4":true,"p5":true,"p6":true}'::jsonb)),
    'micro', exists (select 1 from public.eventos_jornada e where e.user_id = p_uid and e.tipo = 'micro_concluida')
      or exists (select 1 from public.calibracoes k where k.user_id = p_uid),
    'investigacao', exists (select 1 from public.mural_posts r join public.mural_posts o on o.id = r.parent_id
                  where r.user_id = p_uid and o.user_id <> p_uid),
    'reavaliacao', exists (select 1 from public.ciclos_historico h where h.user_id = p_uid and h.numero_ciclo >= 2)
  );
$$;
revoke all on function public.cc_passos_estagio(uuid) from public, anon, authenticated;

commit;

-- Conferência (só leitura): as duas colunas devem dar "true".
select
  exists (select 1 from pg_constraint where conname = 'caderno_friccao_atrito_check') as trava_ok,
  pg_get_functiondef('public.cc_passos_estagio(uuid)'::regprocedure) like '%atrito-do-dia%' as estagio_ok;
