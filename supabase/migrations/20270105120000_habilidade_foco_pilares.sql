-- Habilidade-foco (16a): funde 'duvida' em 'mudar_sem_culpa' e cria 'piloto_automatico'. Idempotente.
-- RODAR NO SUPABASE ANTES DO MERGE DO SITE.
begin;

alter table public.perfis_membros drop constraint if exists perfis_membros_habilidade_foco_check;

update public.perfis_membros
   set habilidade_foco = 'mudar_sem_culpa'
 where habilidade_foco = 'duvida';

alter table public.perfis_membros add constraint perfis_membros_habilidade_foco_check
  check (habilidade_foco is null or habilidade_foco in
    ('argumentar', 'fontes', 'ouvir', 'mudar_sem_culpa', 'piloto_automatico'));

commit;

-- Conferência: não pode sobrar 'duvida'.
select habilidade_foco, count(*) as membros
  from public.perfis_membros group by 1 order by 1;
