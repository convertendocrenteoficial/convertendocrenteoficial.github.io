-- Desafios de Pensamento Crítico: acervo, atribuições, respostas, estatística agregada e 12 desafios iniciais.
-- Idempotente: pode rodar de novo sem duplicar nem sobrescrever o que o admin editou.
begin;

create table if not exists public.desafios_acervo (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  status text not null default 'rascunho' check (status in ('rascunho','aprovado','arquivado')),
  modo_entrega text not null default 'diario' check (modo_entrega in ('diario','semanal')),
  semana_ref text check (semana_ref is null or semana_ref ~ '^[0-9]{4}-W[0-9]{2}$'),
  categoria text not null check (categoria in ('mesma_regua','caca_falacia','armadilhas_intuicao','calibracao_certeza','dilemas_experimentos','fonte_checagem')),
  tipo text not null check (tipo in ('pegadinha','dilema','estimativa','duplo_padrao')),
  conceito_chave text not null,
  titulo_curto text not null,
  enunciado text not null,
  etapas jsonb not null default '[]'::jsonb,
  config_estimativa jsonb,
  revelacao jsonb not null,
  card_texto text not null check (char_length(card_texto) between 90 and 210),
  created_at timestamptz not null default now(),
  check ((tipo = 'estimativa') = (config_estimativa is not null))
);

create table if not exists public.desafios_atribuicoes (
  user_id uuid not null references auth.users(id) on delete cascade,
  data_ref date not null,
  desafio_id uuid not null references public.desafios_acervo(id),
  primary key (user_id, data_ref),
  unique (user_id, desafio_id)
);

create table if not exists public.desafios_respostas (
  user_id uuid not null references auth.users(id) on delete cascade,
  desafio_id uuid not null references public.desafios_acervo(id),
  resposta jsonb not null check (jsonb_typeof(resposta) = 'object' and pg_column_size(resposta) < 1000),
  created_at timestamptz not null default now(),
  primary key (user_id, desafio_id)
);
create index if not exists desafios_respostas_desafio_idx on public.desafios_respostas (desafio_id);

alter table public.desafios_acervo      enable row level security;
alter table public.desafios_atribuicoes enable row level security;
alter table public.desafios_respostas   enable row level security;
revoke all on public.desafios_acervo, public.desafios_atribuicoes, public.desafios_respostas from public, anon, authenticated;
grant select, insert, update, delete on public.desafios_acervo to authenticated;  -- as políticas limitam a escrita ao admin
grant select, insert, delete on public.desafios_atribuicoes, public.desafios_respostas to authenticated;
grant all on public.desafios_acervo, public.desafios_atribuicoes, public.desafios_respostas to service_role;

drop policy if exists cc_desafios_ler on public.desafios_acervo;
create policy cc_desafios_ler on public.desafios_acervo for select to authenticated
  using (public.cc_eh_admin() or (status = 'aprovado' and public.cc_tem_acesso_algum()));
drop policy if exists cc_desafios_admin on public.desafios_acervo;
create policy cc_desafios_admin on public.desafios_acervo for all to authenticated
  using (public.cc_eh_admin()) with check (public.cc_eh_admin());

drop policy if exists cc_atrib_ler on public.desafios_atribuicoes;
create policy cc_atrib_ler on public.desafios_atribuicoes for select to authenticated using (user_id = auth.uid());
drop policy if exists cc_atrib_criar on public.desafios_atribuicoes;
create policy cc_atrib_criar on public.desafios_atribuicoes for insert to authenticated
  with check (user_id = auth.uid()
    and data_ref = (now() at time zone 'America/Sao_Paulo')::date
    and exists (select 1 from public.desafios_acervo a where a.id = desafio_id and a.status = 'aprovado' and a.modo_entrega = 'diario'));
drop policy if exists cc_atrib_apagar on public.desafios_atribuicoes;
create policy cc_atrib_apagar on public.desafios_atribuicoes for delete to authenticated using (user_id = auth.uid());

drop policy if exists cc_resp_ler on public.desafios_respostas;
create policy cc_resp_ler on public.desafios_respostas for select to authenticated using (user_id = auth.uid());
drop policy if exists cc_resp_criar on public.desafios_respostas;
create policy cc_resp_criar on public.desafios_respostas for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.desafios_acervo a where a.id = desafio_id and a.status = 'aprovado'));
drop policy if exists cc_resp_apagar on public.desafios_respostas;
create policy cc_resp_apagar on public.desafios_respostas for delete to authenticated using (user_id = auth.uid());

-- Só números agregados, e só a partir de 5 respostas.
create or replace function public.obter_estatisticas_desafio(p_desafio uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_tipo text; v_total int; v_cfg jsonb;
begin
  if not (public.cc_eh_admin() or public.cc_tem_acesso_algum()) then raise exception 'permission denied'; end if;
  select tipo, config_estimativa into v_tipo, v_cfg from public.desafios_acervo where id = p_desafio and status = 'aprovado';
  if v_tipo is null then return jsonb_build_object('disponivel', false); end if;
  select count(*) into v_total from public.desafios_respostas where desafio_id = p_desafio;
  if v_total < 5 then return jsonb_build_object('disponivel', false); end if;
  if v_tipo = 'estimativa' then
    return (select jsonb_build_object('disponivel', true, 'total', v_total,
        'media', round(avg((resposta->>'valor')::numeric), 1),
        'pct_perto', round(100.0 * count(*) filter (where abs((resposta->>'valor')::numeric - (v_cfg->>'valor_real')::numeric) <= (v_cfg->>'tolerancia')::numeric) / v_total))
      from public.desafios_respostas where desafio_id = p_desafio and jsonb_typeof(resposta->'valor') = 'number');
  elsif v_tipo = 'duplo_padrao' then
    return (select jsonb_build_object('disponivel', true, 'total', v_total,
        'pct_mesma_regua', round(100.0 * count(*) filter (where resposta->'escolhas'->>0 = resposta->'escolhas'->>1) / v_total))
      from public.desafios_respostas where desafio_id = p_desafio);
  end if;
  return jsonb_build_object('disponivel', true, 'total', v_total, 'escolhas',
    (select jsonb_object_agg(e, round(100.0 * n / v_total)) from
      (select resposta->>'escolha' e, count(*) n from public.desafios_respostas
        where desafio_id = p_desafio and resposta->>'escolha' ~ '^[a-d]$' group by 1) x));
end $$;
revoke all on function public.obter_estatisticas_desafio(uuid) from public, anon;
grant execute on function public.obter_estatisticas_desafio(uuid) to authenticated;

-- 12 desafios iniciais. O semanal recebe a semana (ISO, horário de Brasília) em que o SQL rodar.

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('mr-relato-de-melhora','aprovado','diario',null,'mesma_regua','duplo_padrao','relato pessoal como evidência','Um relato basta?',
  'Duas cenas, uma de cada vez. Responda cada uma como se fosse a única.',
  '[{"rotulo": "Cena 1", "texto": "Uma pessoa conta que orou durante uma semana e a dor nas costas passou.", "opcoes": [{"id": "a", "texto": "Vale como prova de que funciona"}, {"id": "b", "texto": "Não basta: a melhora pode ter outra causa"}, {"id": "c", "texto": "Vale um pouco, mas eu precisaria comparar"}]}, {"rotulo": "Cena 2", "texto": "Uma pessoa conta que tomou um chá durante uma semana e a dor nas costas passou.", "opcoes": [{"id": "a", "texto": "Vale como prova de que funciona"}, {"id": "b", "texto": "Não basta: a melhora pode ter outra causa"}, {"id": "c", "texto": "Vale um pouco, mas eu precisaria comparar"}]}]'::jsonb,
  null,
  '{"conceito": "Mesma régua", "autor_ref": "Lord, Ross e Lepper (1979), assimilação enviesada", "fonte_url": null, "explicacao": "As duas cenas têm a mesma estrutura: antes, depois e um relato. Se o peso mudou, o que mudou foi a simpatia pela explicação."}'::jsonb,
  'Alguém melhorou depois de fazer algo em que acredita. Você aceitaria o mesmo relato se a crença fosse outra?')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('mr-print-acusacao','aprovado','diario',null,'mesma_regua','duplo_padrao','duplo padrão com acusação sem fonte','O print do outro lado',
  'Duas cenas, uma de cada vez.',
  '[{"rotulo": "Cena 1", "texto": "Chega um print, sem link, acusando de golpe uma figura pública que você já criticava.", "opcoes": [{"id": "a", "texto": "Já dá para concluir que fez"}, {"id": "b", "texto": "Falta saber a origem do print"}, {"id": "c", "texto": "Não faço ideia e não vou repassar"}]}, {"rotulo": "Cena 2", "texto": "Chega um print, sem link, acusando de golpe uma figura pública que você admira.", "opcoes": [{"id": "a", "texto": "Já dá para concluir que fez"}, {"id": "b", "texto": "Falta saber a origem do print"}, {"id": "c", "texto": "Não faço ideia e não vou repassar"}]}]'::jsonb,
  null,
  '{"conceito": "Duplo padrão", "autor_ref": "Lord, Ross e Lepper (1979)", "fonte_url": null, "explicacao": "A prova é idêntica nas duas cenas. Exigir origem só de uma delas é proteger um lado."}'::jsonb,
  'Um print sem link acusa alguém que você detesta. Outro, igual, acusa alguém que você admira. Qual deles você confere?')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('cf-depois-logo-por-causa','aprovado','diario',null,'caca_falacia','pegadinha','post hoc (depois disso, logo por causa disso)','Depois, então por causa?',
  '“Comecei a acordar às 5h e três meses depois fui promovido. Acordar cedo dá promoção.” Onde está o principal problema?',
  '[{"opcoes": [{"id": "a", "texto": "A frase não é clara"}, {"id": "b", "texto": "Um caso em sequência não basta para mostrar causa"}, {"id": "c", "texto": "O fato citado não tem nada a ver com trabalho"}]}]'::jsonb,
  null,
  '{"correta": "b", "conceito": "Suficiência e força inferencial", "autor_ref": "Falácia post hoc", "fonte_url": null, "explicacao": "Vir antes não é causar. Faltam comparação e outras explicações: desempenho, vaga aberta, tempo de casa."}'::jsonb,
  'Comecei a fazer uma coisa e depois a vida melhorou. Logo, foi ela. Quantas certezas suas passam por esse mesmo atalho?')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('cf-muita-gente-acredita','aprovado','diario',null,'caca_falacia','pegadinha','apelo à popularidade','Tanta gente não erra?',
  '“Milhões de pessoas usam esse método há décadas. Não pode estar errado.” Qual é a falha?',
  '[{"opcoes": [{"id": "a", "texto": "Popularidade não mostra que o método funciona"}, {"id": "b", "texto": "Décadas é pouco tempo"}, {"id": "c", "texto": "O número está necessariamente errado"}]}]'::jsonb,
  null,
  '{"correta": "a", "conceito": "Relevância", "autor_ref": "Apelo à popularidade", "fonte_url": null, "explicacao": "Quantas pessoas acreditam mede adesão, não acerto. A pergunta é o que o método faz quando comparado."}'::jsonb,
  'Milhões acreditam nisso há séculos, então não pode estar errado. Você aceitaria essa frase vinda de quem discorda de você?')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('ai-quatro-cartas','aprovado','diario',null,'armadilhas_intuicao','pegadinha','tarefa de seleção de Wason','As quatro cartas',
  'Cada carta tem letra de um lado e número do outro. Regra: “se há vogal de um lado, há número par do outro”. Na mesa: E, K, 4 e 7. Quais cartas você PRECISA virar para testar a regra?',
  '[{"opcoes": [{"id": "a", "texto": "Só a E"}, {"id": "b", "texto": "E e 4"}, {"id": "c", "texto": "E e 7"}, {"id": "d", "texto": "E, 4 e 7"}]}]'::jsonb,
  null,
  '{"correta": "c", "conceito": "Procurar o que derruba, não o que confirma", "autor_ref": "Peter Wason (1968)", "fonte_url": null, "explicacao": "A E pode esconder um ímpar e o 7 pode esconder uma vogal. O 4 não derruba a regra, seja qual for o outro lado."}'::jsonb,
  'Você testa uma ideia procurando o que confirma ou o que derruba? Quatro cartas bastam para descobrir. Quase todo mundo erra.')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('ai-teste-positivo','aprovado','diario',null,'armadilhas_intuicao','estimativa','negligência da taxa de base','O exame deu positivo',
  'Uma doença atinge 1 em cada 100 pessoas. O exame acerta 90% de quem tem e dá falso positivo em 9% de quem não tem. Deu positivo. Qual a chance de a pessoa ter a doença?',
  '[]'::jsonb,
  '{"min": 0, "max": 100, "passo": 1, "unidade": "%", "valor_real": 9, "tolerancia": 4}'::jsonb,
  '{"conceito": "Taxa de base", "autor_ref": "Kahneman e Tversky; Eddy (1982)", "fonte_url": null, "explicacao": "Em 1.000 pessoas, 10 têm a doença e 9 testam positivo; dos 990 sem ela, cerca de 89 também. São 9 em 98: perto de 9%."}'::jsonb,
  'Um exame que acerta 90% deu positivo. A chance de ser verdade está bem longe de 90%. Qual número você chutaria, sem calcular?')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('cc-evangelicos-censo','aprovado','diario',null,'calibracao_certeza','estimativa','proporção de evangélicos no Censo 2022','De cada 100',
  'No Censo 2022, de cada 100 brasileiros com 10 anos ou mais, quantos se declararam evangélicos?',
  '[]'::jsonb,
  '{"min": 0, "max": 100, "passo": 1, "unidade": "em cada 100", "valor_real": 26.9, "tolerancia": 3}'::jsonb,
  '{"conceito": "Impressão não é contagem", "autor_ref": "IBGE, Censo 2022 (resultados preliminares da amostra)", "fonte_url": "https://agenciadenoticias.ibge.gov.br/media/com_mediaibge/arquivos/3f1708b5d315aca50d5a7d8764469c45.pdf", "explicacao": "Foram 26,9%. Católicos, 56,7%; sem religião, 9,3%. A impressão costuma seguir o que aparece mais, não o que é contado."}'::jsonb,
  'De cada 100 brasileiros, quantos se declaram evangélicos? Diga o número antes de pesquisar e veja o quanto a impressão pesa.')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('cc-ate-onde-vai','aprovado','diario',null,'calibracao_certeza','pegadinha','possibilidade, frequência e garantia','Até onde o dado vai',
  'Uma pesquisa imaginária: em média, quem frequenta um grupo toda semana relata mais bem-estar. Qual frase esse dado sustenta?',
  '[{"opcoes": [{"id": "a", "texto": "Participar pode estar ligado a mais bem-estar, na média"}, {"id": "b", "texto": "Quem participa vive melhor do que quem não participa"}, {"id": "c", "texto": "Se você entrar em um grupo, vai se sentir melhor"}]}]'::jsonb,
  null,
  '{"correta": "a", "conceito": "Alcance da afirmação", "autor_ref": "Possibilidade, frequência e garantia", "fonte_url": null, "explicacao": "Média não vale para cada pessoa, e associação não diz o que causa o quê. As outras frases prometem mais do que o dado entrega."}'::jsonb,
  'Na média, quem participa relata mais bem-estar. Isso garante alguma coisa para você? Repare onde a frase estica o dado.')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('de-ultimato','aprovado','semanal',to_char(now() at time zone 'America/Sao_Paulo', 'IYYY-"W"IW'),'dilemas_experimentos','dilema','jogo do ultimato','R$ 100 na mesa',
  'Alguém divide R$ 100 e oferece R$ 10 a você, ficando com R$ 90. Se você recusar, os dois ficam sem nada. Não haverá outra rodada.',
  '[{"opcoes": [{"id": "a", "texto": "Aceito"}, {"id": "b", "texto": "Recuso"}]}]'::jsonb,
  null,
  '{"conceito": "Ganho próprio e justiça", "autor_ref": "Güth, Schmittberger e Schwarze (1982)", "fonte_url": null, "explicacao": "Não há gabarito. Cada escolha paga um preço.", "por_escolha": {"a": "Você priorizou o ganho: R$ 10 é mais que nada. O custo é premiar uma divisão que você talvez ache injusta.", "b": "Você priorizou a justiça. O custo é pagar do próprio bolso para o outro não sair ganhando."}}'::jsonb,
  'Oferecem a você R$ 10 de R$ 100. Se recusar, ninguém leva nada. Você aceita o pouco ou paga para punir o que acha injusto?')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('de-opiniao-nao-pedida','aprovado','diario',null,'dilemas_experimentos','dilema','franqueza e autonomia','Ela não perguntou',
  'Sua amiga, muito feliz, conta que vai colocar as economias num negócio que você acha ruim. Ela não pediu opinião.',
  '[{"opcoes": [{"id": "a", "texto": "Digo agora o que penso"}, {"id": "b", "texto": "Pergunto se ela quer ouvir um risco"}, {"id": "c", "texto": "Apoio e não opino"}]}]'::jsonb,
  null,
  '{"conceito": "Franqueza, cuidado e autonomia", "autor_ref": "Dilema construído para o app", "fonte_url": null, "explicacao": "Não há gabarito. Veja o que sua escolha protege e o que ela arrisca.", "por_escolha": {"a": "Protege o dinheiro dela e a sua franqueza. Arrisca soar como quem decide por ela.", "b": "Protege a escolha dela. Arrisca ouvir um não e ficar com a preocupação.", "c": "Protege o momento e o vínculo. Arrisca que ela descubra o risco tarde."}}'::jsonb,
  'Sua amiga está radiante com um plano que você acha ruim e não pediu opinião. Calar é respeito ou é deixar ela sozinha?')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('fc-voltaire','aprovado','diario',null,'fonte_checagem','pegadinha','citação atribuída a Voltaire','Quem disse isso?',
  '“Discordo do que você diz, mas defenderei até a morte o seu direito de dizê-lo.” De quem é essa redação?',
  '[{"opcoes": [{"id": "a", "texto": "De Voltaire, em uma carta"}, {"id": "b", "texto": "De Evelyn Beatrice Hall, resumindo a atitude dele"}, {"id": "c", "texto": "De John Stuart Mill"}]}]'::jsonb,
  null,
  '{"correta": "b", "conceito": "Atribuição falsa", "autor_ref": "Quote Investigator", "fonte_url": "https://quoteinvestigator.com/2015/06/01/defend-say/", "explicacao": "A redação aparece em 1906 no livro The Friends of Voltaire, de Hall, sob pseudônimo. Era um resumo, e virou citação."}'::jsonb,
  'Uma das frases mais citadas sobre liberdade de expressão costuma levar o nome errado. Você já repetiu uma citação sem conferir?')
on conflict (slug) do nothing;

insert into public.desafios_acervo (slug,status,modo_entrega,semana_ref,categoria,tipo,conceito_chave,titulo_curto,enunciado,etapas,config_estimativa,revelacao,card_texto)
values ('fc-leitura-lateral','aprovado','diario',null,'fonte_checagem','pegadinha','leitura lateral','Antes de ler tudo',
  'Um site que você não conhece publica um dado impressionante. Qual é o melhor primeiro passo?',
  '[{"opcoes": [{"id": "a", "texto": "Ler a página inteira com atenção"}, {"id": "b", "texto": "Ver se o site parece profissional"}, {"id": "c", "texto": "Abrir outra aba e pesquisar quem está por trás"}]}]'::jsonb,
  null,
  '{"correta": "c", "conceito": "Leitura lateral", "autor_ref": "Wineburg e McGrew, Stanford", "fonte_url": "https://news.stanford.edu/stories/2017/10/fact-checkers-outperform-historians-evaluating-online-information", "explicacao": "Checadores profissionais saem da página para investigar a fonte. Aparência e texto são controlados por quem publicou."}'::jsonb,
  'Um site desconhecido traz um número impressionante. Você lê até o fim ou sai da página para descobrir quem está falando?')
on conflict (slug) do nothing;

commit;

