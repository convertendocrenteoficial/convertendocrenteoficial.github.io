-- Anamnese Interativa + "Meu Perfil" (Área de Membros) · Ciclo 1 · CC-MET 1.2-RC2.1
-- Especificação: docs/spec-anamnese-perfil.md
-- RLS ligada em todas as tabelas. Cada membro só enxerga e altera as próprias linhas.
-- Dados sensíveis (LGPD Art. 5º II e Art. 11) ficam numa tabela própria que nem o admin lê.
-- O planejamento de pautas usa só contagens anônimas (view acessível apenas ao service_role
-- e, para o admin logado, pela RPC cc_turma_pautas_anon()).

-- ---------------------------------------------------------------------------
-- Função de updated_at
-- ---------------------------------------------------------------------------
create or replace function public.cc_toca_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. perfis_membros
-- ---------------------------------------------------------------------------
create table if not exists public.perfis_membros (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text check (nome is null or char_length(nome) <= 120),
  avatar_url text check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 600)),
  turma text check (turma is null or char_length(turma) <= 80),
  estagio text not null default 'semente' check (char_length(estagio) <= 40),
  tempo_semanal text check (tempo_semanal is null or tempo_semanal in ('menos_30', '30_60', '1_2h', 'mais_2h')),
  objetivo_comunidade text check (objetivo_comunidade is null or objetivo_comunidade in
    ('argumentar', 'entender_fe', 'conversar_diferente', 'sair_duvidas', 'repertorio')),
  habilidade_foco text check (habilidade_foco is null or habilidade_foco in
    ('ouvir', 'argumentar', 'fontes', 'duvida', 'mudar_sem_culpa')),
  anamnese_ciclo_atual int not null default 0 check (anamnese_ciclo_atual >= 0),
  anamnese_concluida_em timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. anamnese_dados_sensiveis (Bloco A itens 1–3 + convicção 16b)
-- ---------------------------------------------------------------------------
create table if not exists public.anamnese_dados_sensiveis (
  user_id uuid primary key references auth.users(id) on delete cascade,
  consentimento_lgpd boolean not null default false,
  consentimento_em timestamptz,
  posicao_atual text check (posicao_atual is null or posicao_atual in
    ('crente_praticante', 'crente_sem_igreja', 'em_duvida', 'sem_religiao', 'outro', 'prefiro_nao')),
  mudou_infancia text check (mudou_infancia is null or mudou_infancia in
    ('sim', 'mudou_uma', 'mudou_mais', 'prefiro_nao')),
  influencias text[] not null default '{}' check (influencias <@ array[
    'familia', 'igreja', 'leitura', 'experiencia', 'amigos', 'crise', 'outro']::text[]),
  conviccao_em_exame text check (conviccao_em_exame is null or char_length(conviccao_em_exame) <= 600),
  updated_at timestamptz not null default now(),
  -- Sem consentimento, nada sensível pode ser gravado.
  constraint anamnese_sensiveis_exige_consentimento check (
    consentimento_lgpd
    or (posicao_atual is null and mudou_infancia is null and influencias = '{}' and conviccao_em_exame is null)
  )
);

-- ---------------------------------------------------------------------------
-- 3. anamnese_ciclos (Bloco B, Bloco C e desfecho dos 90 dias)
-- ---------------------------------------------------------------------------
create table if not exists public.anamnese_ciclos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ciclo_num int not null check (ciclo_num >= 1),
  bloco_b jsonb not null default '{}'::jsonb check (jsonb_typeof(bloco_b) = 'object'),
  bloco_c jsonb not null default '{}'::jsonb check (jsonb_typeof(bloco_c) = 'object'),
  desfecho_conviccao text check (desfecho_conviccao is null or desfecho_conviccao in ('manteve', 'restringiu', 'mudou')),
  desfecho_justificativa text check (desfecho_justificativa is null or char_length(desfecho_justificativa) <= 1200),
  created_at timestamptz not null default now(),
  unique (user_id, ciclo_num)
);
create index if not exists anamnese_ciclos_user_idx on public.anamnese_ciclos (user_id);

-- ---------------------------------------------------------------------------
-- 4. progresso_conteudos (inclui o checklist do Cofre: slug cofre-ciclo-1)
-- ---------------------------------------------------------------------------
create table if not exists public.progresso_conteudos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conteudo_slug text not null check (char_length(conteudo_slug) between 1 and 120),
  concluido boolean not null default false,
  protocolo_passos jsonb not null default '{}'::jsonb check (jsonb_typeof(protocolo_passos) = 'object'),
  updated_at timestamptz not null default now(),
  unique (user_id, conteudo_slug)
);

-- updated_at automático
drop trigger if exists cc_perfis_membros_updated on public.perfis_membros;
create trigger cc_perfis_membros_updated before update on public.perfis_membros
  for each row execute function public.cc_toca_updated_at();
drop trigger if exists cc_anamnese_sensiveis_updated on public.anamnese_dados_sensiveis;
create trigger cc_anamnese_sensiveis_updated before update on public.anamnese_dados_sensiveis
  for each row execute function public.cc_toca_updated_at();
drop trigger if exists cc_progresso_conteudos_updated on public.progresso_conteudos;
create trigger cc_progresso_conteudos_updated before update on public.progresso_conteudos
  for each row execute function public.cc_toca_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: somente o próprio membro (auth.uid() = user_id)
-- ---------------------------------------------------------------------------
alter table public.perfis_membros enable row level security;
alter table public.anamnese_dados_sensiveis enable row level security;
alter table public.anamnese_ciclos enable row level security;
alter table public.progresso_conteudos enable row level security;

-- Visitantes sem login não tocam em nada disto.
revoke all on public.perfis_membros, public.anamnese_dados_sensiveis, public.anamnese_ciclos, public.progresso_conteudos from anon;
grant select, insert, update, delete on public.perfis_membros, public.anamnese_dados_sensiveis, public.anamnese_ciclos, public.progresso_conteudos to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['perfis_membros', 'anamnese_dados_sensiveis', 'anamnese_ciclos', 'progresso_conteudos'] loop
    execute format('drop policy if exists cc_%1$s_select on public.%1$I', t);
    execute format('drop policy if exists cc_%1$s_insert on public.%1$I', t);
    execute format('drop policy if exists cc_%1$s_update on public.%1$I', t);
    execute format('drop policy if exists cc_%1$s_delete on public.%1$I', t);
    execute format('create policy cc_%1$s_select on public.%1$I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy cc_%1$s_insert on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy cc_%1$s_update on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy cc_%1$s_delete on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. View anônima para planejamento de pautas (sem user_id, sem e-mail)
-- ---------------------------------------------------------------------------
-- security_invoker: quem consulta precisa passar pela RLS (só service_role e o dono, via RPC, enxergam tudo).
create or replace view public.vw_turma_pautas_anon
  with (security_invoker = true) as
  select coalesce(p.turma, 'sem_turma') as turma, 'objetivo'::text as dimensao, p.objetivo_comunidade as valor, count(*)::int as total
    from public.perfis_membros p where p.objetivo_comunidade is not null group by 1, 3
  union all
  select coalesce(p.turma, 'sem_turma'), 'tempo_semanal', p.tempo_semanal, count(*)::int
    from public.perfis_membros p where p.tempo_semanal is not null group by 1, 3
  union all
  select coalesce(p.turma, 'sem_turma'), 'habilidade_foco', p.habilidade_foco, count(*)::int
    from public.perfis_membros p where p.habilidade_foco is not null group by 1, 3
  union all
  select coalesce(p.turma, 'sem_turma'), 'ccmet_' || c.criterio, c.nota, count(*)::int
    from public.anamnese_ciclos a
    join public.perfis_membros p on p.user_id = a.user_id
    cross join lateral (
      select k as criterio, v as nota from jsonb_each_text(coalesce(a.bloco_c -> 'ccmet', '{}'::jsonb)) as e(k, v)
    ) c
   group by 1, 2, 3;

comment on view public.vw_turma_pautas_anon is
  'Contagens anônimas (objetivo, tempo, habilidade-foco, notas por critério CC-MET) por turma. Só service_role; admin usa cc_turma_pautas_anon().';

revoke all on public.vw_turma_pautas_anon from public, anon, authenticated;
grant select on public.vw_turma_pautas_anon to service_role;

-- Admin logado lê as mesmas contagens, nunca linhas individuais.
create or replace function public.cc_turma_pautas_anon()
returns table (turma text, dimensao text, valor text, total int)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.cc_eh_admin() then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  return query select v.turma, v.dimensao, v.valor, v.total from public.vw_turma_pautas_anon v order by 1, 2, 3;
end;
$$;

revoke all on function public.cc_turma_pautas_anon() from public, anon;
grant execute on function public.cc_turma_pautas_anon() to authenticated;
