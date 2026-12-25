-- Encerra os Momentos do Filósofo (fala dublada e Card Meme). Rodar DEPOIS de publicar o site sem o recurso.
-- Os áudios do balde "momentos-audio" e o próprio balde são apagados pelo painel (Storage), não por SQL.
begin;
drop policy if exists cc_momentos_audio_ler on storage.objects;
drop policy if exists cc_momentos_audio_apagar on storage.objects;
drop function if exists public.momento_reservar(uuid, integer, text, text, text, boolean);
drop function if exists public.momentos_apagar();
drop table if exists public.momentos_filosofo;
commit;
