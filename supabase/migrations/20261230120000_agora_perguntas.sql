-- Ágora: libera as 4 perguntas novas do card em frase_tipo.
-- Só amplia a lista de valores aceitos: nenhum dado, permissão ou RLS muda. Pode rodar mais de uma vez.
begin;

alter table public.agora_profiles drop constraint if exists agora_profiles_frase_tipo_check;
alter table public.agora_profiles add constraint agora_profiles_frase_tipo_check check (
  frase_tipo in ('digerindo', 'quase_nao_converso', 'horas_conversando', 'mudar_opiniao', 'pedem_conselho', 'quero_aprender'));

commit;
