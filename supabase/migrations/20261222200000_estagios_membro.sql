-- Estágios do membro: Raiz, Broto, Tronco e Copa · idempotente (pode rodar mais de uma vez)
-- Os mesmos em todas as turmas. Mostram o que a pessoa praticou: sem nota, sem ranking e sem contar Sementes.
--   Raiz    concluiu a Anamnese
--   Broto   salvou uma reflexão no Caderno e concluiu um debate
--   Tronco  fez os 6 passos do Cofre, uma microcalibração e investigou a contribuição de um colega no Mural
--   Copa    fez a reavaliação do fim do ciclo de 90 dias
-- Frutos: a partir da Copa, cada ciclo de 90 dias fechado com a reavaliação vale 1 (o primeiro vem junto com a Copa).
-- Só a própria pessoa vê os seus frutos; o Mural mostra apenas o estágio.
-- Cada estágio pede os anteriores, e ninguém volta para trás. perfis_membros.estagio = 'semente'
-- (valor antigo) quer dizer "ainda sem estágio": o app não mostra nada.
begin;

-- 1. O que a pessoa já fez (uso interno, sem acesso pelo app)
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

create or replace function public.cc_nivel_estagio(p jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when not (p->>'anamnese')::boolean then 0
    when not ((p->>'caderno')::boolean and (p->>'debate')::boolean) then 1
    when not ((p->>'cofre')::boolean and (p->>'micro')::boolean and (p->>'investigacao')::boolean) then 2
    when not (p->>'reavaliacao')::boolean then 3
    else 4 end;
$$;
revoke all on function public.cc_nivel_estagio(jsonb) from public, anon, authenticated;

-- 2. O app não escreve o estágio: só as funções daqui mudam a coluna.
create or replace function public.cc_perfis_estagio_guarda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.estagio := 'semente';
    else
      new.estagio := old.estagio;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.cc_perfis_estagio_guarda() from public, anon, authenticated;
drop trigger if exists cc_perfis_estagio_guarda on public.perfis_membros;
create trigger cc_perfis_estagio_guarda before insert or update on public.perfis_membros
  for each row execute function public.cc_perfis_estagio_guarda();

-- 3. O app chama ao abrir. Devolve o estágio de quem está logado e os passos já feitos.
-- p_zerar = true só depois de "Apagar tudo": recomeça a conta pelo que restou.
create or replace function public.meu_estagio(p_zerar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_nomes constant text[] := array['raiz', 'broto', 'tronco', 'copa'];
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
    v_nivel := greatest(v_nivel, coalesce(array_position(v_nomes, v_atual), 0));
  end if;
  update public.perfis_membros p set estagio = coalesce(v_nomes[v_nivel], 'semente')
   where p.user_id = v_uid and p.estagio is distinct from coalesce(v_nomes[v_nivel], 'semente');
  if v_nivel = 4 then
    select count(*) into v_frutos from public.ciclos_historico h where h.user_id = v_uid and h.numero_ciclo >= 2;
  end if;
  return jsonb_build_object('estagio', v_nomes[v_nivel], 'nivel', v_nivel, 'frutos', v_frutos, 'passos', v_passos);
end;
$$;
revoke all on function public.meu_estagio(boolean) from public, anon;
grant execute on function public.meu_estagio(boolean) to authenticated;

-- 4. Quem já está na turma começa no estágio certo.
update public.perfis_membros p
   set estagio = (array['raiz', 'broto', 'tronco', 'copa'])[public.cc_nivel_estagio(public.cc_passos_estagio(p.user_id))]
 where p.estagio = 'semente' and public.cc_nivel_estagio(public.cc_passos_estagio(p.user_id)) > 0;

commit;

-- Conferência: quantos membros em cada estágio ("semente" = ainda não fez a Anamnese).
select estagio, count(*) as membros from public.perfis_membros group by estagio order by estagio;
