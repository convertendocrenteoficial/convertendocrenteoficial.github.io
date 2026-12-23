-- =============================================================================
-- Ágora · Mapa das Lentes & Conexões
-- Projeto Supabase: paerpofwmlgeiqjwltmf · idempotente (pode rodar mais de uma vez)
--
-- Só acrescenta: nenhuma tabela, função ou regra que já existia é alterada.
-- De perfis_membros a Ágora apenas LÊ nome, foto, lente e estágio. Nunca lê as respostas da Anamnese.
--
-- Segurança: a RLS decide quais LINHAS alguém vê, mas não esconde COLUNAS. Para o contato nunca sair
-- na resposta da API, o navegador não tem acesso direto a nenhuma tabela daqui. Tudo passa pelas
-- funções agora_*, que conferem login, turma aprovada, card ativo e o nível de cada contato.
-- =============================================================================
begin;

/* ---------- 1. Tabelas ---------- */
create table if not exists public.agora_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  card_id uuid not null unique default gen_random_uuid(), -- o que circula na tela no lugar do id da conta
  is_visible boolean not null default false,
  oculto_moderacao boolean not null default false,
  area text check (area is null or area in ('tecnologia', 'educacao', 'direito', 'saude', 'psicologia', 'engenharia', 'negocios',
    'comunicacao', 'artes', 'ciencias', 'humanas', 'servico_publico', 'oficios', 'estudante', 'outra')),
  profissao text check (char_length(profissao) <= 80),
  formacao text check (char_length(formacao) <= 120),
  cidade text check (char_length(cidade) <= 80),
  uf text check (uf in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO','EX')),
  posso_ajudar text check (char_length(posso_ajudar) <= 200),
  buscando text check (char_length(buscando) <= 200),
  frase_tipo text not null default 'digerindo' check (frase_tipo in ('digerindo', 'quase_nao_converso')),
  frase text check (char_length(frase) <= 140),
  referencia_tipo text check (referencia_tipo in ('livro', 'musica', 'filme')),
  referencia text check (char_length(referencia) <= 120),
  aberturas text[] not null default '{}' check (
    aberturas <@ array['papo_profundo', 'troca_profissional', 'minha_cidade', 'so_observando'] and cardinality(aberturas) <= 4),
  whatsapp text check (whatsapp ~ '^[0-9]{10,15}$'),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  linkedin text check (linkedin ~ '^[A-Za-z0-9%_-]{2,150}$'),
  whatsapp_nivel text not null default 'mutual_only' check (whatsapp_nivel in ('public', 'mutual_only', 'hidden')),
  instagram_nivel text not null default 'mutual_only' check (instagram_nivel in ('public', 'mutual_only', 'hidden')),
  linkedin_nivel text not null default 'mutual_only' check (linkedin_nivel in ('public', 'mutual_only', 'hidden')),
  ativado_em timestamptz, -- quando a pessoa escolheu aparecer pela primeira vez
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agora_ressonancias (
  id uuid primary key default gen_random_uuid(),
  de_id uuid not null references auth.users(id) on delete cascade,
  para_id uuid not null references auth.users(id) on delete cascade,
  motivo text not null check (motivo in ('visao', 'trabalho', 'repertorio', 'momento')),
  visto_em timestamptz,
  created_at timestamptz not null default now(),
  unique (de_id, para_id),
  check (de_id <> para_id)
);

create table if not exists public.agora_fios (
  id uuid primary key default gen_random_uuid(),
  de_id uuid not null references auth.users(id) on delete cascade,
  para_id uuid not null references auth.users(id) on delete cascade,
  ancora text not null check (ancora in ('trabalho', 'busca', 'referencia', 'momento')),
  texto text not null check (char_length(btrim(texto)) between 1 and 280),
  status text not null default 'pendente' check (status in ('pendente', 'aceito', 'ignorado')),
  visto_em timestamptz,        -- visto por quem recebeu
  aceite_visto_em timestamptz, -- aceite visto por quem enviou
  respondido_em timestamptz,
  created_at timestamptz not null default now(),
  check (de_id <> para_id)
);
-- No máximo 1 fio pendente por par, em qualquer direção.
create unique index if not exists agora_fios_um_pendente_por_par
  on public.agora_fios (least(de_id, para_id), greatest(de_id, para_id)) where status = 'pendente';

create table if not exists public.agora_indicacoes (
  id uuid primary key default gen_random_uuid(),
  de_id uuid not null references auth.users(id) on delete cascade,
  para_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('livro', 'musica', 'filme', 'texto')),
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  nota text check (char_length(nota) <= 140),
  visto_em timestamptz,
  created_at timestamptz not null default now(),
  check (de_id <> para_id)
);

create table if not exists public.agora_lens_prompts (
  lente_slug text primary key check (lente_slug ~ '^[a-z][a-z-]{1,30}$'),
  sintese text not null check (char_length(sintese) <= 160),
  pergunta text not null check (char_length(pergunta) <= 200),
  updated_at timestamptz not null default now()
);

create table if not exists public.agora_lens_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lente_slug text not null references public.agora_lens_prompts(lente_slug) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 240),
  oculto_moderacao boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, lente_slug)
);

create index if not exists agora_profiles_filtros on public.agora_profiles (area, uf) where is_visible;
create index if not exists agora_ressonancias_para on public.agora_ressonancias (para_id, created_at desc);
create index if not exists agora_fios_para on public.agora_fios (para_id, created_at desc);
create index if not exists agora_fios_de on public.agora_fios (de_id, created_at desc);
create index if not exists agora_indicacoes_para on public.agora_indicacoes (para_id, created_at desc);
create index if not exists agora_indicacoes_de on public.agora_indicacoes (de_id, created_at desc);
create index if not exists agora_lens_answers_lente on public.agora_lens_answers (lente_slug, created_at desc);

/* ---------- 2. Tranca: RLS ligada, sem policy e sem permissão de tabela ---------- */
do $$
declare t text;
begin
  foreach t in array array['agora_profiles', 'agora_ressonancias', 'agora_fios', 'agora_indicacoes', 'agora_lens_prompts', 'agora_lens_answers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

/* ---------- 3. Textos iniciais (o que já foi editado no banco é mantido) ---------- */
insert into public.agora_lens_prompts (lente_slug, sintese, pergunta) values
  ('socrates', 'Não engole conclusão sem fazer a segunda pergunta.', 'Que pergunta você evita fazer a si mesmo?'),
  ('popper', 'Prefere saber o que derrubaria a própria ideia.', 'O que faria você abandonar uma convicção que defende hoje?'),
  ('tomas-de-aquino', 'Monta o melhor argumento do outro antes de responder.', 'Qual é o melhor argumento contra algo em que você acredita?'),
  ('aristoteles', 'Quer as palavras definidas antes de a discussão começar.', 'Que palavra as pessoas à sua volta usam sem definir?'),
  ('hume', 'Desconfia quando três casos viram regra geral.', 'Que regra você criou a partir de poucas experiências?'),
  ('arendt', 'Usa a mesma régua para o próprio lado e para o outro.', 'Que frase do seu grupo você já repetiu sem pensar?'),
  ('montaigne', 'Consegue dizer "ainda não sei" sem pressa de fechar.', 'Sobre o que você ainda não sabe, e tudo bem?'),
  ('nietzsche', 'Separa o que conforta do que se sustenta.', 'Que ideia sua conforta mais do que convence?'),
  ('spinoza', 'Ouve a crítica à ideia sem tomar como ataque.', 'Que crítica doeu na hora e depois se mostrou útil?'),
  ('beauvoir', 'Trata mudar de ideia como trabalho, não como traição.', 'Que roteiro pronto você parou de seguir?'),
  ('hipatia', 'Vai atrás da fonte antes de passar adiante.', 'Que "fato" você repetia até conferir a fonte?'),
  ('peirce', 'Leva a ideia para a mesa e deixa o grupo achar o furo.', 'Que ideia sua melhorou depois que alguém discordou?')
on conflict (lente_slug) do nothing;

/* ---------- 4. Peças internas (ninguém chama de fora) ---------- */
-- Mesma regra de cc_tem_acesso_algum(), para uma pessoa qualquer: sem turma aprovada, o card some.
create or replace function public.agora_tem_acesso(p_uid uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.turma_membros m where m.user_id = p_uid and m.status = 'aprovada')
      or exists (select 1 from public.profiles p where p.id = p_uid and lower(coalesce(p.role::text, '')) in ('admin', 'debates'));
$$;

-- Porta de entrada de toda função: devolve quem está chamando ou recusa.
create or replace function public.agora_eu()
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.agora_tem_acesso(auth.uid()) then
    raise exception 'A Ágora é para membros com acesso aprovado.' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

-- Cards que podem aparecer. De propósito, sem nenhuma coluna de contato.
create or replace view public.agora_cards_visiveis with (security_invoker = true) as
  select a.user_id, a.card_id, coalesce(nullif(btrim(pm.nome), ''), 'Membro') as nome, pm.avatar_url as avatar,
         pm.lente_atual as lente, pm.estagio, a.area, a.profissao, a.cidade, a.uf, a.frase_tipo, a.frase, a.aberturas,
         a.formacao, a.posso_ajudar, a.buscando, a.referencia_tipo, a.referencia, a.created_at
    from public.agora_profiles a
    join public.perfis_membros pm on pm.user_id = a.user_id
    join public.agora_lens_prompts lp on lp.lente_slug = pm.lente_atual
   where a.is_visible and not a.oculto_moderacao and public.agora_tem_acesso(a.user_id);
revoke all on public.agora_cards_visiveis from public, anon, authenticated;

create or replace function public.agora_mutuo(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.agora_ressonancias where de_id = p_a and para_id = p_b)
     and exists (select 1 from public.agora_ressonancias where de_id = p_b and para_id = p_a);
$$;

create or replace function public.agora_canal_aberto(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select public.agora_mutuo(p_a, p_b) or exists (
    select 1 from public.agora_fios where status = 'aceito' and ((de_id = p_a and para_id = p_b) or (de_id = p_b and para_id = p_a)));
$$;

-- Contatos do dono que quem pediu pode ver. Bloqueado: só o nome do canal. Oculto: nada, nem para o admin.
create or replace function public.agora_contatos(p_dono uuid, p_quem uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with regra as (
    select p_dono = p_quem as dono,
           public.agora_canal_aberto(p_dono, p_quem)
             or exists (select 1 from public.profiles p where p.id = p_quem and lower(coalesce(p.role::text, '')) = 'admin') as aberto
  ), canais as (
    select c.canal, c.valor, c.nivel, r.dono or c.nivel = 'public' or (c.nivel = 'mutual_only' and r.aberto) as pode, c.ordem
      from public.agora_profiles a cross join regra r
      cross join lateral (values (1, 'whatsapp', a.whatsapp, a.whatsapp_nivel), (2, 'instagram', a.instagram, a.instagram_nivel),
        (3, 'linkedin', a.linkedin, a.linkedin_nivel)) c(ordem, canal, valor, nivel)
     where a.user_id = p_dono and c.valor is not null
  )
  select jsonb_build_object(
    'abertos', coalesce(jsonb_agg(jsonb_build_object('canal', canal, 'valor', valor, 'nivel', nivel) order by ordem) filter (where pode), '[]'::jsonb),
    'condicionais', coalesce(jsonb_agg(canal order by ordem) filter (where not pode and nivel = 'mutual_only'), '[]'::jsonb))
  from canais;
$$;

-- Quem envia sinais precisa estar com o próprio card ativo; quem recebe também. Devolve o destinatário.
create or replace function public.agora_destino(p_eu uuid, p_card uuid)
returns uuid language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_para uuid;
begin
  if not exists (select 1 from public.agora_cards_visiveis where user_id = p_eu) then
    raise exception 'card_inativo' using errcode = 'P0001';
  end if;
  select user_id into v_para from public.agora_cards_visiveis where card_id = p_card;
  if v_para is null or v_para = p_eu then
    raise exception 'card_indisponivel' using errcode = 'P0001';
  end if;
  return v_para;
end;
$$;

-- Situação do fio para quem olha. Ignorado aparece igual a pendente, para a recusa não se revelar;
-- depois de 30 dias os dois liberam uma nova tentativa.
create or replace function public.agora_fio_estado(p_eu uuid, p_outro uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when exists (select 1 from public.agora_fios where status = 'aceito' and ((de_id = p_eu and para_id = p_outro) or (de_id = p_outro and para_id = p_eu))) then 'aceito'
    when exists (select 1 from public.agora_fios where status = 'pendente' and de_id = p_outro and para_id = p_eu) then 'recebido'
    when exists (select 1 from public.agora_fios where de_id = p_eu and para_id = p_outro and created_at > now() - interval '30 days') then 'enviado'
    else 'nenhum' end;
$$;

create or replace function public.agora_passa_filtro(c public.agora_cards_visiveis, p_area text, p_uf text, p_cidade text, p_abertura text)
returns boolean language sql immutable set search_path = public, pg_temp as $$
  select (p_area is null or c.area = p_area) and (p_uf is null or c.uf = p_uf)
     and (p_cidade is null or lower(btrim(c.cidade)) = lower(btrim(p_cidade)))
     and (p_abertura is null or p_abertura = any (c.aberturas));
$$;

/* ---------- 5. Leitura ---------- */
create or replace function public.agora_mapa(p_area text default null, p_uf text default null, p_cidade text default null, p_abertura text default null)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return jsonb_build_object(
    'eu', (select jsonb_build_object('lente', pm.lente_atual, 'anamnese', pm.anamnese_ciclo_atual >= 1 and pm.lente_atual is not null,
             'visivel', exists (select 1 from public.agora_cards_visiveis v where v.user_id = v_eu))
             from (select 1) um left join public.perfis_membros pm on pm.user_id = v_eu),
    'nao_lidos', (select count(*) from public.agora_ressonancias s join public.agora_cards_visiveis v on v.user_id = s.de_id where s.para_id = v_eu and s.visto_em is null)
      + (select count(*) from public.agora_fios s join public.agora_cards_visiveis v on v.user_id = s.de_id where s.para_id = v_eu and s.status = 'pendente' and s.visto_em is null)
      + (select count(*) from public.agora_fios s join public.agora_cards_visiveis v on v.user_id = s.para_id where s.de_id = v_eu and s.status = 'aceito' and s.aceite_visto_em is null)
      + (select count(*) from public.agora_indicacoes s join public.agora_cards_visiveis v on v.user_id = s.de_id where s.para_id = v_eu and s.visto_em is null),
    'lentes', (select coalesce(jsonb_agg(jsonb_build_object('slug', lp.lente_slug, 'sintese', lp.sintese, 'pergunta', lp.pergunta,
        'membros', (select count(*) from public.agora_cards_visiveis c where c.lente = lp.lente_slug and public.agora_passa_filtro(c, p_area, p_uf, p_cidade, p_abertura)),
        'censo', (select coalesce(jsonb_agg(x.area order by x.n desc, x.area), '[]'::jsonb) from (
            select c.area, count(*) n from public.agora_cards_visiveis c where c.lente = lp.lente_slug and c.area is not null and c.area <> 'outra'
             group by c.area order by count(*) desc, c.area limit 3) x))), '[]'::jsonb)
      from public.agora_lens_prompts lp),
    'locais', (select coalesce(jsonb_agg(jsonb_build_object('uf', l.uf, 'cidade', l.cidade) order by l.uf, l.cidade nulls first), '[]'::jsonb) from (
        select uf, min(btrim(cidade)) cidade from public.agora_cards_visiveis where uf is not null group by uf, lower(btrim(cidade))) l)
  );
end;
$$;

create or replace function public.agora_listar_cards(p_lente text default null, p_area text default null, p_uf text default null,
  p_cidade text default null, p_abertura text default null, p_pular int default 0)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  -- 24 por página + 1 para a tela saber se há mais. Ordem de chegada, nunca popularidade.
  return (select coalesce(jsonb_agg(to_jsonb(x) - 'ordem' order by x.ordem), '[]'::jsonb) from (
    select row_number() over (order by c.created_at desc, c.card_id) as ordem, c.card_id, c.nome, c.avatar, c.lente, c.estagio, c.area, c.profissao, c.cidade, c.uf,
           c.frase_tipo, c.frase, c.aberturas, c.user_id = v_eu as e_meu, public.agora_mutuo(v_eu, c.user_id) as mutuo
      from public.agora_cards_visiveis c
     where (p_lente is null or c.lente = p_lente) and public.agora_passa_filtro(c, p_area, p_uf, p_cidade, p_abertura)
     order by c.created_at desc, c.card_id
     limit 25 offset greatest(0, coalesce(p_pular, 0))) x);
end;
$$;

create or replace function public.agora_abrir_card(p_card uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  c public.agora_cards_visiveis;
begin
  select * into c from public.agora_cards_visiveis where card_id = p_card;
  if c.user_id is null then
    raise exception 'card_indisponivel' using errcode = 'P0001';
  end if;
  return to_jsonb(c) - 'user_id' - 'created_at' || jsonb_build_object(
    'e_meu', c.user_id = v_eu,
    'minha_lente', (select lente_atual from public.perfis_membros where user_id = v_eu),
    'mutuo', public.agora_mutuo(v_eu, c.user_id),
    'meu_motivo', (select motivo from public.agora_ressonancias where de_id = v_eu and para_id = c.user_id),
    'fio', public.agora_fio_estado(v_eu, c.user_id),
    'contatos', public.agora_contatos(c.user_id, v_eu));
end;
$$;

create or replace function public.agora_meu_card()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return jsonb_build_object(
    'perfil', (select jsonb_build_object('nome', nome, 'avatar', avatar_url, 'lente', lente_atual, 'estagio', estagio,
      'anamnese', anamnese_ciclo_atual >= 1 and lente_atual is not null) from public.perfis_membros where user_id = v_eu),
    'card', (select to_jsonb(a) - 'user_id' - 'created_at' - 'updated_at' - 'ativado_em' from public.agora_profiles a where a.user_id = v_eu));
end;
$$;

create or replace function public.agora_respostas(p_lente text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'texto', r.texto, 'nome', r.nome, 'avatar', r.avatar, 'card_id', r.card_id,
      'e_meu', r.user_id = v_eu, 'oculto', r.oculto_moderacao, 'criado_em', r.created_at) order by r.created_at desc), '[]'::jsonb)
    from (select s.*, c.nome, c.avatar, c.card_id from public.agora_lens_answers s join public.agora_cards_visiveis c on c.user_id = s.user_id
           where s.lente_slug = p_lente and (not s.oculto_moderacao or s.user_id = v_eu or public.cc_eh_admin())
           order by s.created_at desc limit 60) r);
end;
$$;

create or replace function public.agora_caixa()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  return jsonb_build_object(
    'ressonancias', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select c.card_id, c.nome, c.avatar, c.lente, s.motivo, s.visto_em is null as novo, public.agora_mutuo(v_eu, s.de_id) as mutuo, s.created_at as criado_em
        from public.agora_ressonancias s join public.agora_cards_visiveis c on c.user_id = s.de_id where s.para_id = v_eu order by s.created_at desc limit 50) x),
    'fios', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select s.id, c.card_id, c.nome, c.avatar, c.lente, s.ancora, s.texto, s.status, s.visto_em is null and s.status = 'pendente' as novo, s.created_at as criado_em
        from public.agora_fios s join public.agora_cards_visiveis c on c.user_id = s.de_id
       where s.para_id = v_eu and s.status <> 'ignorado' order by s.created_at desc limit 50) x),
    'enviados', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select c.card_id, c.nome, c.avatar, c.lente, s.ancora, s.texto, case when s.status = 'aceito' then 'aceito' else 'enviado' end as status,
             s.status = 'aceito' and s.aceite_visto_em is null as novo, s.created_at as criado_em
        from public.agora_fios s join public.agora_cards_visiveis c on c.user_id = s.para_id where s.de_id = v_eu order by s.created_at desc limit 50) x),
    'indicacoes', (select coalesce(jsonb_agg(x order by x.criado_em desc), '[]'::jsonb) from (
      select c.card_id, c.nome, c.avatar, c.lente, s.tipo, s.titulo, s.nota, s.visto_em is null as novo, s.created_at as criado_em
        from public.agora_indicacoes s join public.agora_cards_visiveis c on c.user_id = s.de_id where s.para_id = v_eu order by s.created_at desc limit 50) x));
end;
$$;

/* ---------- 6. O próprio card ---------- */
create or replace function public.agora_salvar_card(p_dados jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_visivel boolean := coalesce((p_dados->>'is_visible')::boolean, false);
  d public.agora_profiles;
begin
  if not exists (select 1 from public.perfis_membros where user_id = v_eu and anamnese_ciclo_atual >= 1 and lente_atual is not null) then
    raise exception 'sem_anamnese' using errcode = 'P0001';
  end if;
  -- Só os campos do formulário são lidos: user_id, card_id e moderação nunca vêm do navegador.
  select * into d from jsonb_populate_record(null::public.agora_profiles, (
    select coalesce(jsonb_object_agg(e.k, case when jsonb_typeof(e.v) = 'string' and btrim(e.v #>> '{}') = '' then 'null'::jsonb else e.v end), '{}'::jsonb)
      from jsonb_each(p_dados) e(k, v)
     where e.k in ('area', 'profissao', 'formacao', 'cidade', 'uf', 'posso_ajudar', 'buscando', 'frase_tipo', 'frase', 'referencia_tipo', 'referencia',
       'aberturas', 'whatsapp', 'instagram', 'linkedin', 'whatsapp_nivel', 'instagram_nivel', 'linkedin_nivel')));
  insert into public.agora_profiles as a (user_id, is_visible, area, profissao, formacao, cidade, uf, posso_ajudar, buscando, frase_tipo, frase,
      referencia_tipo, referencia, aberturas, whatsapp, instagram, linkedin, whatsapp_nivel, instagram_nivel, linkedin_nivel, ativado_em)
  values (v_eu, v_visivel, d.area, d.profissao, d.formacao, d.cidade, d.uf, d.posso_ajudar, d.buscando, coalesce(d.frase_tipo, 'digerindo'), d.frase,
      d.referencia_tipo, d.referencia, coalesce(d.aberturas, '{}'), d.whatsapp, d.instagram, d.linkedin, coalesce(d.whatsapp_nivel, 'mutual_only'),
      coalesce(d.instagram_nivel, 'mutual_only'), coalesce(d.linkedin_nivel, 'mutual_only'), case when v_visivel then now() end)
  on conflict (user_id) do update set
    is_visible = excluded.is_visible, area = excluded.area, profissao = excluded.profissao, formacao = excluded.formacao, cidade = excluded.cidade,
    uf = excluded.uf, posso_ajudar = excluded.posso_ajudar, buscando = excluded.buscando, frase_tipo = excluded.frase_tipo, frase = excluded.frase,
    referencia_tipo = excluded.referencia_tipo, referencia = excluded.referencia, aberturas = excluded.aberturas, whatsapp = excluded.whatsapp,
    instagram = excluded.instagram, linkedin = excluded.linkedin, whatsapp_nivel = excluded.whatsapp_nivel, instagram_nivel = excluded.instagram_nivel,
    linkedin_nivel = excluded.linkedin_nivel, ativado_em = coalesce(a.ativado_em, excluded.ativado_em), updated_at = now();
  return public.agora_meu_card();
end;
$$;

-- Apaga da Ágora tudo o que é da pessoa: card, contatos, respostas e sinais enviados e recebidos.
create or replace function public.agora_apagar_card()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := auth.uid(); -- sem exigir turma: apagar os próprios dados vale sempre
begin
  if v_eu is null then
    raise exception 'Faça login.' using errcode = '42501';
  end if;
  delete from public.agora_ressonancias where v_eu in (de_id, para_id);
  delete from public.agora_fios where v_eu in (de_id, para_id);
  delete from public.agora_indicacoes where v_eu in (de_id, para_id);
  delete from public.agora_lens_answers where user_id = v_eu;
  delete from public.agora_profiles where user_id = v_eu;
end;
$$;

/* ---------- 7. Sinais ---------- */
-- p_motivo vazio desfaz o "Ressoou".
create or replace function public.agora_ressoar(p_card uuid, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_para uuid := public.agora_destino(v_eu, p_card);
begin
  if p_motivo is null then
    delete from public.agora_ressonancias where de_id = v_eu and para_id = v_para;
  else
    insert into public.agora_ressonancias (de_id, para_id, motivo) values (v_eu, v_para, p_motivo)
    on conflict (de_id, para_id) do update set motivo = excluded.motivo;
  end if;
  return jsonb_build_object('mutuo', public.agora_mutuo(v_eu, v_para));
end;
$$;

create or replace function public.agora_puxar_fio(p_card uuid, p_ancora text, p_texto text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_para uuid := public.agora_destino(v_eu, p_card);
  v_estado text;
begin
  perform pg_advisory_xact_lock(hashtextextended('agora_fio:' || least(v_eu, v_para) || greatest(v_eu, v_para), 0));
  v_estado := public.agora_fio_estado(v_eu, v_para);
  if v_estado <> 'nenhum' then
    return jsonb_build_object('ok', false, 'motivo', v_estado);
  end if;
  if (select count(*) from public.agora_fios where de_id = v_eu and created_at > now() - interval '1 day') >= 10 then
    return jsonb_build_object('ok', false, 'motivo', 'limite');
  end if;
  update public.agora_fios set status = 'ignorado', respondido_em = now() where status = 'pendente' and de_id = v_eu and para_id = v_para; -- venceu
  insert into public.agora_fios (de_id, para_id, ancora, texto) values (v_eu, v_para, p_ancora, btrim(p_texto));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.agora_responder_fio(p_fio uuid, p_aceitar boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  update public.agora_fios set status = case when p_aceitar then 'aceito' else 'ignorado' end, respondido_em = now(), visto_em = coalesce(visto_em, now())
   where id = p_fio and para_id = v_eu and status = 'pendente';
  return jsonb_build_object('ok', found);
end;
$$;

create or replace function public.agora_indicar(p_card uuid, p_tipo text, p_titulo text, p_nota text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_eu uuid := public.agora_eu();
  v_para uuid := public.agora_destino(v_eu, p_card);
begin
  if (select count(*) from public.agora_indicacoes where de_id = v_eu and created_at > now() - interval '1 day') >= 10
     or (select count(*) from public.agora_indicacoes where de_id = v_eu and para_id = v_para and created_at > now() - interval '7 days') >= 3 then
    return jsonb_build_object('ok', false, 'motivo', 'limite');
  end if;
  insert into public.agora_indicacoes (de_id, para_id, tipo, titulo, nota) values (v_eu, v_para, p_tipo, btrim(p_titulo), nullif(btrim(p_nota), ''));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.agora_marcar_lidos()
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  update public.agora_ressonancias set visto_em = now() where para_id = v_eu and visto_em is null;
  update public.agora_fios set visto_em = now() where para_id = v_eu and visto_em is null;
  update public.agora_fios set aceite_visto_em = now() where de_id = v_eu and status = 'aceito' and aceite_visto_em is null;
  update public.agora_indicacoes set visto_em = now() where para_id = v_eu and visto_em is null;
end;
$$;

-- Texto vazio apaga a resposta.
create or replace function public.agora_responder_lente(p_lente text, p_texto text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_eu uuid := public.agora_eu();
begin
  if nullif(btrim(p_texto), '') is null then
    delete from public.agora_lens_answers where user_id = v_eu and lente_slug = p_lente;
    return;
  end if;
  if not exists (select 1 from public.agora_cards_visiveis where user_id = v_eu) then
    raise exception 'card_inativo' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.agora_cards_visiveis where user_id = v_eu and lente = p_lente) then
    raise exception 'outra_lente' using errcode = 'P0001';
  end if;
  insert into public.agora_lens_answers (user_id, lente_slug, texto) values (v_eu, p_lente, btrim(p_texto))
  on conflict (user_id, lente_slug) do update set texto = excluded.texto, updated_at = now();
end;
$$;

/* ---------- 8. Admin ---------- */
create or replace function public.agora_exigir_admin()
returns void language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or not public.cc_eh_admin() then
    raise exception 'Só a administração.' using errcode = '42501';
  end if;
end;
$$;

-- p_tipo: 'card' (id = card_id) ou 'resposta' (id da resposta).
create or replace function public.agora_moderar(p_tipo text, p_id uuid, p_ocultar boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.agora_exigir_admin();
  if p_tipo = 'card' then
    update public.agora_profiles set oculto_moderacao = p_ocultar where card_id = p_id;
  elsif p_tipo = 'resposta' then
    update public.agora_lens_answers set oculto_moderacao = p_ocultar where id = p_id;
  else
    raise exception 'Tipo inválido.' using errcode = '22023';
  end if;
end;
$$;

-- Só números somados e o que está escrito nos cards ativos. Sem contatos, sem texto de fio e sem quem marcou quem.
create or replace function public.agora_radar()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform public.agora_exigir_admin();
  return jsonb_build_object(
    'kpis', jsonb_build_object(
      'cards_ativos', (select count(*) from public.agora_cards_visiveis),
      'aptos', (select count(*) from public.perfis_membros pm where pm.anamnese_ciclo_atual >= 1 and pm.lente_atual is not null and public.agora_tem_acesso(pm.user_id)),
      'ressonancias', (select count(*) from public.agora_ressonancias),
      'fios_enviados', (select count(*) from public.agora_fios),
      'fios_aceitos', (select count(*) from public.agora_fios where status = 'aceito'),
      'indicacoes', (select count(*) from public.agora_indicacoes)),
    'matriz', (select coalesce(jsonb_agg(jsonb_build_object('lente', m.lente, 'area', m.area, 'n', m.n)), '[]'::jsonb)
      from (select lente, coalesce(area, 'sem_area') area, count(*) n from public.agora_cards_visiveis group by 1, 2) m),
    'demandas', (select coalesce(jsonb_agg(jsonb_build_object('card_id', c.card_id, 'nome', c.nome, 'lente', c.lente, 'area', c.area, 'cidade', c.cidade, 'uf', c.uf,
        'buscando', c.buscando, 'posso_ajudar', c.posso_ajudar) order by c.created_at desc), '[]'::jsonb)
      from public.agora_cards_visiveis c where c.buscando is not null or c.posso_ajudar is not null),
    'cidades', (select coalesce(jsonb_agg(jsonb_build_object('cidade', x.cidade, 'uf', x.uf, 'n', x.n) order by x.n desc, x.cidade), '[]'::jsonb)
      from (select min(btrim(cidade)) cidade, uf, count(*) n from public.agora_cards_visiveis
             where 'minha_cidade' = any (aberturas) and (cidade is not null or uf is not null) group by lower(btrim(cidade)), uf) x),
    'ocultos', (select coalesce(jsonb_agg(jsonb_build_object('card_id', a.card_id, 'nome', coalesce(pm.nome, 'Membro'))), '[]'::jsonb)
      from public.agora_profiles a left join public.perfis_membros pm on pm.user_id = a.user_id where a.oculto_moderacao));
end;
$$;

/* ---------- 9. Permissões: por padrão o Postgres deixa todo mundo executar; aqui só o necessário ---------- */
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as assinatura, p.proname from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname like 'agora\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.assinatura);
    if f.proname in ('agora_mapa', 'agora_listar_cards', 'agora_abrir_card', 'agora_meu_card', 'agora_respostas', 'agora_caixa', 'agora_salvar_card',
      'agora_apagar_card', 'agora_ressoar', 'agora_puxar_fio', 'agora_responder_fio', 'agora_indicar', 'agora_marcar_lidos', 'agora_responder_lente',
      'agora_moderar', 'agora_radar') then
      execute format('grant execute on function %s to authenticated', f.assinatura);
    end if;
  end loop;
end $$;

commit;

-- Conferência (só leitura): 6 tabelas com RLS e nenhuma permissão direta para o navegador.
select c.relname as tabela, c.relrowsecurity as rls,
       has_table_privilege('authenticated', c.oid, 'select') as membro_le_direto,
       has_table_privilege('anon', c.oid, 'select') as visitante_le_direto
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'agora\_%' order by 1;
