-- Menu Comunidade (só admin): colocar uma pessoa em uma turma ou trocar a pessoa de turma.
-- Só cria uma função nova. Não muda tabelas, políticas nem dados. Pode rodar mais de uma vez.
--   p_de vazio     = colocar na turma p_para, já liberada
--   p_de preenchido = trocar: libera p_para e tira o vínculo com a turma p_de
begin;

create or replace function public.cc_admin_definir_turma(p_user_id uuid, p_para bigint, p_de bigint default null)
returns public.turma_membros
language plpgsql security definer set search_path = public as $$
declare
  v_antes public.turma_membros;
  v_row   public.turma_membros;
begin
  if not public.cc_eh_admin() then raise exception 'permission denied' using errcode = '42501'; end if;
  if not exists (select 1 from public.turmas where id = p_para and ativa) then
    raise exception 'Turma não encontrada.';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Pessoa não encontrada.';
  end if;
  if p_de is not null then
    if p_de = p_para then raise exception 'Escolha uma turma diferente da atual.'; end if;
    select * into v_antes from public.turma_membros where user_id = p_user_id and turma_id = p_de for update;
    if not found then raise exception 'A pessoa não está mais na turma de origem.'; end if;
  end if;

  insert into public.turma_membros as m (user_id, turma_id, status, nome, email, whatsapp, decidido_por, decidido_em)
  select p.id, p_para, 'aprovada', coalesce(v_antes.nome, p.nome), coalesce(p.email, v_antes.email),
         coalesce(v_antes.whatsapp, p.whatsapp), auth.uid(), now()
    from public.profiles p where p.id = p_user_id
  on conflict (user_id, turma_id) do update
     set status = 'aprovada', decidido_por = auth.uid(), decidido_em = now(), updated_at = now()
  returning * into v_row;

  if p_de is not null then
    delete from public.turma_membros where id = v_antes.id;
  end if;
  return v_row;
end $$;

revoke all on function public.cc_admin_definir_turma(uuid, bigint, bigint) from public, anon;
grant execute on function public.cc_admin_definir_turma(uuid, bigint, bigint) to authenticated;

commit;
