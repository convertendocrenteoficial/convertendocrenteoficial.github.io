-- Ordem oficial dos estágios: Semente, Raiz, Broto, Tronco e Fruto · idempotente (pode rodar mais de uma vez)
--   1 Semente  entrou na turma, antes da Anamnese
--   2 Raiz     concluiu a Anamnese
--   3 Broto    salvou uma reflexão no Caderno e concluiu um debate
--   4 Tronco   fez os 6 passos do Cofre, uma microcalibração e investigou a contribuição de um colega no Mural
--   5 Fruto    fez a reavaliação do fim do ciclo de 90 dias (antes se chamava Copa)
-- As regras (cc_passos_estagio e cc_nivel_estagio) não mudam. Nenhuma linha é apagada e ninguém desce de estágio.
-- Não rode de novo o arquivo 20261222200000_estagios_membro.sql: ele traria os nomes antigos de volta.
begin;

-- 1. A função que o app chama passa a usar os nomes novos.
-- "nivel" continua sendo quantos degraus a pessoa já subiu (0 a 4), para o app aberto na versão antiga não se perder.
create or replace function public.meu_estagio(p_zerar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_nomes constant text[] := array['semente', 'raiz', 'broto', 'tronco', 'fruto'];
  v_passos jsonb;
  v_atual text;
  v_nivel int;
  v_frutos int := 0;
begin
  if v_uid is null then
    raise exception 'Faça login para ver o seu estágio.' using errcode = '42501';
  end if;
  select p.estagio into v_atual from public.perfis_membros p where p.user_id = v_uid for update;
  v_passos := public.cc_passos_estagio(v_uid);
  v_nivel := public.cc_nivel_estagio(v_passos);
  if not coalesce(p_zerar, false) then
    v_nivel := greatest(v_nivel, coalesce(array_position(v_nomes, v_atual), 1) - 1);
  end if;
  update public.perfis_membros p set estagio = v_nomes[v_nivel + 1]
   where p.user_id = v_uid and p.estagio is distinct from v_nomes[v_nivel + 1];
  if v_nivel = 4 then
    select count(*) into v_frutos from public.ciclos_historico h where h.user_id = v_uid and h.numero_ciclo >= 2;
  end if;
  return jsonb_build_object('estagio', v_nomes[v_nivel + 1], 'nivel', v_nivel, 'frutos', v_frutos, 'passos', v_passos);
end;
$$;
revoke all on function public.meu_estagio(boolean) from public, anon;
grant execute on function public.meu_estagio(boolean) to authenticated;

-- 2. Quem estiver em "copa" passa a "fruto" (hoje não há ninguém).
update public.perfis_membros set estagio = 'fruto' where estagio = 'copa';

-- 3. Recalcula os membros atuais. Só sobe quem já cumpriu os passos: ninguém desce.
with calculo as (
  select p.user_id,
         public.cc_nivel_estagio(public.cc_passos_estagio(p.user_id)) + 1 as novo,
         coalesce(array_position(array['semente', 'raiz', 'broto', 'tronco', 'fruto'], p.estagio), 1) as atual
    from public.perfis_membros p
)
update public.perfis_membros p
   set estagio = (array['semente', 'raiz', 'broto', 'tronco', 'fruto'])[c.novo]
  from calculo c
 where c.user_id = p.user_id and c.novo > c.atual;

-- 4. A coluna passa a aceitar só os cinco nomes oficiais (antes aceitava qualquer texto de até 40 letras).
alter table public.perfis_membros drop constraint if exists perfis_membros_estagio_check;
alter table public.perfis_membros add constraint perfis_membros_estagio_check
  check (estagio in ('semente', 'raiz', 'broto', 'tronco', 'fruto'));

commit;

-- Conferência: quantos membros em cada estágio, na ordem oficial.
select n.ordem, n.estagio, count(p.user_id) as membros
  from unnest(array['semente', 'raiz', 'broto', 'tronco', 'fruto']) with ordinality as n(estagio, ordem)
  left join public.perfis_membros p on p.estagio = n.estagio
 group by n.ordem, n.estagio order by n.ordem;
