-- Um emoji no fim do texto do card dos 12 desafios iniciais. As palavras não mudam.
-- Idempotente: só mexe no texto que ainda é o original.
begin;
update public.desafios_acervo set card_texto = card_texto || ' 🃏' where slug = 'ai-quatro-cartas' and card_texto = 'Você testa uma ideia procurando o que confirma ou o que derruba? Quatro cartas bastam para descobrir. Quase todo mundo erra.';
update public.desafios_acervo set card_texto = card_texto || ' 🧪' where slug = 'ai-teste-positivo' and card_texto = 'Um exame que acerta 90% deu positivo. A chance de ser verdade está bem longe de 90%. Qual número você chutaria, sem calcular?';
update public.desafios_acervo set card_texto = card_texto || ' 📏' where slug = 'cc-ate-onde-vai' and card_texto = 'Na média, quem participa relata mais bem-estar. Isso garante alguma coisa para você? Repare onde a frase estica o dado.';
update public.desafios_acervo set card_texto = card_texto || ' ⚖️' where slug = 'cc-evangelicos-censo' and card_texto = 'De cada 100 brasileiros, quantos se declaram evangélicos? Diga o número antes de pesquisar e veja o quanto a impressão pesa.';
update public.desafios_acervo set card_texto = card_texto || ' 🔗' where slug = 'cf-depois-logo-por-causa' and card_texto = 'Comecei a fazer uma coisa e depois a vida melhorou. Logo, foi ela. Quantas certezas suas passam por esse mesmo atalho?';
update public.desafios_acervo set card_texto = card_texto || ' 👥' where slug = 'cf-muita-gente-acredita' and card_texto = 'Milhões acreditam nisso há séculos, então não pode estar errado. Você aceitaria essa frase vinda de quem discorda de você?';
update public.desafios_acervo set card_texto = card_texto || ' 🤐' where slug = 'de-opiniao-nao-pedida' and card_texto = 'Sua amiga está radiante com um plano que você acha ruim e não pediu opinião. Calar é respeito ou é deixar ela sozinha?';
update public.desafios_acervo set card_texto = card_texto || ' 💸' where slug = 'de-ultimato' and card_texto = 'Oferecem a você R$ 10 de R$ 100. Se recusar, ninguém leva nada. Você aceita o pouco ou paga para punir o que acha injusto?';
update public.desafios_acervo set card_texto = card_texto || ' 🚪' where slug = 'fc-leitura-lateral' and card_texto = 'Um site desconhecido traz um número impressionante. Você lê até o fim ou sai da página para descobrir quem está falando?';
update public.desafios_acervo set card_texto = card_texto || ' 🏷️' where slug = 'fc-voltaire' and card_texto = 'Uma das frases mais citadas sobre liberdade de expressão costuma levar o nome errado. Você já repetiu uma citação sem conferir?';
update public.desafios_acervo set card_texto = card_texto || ' 🔍' where slug = 'mr-print-acusacao' and card_texto = 'Um print sem link acusa alguém que você detesta. Outro, igual, acusa alguém que você admira. Qual deles você confere?';
update public.desafios_acervo set card_texto = card_texto || ' 🔄' where slug = 'mr-relato-de-melhora' and card_texto = 'Alguém melhorou depois de fazer algo em que acredita. Você aceitaria o mesmo relato se a crença fosse outra?';
commit;
