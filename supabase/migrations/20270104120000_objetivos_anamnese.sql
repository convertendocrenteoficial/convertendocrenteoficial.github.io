-- Objetivos da Anamnese: 6 opções + segundo foco opcional. Idempotente (pode rodar mais de uma vez).
-- RODAR NO SUPABASE ANTES DO MERGE DO SITE.
begin;

-- 1. Solta a trava antiga: ela recusaria 'transicao_conflito' na conversão abaixo.
alter table public.perfis_membros drop constraint if exists perfis_membros_objetivo_comunidade_check;

-- 2. Converte os valores aposentados.
update public.perfis_membros
   set objetivo_comunidade = case objetivo_comunidade
         when 'argumentar' then 'repertorio'
         when 'sair_duvidas' then 'transicao_conflito'
       end
 where objetivo_comunidade in ('argumentar', 'sair_duvidas');

-- 3. Trava nova do foco principal.
alter table public.perfis_membros add constraint perfis_membros_objetivo_comunidade_check
  check (objetivo_comunidade is null or objetivo_comunidade in
    ('entender_fe', 'repertorio', 'conversar_diferente', 'conexoes_reais', 'transicao_conflito', 'acompanhar_ritmo'));

-- 4. Segundo foco, opcional e sempre diferente do principal.
alter table public.perfis_membros add column if not exists objetivo_secundario text null;

alter table public.perfis_membros drop constraint if exists perfis_membros_objetivo_secundario_check;
alter table public.perfis_membros add constraint perfis_membros_objetivo_secundario_check
  check (objetivo_secundario is null or objetivo_secundario in
    ('entender_fe', 'repertorio', 'conversar_diferente', 'conexoes_reais', 'transicao_conflito', 'acompanhar_ritmo'));

alter table public.perfis_membros drop constraint if exists perfis_membros_objetivos_diferentes_check;
alter table public.perfis_membros add constraint perfis_membros_objetivos_diferentes_check
  check (objetivo_secundario is null or objetivo_secundario <> objetivo_comunidade);

commit;

-- Avisa a API do Supabase que existe coluna nova.
notify pgrst, 'reload schema';

-- Conferência: não pode sobrar 'argumentar' nem 'sair_duvidas'.
select objetivo_comunidade, objetivo_secundario, count(*) as membros
  from public.perfis_membros group by 1, 2 order by 1, 2;
