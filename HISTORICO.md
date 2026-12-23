# Histórico do site

O que mudou em cada envio, do mais novo pro mais antigo.

## 23/12/2026: Pular o tour leva à Anamnese (cache v72)

- No primeiro acesso (e em "Começar do zero", do admin), "Pular", × e Esc no meio do tour fechavam o guia e deixavam a pessoa na Biblioteca, sem abrir a Anamnese. Agora levam direto para ela.
- No último passo, "Explorar primeiro" continua deixando a Anamnese para depois, como "Fazer depois" dentro dela.
- Textos e banco não mudaram.
- Arquivos: js/tour-onboarding.js, js/conteudos-membros.js, js/meu-perfil.js, sw.js, HISTORICO.md.

## 23/12/2026: Músicas do tour e da Anamnese, e passagem entre blocos (cache v68)

- O tour do primeiro acesso (6 passos) ganha música de fundo em repetição, com botão de som ao lado do ×. É a mesma escolha do botão Som das outras páginas.
- A Anamnese ganha a própria música. Vindo do tour, a música dele volta de onde parou e some em cerca de 4 segundos, enquanto a nova entra.
- Entre os blocos da Anamnese, uma cortina mostra o número e o nome do próximo, com um som em ré; a música baixa nessa hora. Com "reduzir movimento" ligado no aparelho, fica só o som.
- As notas dos botões da Anamnese agora são ré, mi, sol e lá, para combinar com a música.
- Arquivos das músicas: assets/musicas/tour.mp3 e assets/musicas/anamnese.mp3. Sem eles, o tour fica em silêncio e a Anamnese toca a trilha acústica da v67.
- Arquivos: js/musica-fundo.js, js/tour-onboarding.js, js/anamnese-sons.js, js/anamnese.js, css/tour-onboarding.css, css/anamnese.css, sw.js, HISTORICO.md.

## 22/12/2026: Trilha da Anamnese mais acústica (cache v67)

- A trilha ambiente agora é de violão de nylon dedilhado, piano com feltro, contrabaixo pizzicato e kalimba, com no máximo 3 notas juntas e silêncio entre os motivos. Saíram os acordes contínuos e o filtro que lembravam sopro e sintetizador.
- Etapa 1: violão lento e piano espaçado. Etapa 2: entra o contrabaixo. Etapa 3: dedilhado mais rítmico e kalimba. Etapa 4: acordes abertos de violão e piano.
- Efeitos dos botões e controles, equalizador do botão Som, fades e pausa em segundo plano não mudaram.
- Arquivos: js/anamnese-sons.js, sw.js, docs/spec-anamnese-perfil.md, HISTORICO.md.

## 22/12/2026: Trilha de Maturação no Meu Perfil (cache v66)

- Barra tátil entre o filósofo e os quadrados, com os estágios que já existiam (Raiz, Broto, Tronco e Copa) e o fruto na ponta. A % mostra quanto falta para o próximo; rumo à Copa, ela conta os dias do ciclo.
- Tocar na barra abre o checklist, com botão para o primeiro passo que falta. Subir de estágio ou ganhar fruto abre uma celebração, uma vez por aparelho.
- Só admin: ?estagio=raiz|broto|tronco|copa|fruto e ?celebrar=broto|tronco|copa|fruto no endereço do Perfil, sem gravar nada.
- Banco não mudou. Se a função meu_estagio falhar, o Perfil usa o último estágio guardado.
- Arquivos: js/trilha-estagios.js, css/trilha-estagios.css, js/meu-perfil.js, js/icones-3d.js, js/modo-membro-novo.js, meu-perfil.html, sw.js, HISTORICO.md.

## 22/12/2026: Anamnese em ouro-âmbar, com som próprio (cache v65)

- Visual novo só da Anamnese: obsidiana com ouro-âmbar (índigo no Desafio de Calibração), palco flutuante, blocos 3D, balões-guia e bússola na abertura. O carmesim saiu da página.
- Uma pergunta por tela, na mesma ordem. Os itens 13 e 14 seguem inteiros, cada um na sua tela. Barra de 4 segmentos com check e faíscas quando a etapa fecha.
- js/anamnese-sons.js: trilha ambiente que muda a cada etapa e efeitos próprios, sem arquivos de áudio. Segue o botão Som. O fundo antigo saiu de js/sons.js.
- iPhone: "Começar" e "Fazer depois" sempre à vista, e a faixa "Modo membro novo" foi para baixo do cabeçalho (só nesta página).
- Banco, respostas gravadas, cálculo da Lente e textos das perguntas não mudaram. O CSS da Anamnese saiu de perfil.css e foi para css/anamnese.css.
- Arquivos: anamnese.html, css/anamnese.css, js/anamnese.js, js/anamnese-sons.js, js/sons.js, perfil.css, sw.js, README.md, docs/spec-anamnese-perfil.md, HISTORICO.md.

## 22/12/2026: Porcentagem da semana no quadrado Sementes (cache v64)

- Meu Perfil: o quadrado Sementes ganhou a bolinha de % e o contorno, como Ciclo, Selos e Protocolo. A conta é o que a pessoa ganhou na semana sobre o teto de 10, e a bolinha aparece mesmo em 0%.
- O número grande do quadrado agora é o da semana, com "de 10 · sem." embaixo. O saldo total continua na seção Sementes & Poder de Pauta.
- Tour do primeiro acesso: a frase sobre os quadrados acompanha a mudança.
- Arquivos: js/meu-perfil.js, js/tour-onboarding.js, sw.js, HISTORICO.md.

## 22/12/2026: Abertura do cartão "Seu estágio" (cache v63)

- Texto do vivek: "Os estágios mostram o que você já praticou e sua evolução até agora."
- Arquivos: js/meu-perfil.js, sw.js, HISTORICO.md.

## 22/12/2026: Estágios do membro e frutos (cache v62)

- O membro agora avança por quatro estágios, iguais em todas as turmas: Raiz, Broto, Tronco e Copa. Cada um acende com passos que já existiam no app, sem nota nem ranking, e ninguém volta para trás.
- Na Copa, cada ciclo de 90 dias fechado com a reavaliação gera um fruto. O número aparece só no Perfil da própria pessoa.
- Meu Perfil: cartão "Seu estágio" na aba da régua, e o nome do estágio ao lado da turma leva até ele. O Mural mostra o estágio do autor.
- A palavra "Semente" deixou de ser estágio: agora é só a turma (A Semente) e os pontos (Sementes).
- Banco: supabase/migrations/20261222200000_estagios_membro.sql (rodar no SQL Editor). Antes dela, o site funciona e só não mostra o estágio.
- Arquivos: js/perfil-dados.js, js/meu-perfil.js, js/mural.js, js/telemetria.js, js/modo-membro-novo.js, perfil.css, sw.js, docs/, HISTORICO.md.

## 22/12/2026: Nietzsche sem reação ao toque (cache v61)

- Saíram o toque, os gemidos, as 5 frases e o "Toque nele." no quadradinho do Nietzsche. Ele fica igual às outras 11 lentes.
- "Ouvir frase" continua, como em todas as lentes. As gravações seguem guardadas em assets/nietzsche/.
- Arquivos: js/meu-perfil.js, js/perfil-dados.js, sw.js, HISTORICO.md.

## 22/12/2026: Biblioteca em modo app e navegação alinhada (cache v60)

- Barra do app: Biblioteca, Régua, Cofre e Perfil, nesta ordem, nas mesmas colunas das abas Lente, Régua, Cofre e Conta do Meu Perfil. "Caderno" virou "Cofre": o Caderno de Fricção, com impressão e exportação, continua dentro da aba Cofre.
- Cada sala tem a sua cor na barra: Biblioteca esmeralda, Régua violeta, Cofre ciano e Perfil na cor da lente. As teclas Régua e Cofre do Meu Perfil usam a mesma cor.
- Biblioteca com a conta aberta: visual do Meu Perfil, barra de topo enxuta (O Fruto · Membros, selo Admin, som, bolinha da conta e menu com Sair) e retrato compacto com o saldo real de Sementes. Saem o convite vermelho, o rodapé público e a caixa com nome e Sair. Sem conta aberta, a página pública é a mesma de antes.
- Análises: seletor de turmas (turma nova entra sozinha), filtros Debate Temático e Clube do Livro, e o debate mais recente em destaque. Os guias saem daqui, mesmo os cadastrados como análise.
- Guias & Áudio: para todos os membros, com filtros pelas categorias cadastradas, busca a partir de 4 guias e o audiobook tocando no próprio card. Para um guia aparecer para todas as turmas, ele precisa ser cadastrado sem turma.
- Aprovações: aba só do admin, com o número de pedidos pendentes.
- Selo de Semente no debate: mostra quanto vale o próximo marco e vira "Concluído" depois do exercício.
- Leitor: botão "Voltar para Biblioteca" no lugar de "Fechar". Micro-sons nas abas, filtros e botões, sempre com o botão Som.
- Banco, migrations e RPCs não mudaram.
- Arquivos: css/biblioteca.css (novo), conteudos.html, js/conteudos-membros.js, js/gamificacao.js, js/meu-perfil.js, js/tour-onboarding.js, navegacao.js, style.css, membros.css, perfil.css, sw.js, HISTORICO.md.

## 22/12/2026: Correções do check-up geral (cache v59)

- Nome: o app nunca mais usa o começo do e-mail como nome. Vale o nome digitado no pedido de turma ou o do Google.
- Apagar dados: agora são dois botões no Meu Perfil, "Apagar só os dados sensíveis" e "Apagar tudo". O "Apagar tudo" também limpa o progresso guardado no aparelho, que antes voltava na visita seguinte.
- Progresso em qualquer aparelho: os marcos dos debates feitos em um celular aparecem no outro.
- Ciclo de 90 dias: a reavaliação abre no dia 90 pela mesma conta no Perfil, na Anamnese e no banco. A última semana da Cadência vai até o dia 90. Cada ciclo tem o seu Protocolo, e dá para examinar outra convicção sem perder o selo.
- Sementes: o quadrado mostra só o saldo, sem porcentagem do teto. Semente recebida de colega com a semana cheia entra na semana seguinte.
- Votação: a enquete no Avisos escolhe o tema do livro (toda a comunidade vota); as Sementes escolhem o debate temático, dentro do app. O Fruto e Perguntas agora mostram a semana certa: temático na terça às 19h; livro na quinta às 19h (numa quinta abre a enquete, 2 dias de votação e o guia; na seguinte começa o debate).
- Microcalibração: confiança de 50% a 100%, igual à Anamnese. Fontes citadas ao lado das afirmações (Pew 2025 e Koenig 2012).
- Textos: a aba Acervo do app virou Biblioteca; selo "Volta ao Espelho"; "gabarito" virou "referência"; promessas de checagem e de dados ajustadas em O Fruto, A proposta e Perguntas; Privacidade com a parte 12, "A sua jornada no app".
- Análise do Debate 3: a home e O Fruto dizem que ela é da turma da Semente (antes davam a entender que qualquer visitante lia), e o link da home abre direto nela.
- Semente de boas-vindas: todo membro aprovado em uma turma ganha 1 Semente, uma única vez, e já pode votar no próximo debate temático.
- Festa da Semente: animação 3D com som cada vez que o membro ganha Sementes. A semente cai, quica, brota e voa até "Perfil". Segue o botão Som e o "Reduzir movimento" do aparelho.
- Votação por turma: cada tema pertence a uma turma, só ela vê e só ela vota. Os Destaques da Mesa seguem a turma da análise. Com mais de uma turma, o cadastro de temas pergunta para qual delas é.
- Pedido de turma: confirmação de 18 anos ou mais.
- Banco: supabase/migrations/20261222120000_checkup.sql e 20261222180000_boas_vindas_e_turmas.sql (rodar no SQL Editor). O site funciona antes e depois dela.
- Arquivos: js/auth.js, js/anamnese.js, js/perfil-dados.js, js/meu-perfil.js, js/gamificacao.js, js/telemetria.js, js/leitor-percurso.js, js/conteudos-membros.js, js/tour-onboarding.js, js/semente-festa.js, js/ui-sons.js, js/modo-membro-novo.js, css/semente-festa.css, conteudos.html, meu-perfil.html, navegacao.js, conteudos.json, perfil.css, membros.css, index.html, o-fruto.html, proposta.html, perguntas.html, privacidade.html, sw.js, docs/, HISTORICO.md.

## 22/12/2026: Ver como membro novo, só para o administrador (PR G)

- Meu Perfil > Conta ganhou o cartão "Ver como membro novo", visível só para admin. Depois da confirmação, o app abre como no primeiro acesso de um membro já liberado na turma: tour, Anamnese, revelação da Lente, estreia do Perfil e tudo zerado.
- Nada é gravado de verdade: enquanto o modo está ligado, tudo o que é pessoal vai para uma cópia de ensaio guardada só nesta aba. Os dados do admin no banco e as preferências do aparelho não são lidos nem mudados. Conteúdos, pautas, destaques e Mural da turma continuam vindo do banco.
- A faixa "Modo membro novo" fica na tela com "Recomeçar" e "Sair". Sair, encerrar a sessão ou fechar o app descarta o ensaio.
- Tabela nova de dado compartilhado (igual para a turma toda) precisa entrar em COMPARTILHADAS, em js/modo-membro-novo.js; fora dali, ela aparece vazia no modo.
- Banco, migrations, RPC e RLS não mudaram. Cache do app atualizado (VERSAO v58).
- Arquivos: js/modo-membro-novo.js (novo), js/auth.js, js/meu-perfil.js, js/sons.js, style.css, perfil.css, sw.js, HISTORICO.md.

## 22/12/2026: Tour diz "cerca de 3 minutos"

- O último passo do tour de boas-vindas agora fala em 3 minutos, igual à página da Anamnese. Cache do app atualizado (VERSAO v57).
- Arquivos: js/tour-onboarding.js, sw.js, HISTORICO.md.

## 22/12/2026: Tour guiado do primeiro acesso e Selo de Verificado (PR F)

- Tour de boas-vindas (6 passos) para o membro que ainda não fez a Anamnese: apresenta Acervo, Caderno, Régua e Perfil com uma moldura de luz que desliza de um para o outro, e termina no botão que abre a Anamnese. Antes, o primeiro acesso caía direto na Anamnese. "Explorar primeiro", Pular, × e ESC deixam a pessoa no Acervo.
- Estreia do Perfil (4 passos) na primeira abertura depois da Anamnese, quando o vídeo da Lente fecha. Quem já tinha feito a Anamnese também vê uma vez.
- Selo de Verificado ao lado do nome no Meu Perfil, só para quem concluiu a Anamnese. Ao toque, explica o que é.
- Cada tour aparece uma vez por aparelho (fruto_tour_intro_v1 e fruto_tour_perfil_v1). Para rever: Meu Perfil > Conta > "Rever guia do aplicativo". Para testar: ?tour=intro e ?tour=perfil.
- Sons do próprio js/ui-sons.js, que obedecem ao botão Som. Com "reduzir movimento" ligado, nada anima.
- Banco, migrations, RPC e RLS não mudaram. Cache do app atualizado (VERSAO v56).
- Arquivos: js/tour-onboarding.js (novo), css/tour-onboarding.css (novo), js/meu-perfil.js, js/conteudos-membros.js, js/icones-3d.js, perfil.css, meu-perfil.html, conteudos.html, sw.js, HISTORICO.md.

## 22/12/2026: Meu Perfil tátil, de alto contraste e com progresso no contorno (PR E)

- Topo: ao tocar em Perfil, a saudação ("Boa noite, ...") parava escondida atrás da área segura do iPhone. Agora fica inteira na tela.
- Contraste: fundo mais escuro, cartões mais claros com borda e brilho, textos em branco e quase branco. Botões, aba ativa e cartões ganharam relevo 3D e afundam ao toque.
- Os 4 quadrados (Sementes, Ciclo, Selos, Protocolo) têm uma barrinha de progresso no contorno e uma pílula com a porcentagem. Cada um segue o seu critério; nada é somado. A mesma porcentagem aparece dentro de cada seção.
- Critérios à mão: "? Como ganhar" em lista, linha dos 90 dias na Cadência, condição e status em cada selo, legenda curta no Cofre.
- Próximo passo na cor da lente, com botão dourado. O Contraponto mostra o retrato do filósofo (arte que já existia); se a imagem falhar, entra um medalhão com as iniciais. O retrato aparece também no painel de resposta.
- Micro-sons táteis sintetizados na hora (sem arquivos), que obedecem ao botão Som e se calam enquanto a frase do filósofo toca.
- O filósofo do topo, os vídeos, o Card para Stories, a impressão do Caderno e o botão de apagar dados não mudaram. Banco, migrations, RPC e RLS não mudaram.
- Cache do app atualizado (VERSAO v55).
- Arquivos: perfil.css, js/meu-perfil.js, js/gamificacao.js, js/ui-sons.js (novo), js/sons.js, js/icones-3d.js, inter-800.woff2 (novo), meu-perfil.html, sw.js, HISTORICO.md.

## 22/12/2026: Meu Perfil com identidade própria, cor por lente e Faixa Bento (PR D)

- O Meu Perfil deixou o preto com carmesim e ganhou superfície própria em Ardósia/Obsidiana. Cada uma das 12 lentes tem a sua cor (cartão do topo, halo atrás do filósofo, aba ativa, botões e barra do app). Vermelho ficou só para erro e para a ação que apaga dados.
- Cores fixas por tipo de dado: Sementes em esmeralda, Ciclo em âmbar, Selos em violeta, Protocolo e prática em ciano. Ícones 3D próprios em SVG no topo, na Faixa Bento e nos selos conquistados.
- Topo compacto: no celular o filósofo fica ao lado do nome e da frase; ciclo, lente e som entraram no cabeçalho do cartão. As abas aparecem já na primeira tela.
- Faixa Bento com 4 atalhos (Sementes, Ciclo, Selos, Protocolo): cada um mostra o dado de agora e leva direto ao bloco certo. Nada é somado entre eles.
- Aba Lente: "Responder agora" abre o campo do Contraponto ali mesmo; regras das Sementes em "? Como ganhar"; Ponto forte e Hábito-foco lado a lado.
- Aba Régua: Cadência em uma linha de 12 cápsulas, Régua CC-MET mais fina, selos em grade com "Ver todos os selos (10)" e Expedições em carrossel no celular.
- O selo "Primeiro Debate · Da Possibilidade à Garantia" passou a se chamar "Primeiro Debate", para não confundir com a expedição de mesmo nome. As expedições ganharam numeração (1 de 4).
- A Cadência agora conta a partir do ciclo em curso (antes, num segundo ciclo, continuaria contando do primeiro).
- Rodapé do Perfil logado com uma linha só: Privacidade · Contato.
- Banco, migrations, RPC e RLS não mudaram. Cache do app atualizado (VERSAO v54).
- Arquivos: perfil.css, js/meu-perfil.js, js/gamificacao.js, js/perfil-dados.js, js/icones-3d.js (novo), meu-perfil.html, sw.js, HISTORICO.md.

## 21/12/2026: Jogo Sócrates × Trasímaco sai da página inicial

- A pedido do vivek, a seção do jogo Sócrates × Trasímaco saiu da home. A capa, as seções numeradas e a navegação ficaram como estavam.
- A seta "Role para explorar" da capa agora leva direto à seção 01.
- O arquivo jogo-socrates.js continua no repositório, mas nenhuma página o carrega.
- Cache do app atualizado (VERSAO v53).
- Arquivos: index.html, style.css, sw.js, HISTORICO.md.

## 20/12/2026: Meu Perfil em 4 abas, Palco da Lente e métricas visuais (PR B)

- Meu Perfil virou app: topo enxuto com saudação, turma, dia do ciclo e som; logo abaixo o Palco da Lente (filósofo vivo em fundo escuro com halo carmesim, nome, frase do card e os botões "Ouvir frase" e "Card para Stories"). No computador o palco fica em 2 colunas.
- Abas fixas no topo ao rolar: Lente, Régua, Cofre e Conta. Elas conversam com a barra do app (Caderno abre o Cofre, Régua abre a Régua, Perfil abre a Lente) sem recarregar a página.
- Régua: Cadência do Ciclo (12 semanas que acendem com prática real), Régua CC-MET com o marcador fantasma da entrada e a barra da última calibração, 3 indicadores de prática lidos do progresso dos debates, do Caderno e do Mural, e selos com critério explícito. Nada soma nota nem compara com ninguém.
- Anamnese mais imersiva: fio de progresso fino e elástico, troca de etapa com direção, toque tátil nos cards e passagem suave da montagem do dossiê para a revelação da Lente.
- No Acervo, o debate com leitor sincronizado mostra uma capa "Vídeo em 3 capítulos + análise" que abre direto o leitor, sem o player solto.
- Banco, migrations e RLS não mudaram. Cache do app atualizado (VERSAO v51).
- Arquivos: js/meu-perfil.js, perfil.css, navegacao.js, js/anamnese.js, js/leitor-percurso.js, js/conteudos-membros.js, membros.css, sw.js, HISTORICO.md.

## 20/12/2026: Leitor sincronizado com o vídeo e Percurso do Debate

- No leitor do Debate 03, uma faixa "Vídeo do debate" abre o vídeo com os 3 capítulos (Contexto e Régua, Checagens e Produtos, Espelho e Prática) e a nota de fontes do vídeo embaixo.
- Aos 3:53 o vídeo pausa com o aviso "Hora do teste real" enquanto o Exercício 7 não for destravado; dá para ir direto ao exercício ou assistir mesmo assim. Destravou a Devolutiva, o vídeo segue livre.
- Barra "Percurso do Debate" com 3 blocos que acendem conforme a pessoa conclui cada parte (guardado no aparelho, pronto para ir ao banco depois).
- No Mural da Turma: as 3 questões em aberto viram botões que começam uma contribuição, e quem termina a afirmação da Seção 7 ganha o botão "Levar minha afirmação para o Mural da Turma".
- O texto da análise continua fora do GitHub e o banco não mudou: o site só observa o documento. Molde para os próximos debates em docs/ponte-checkpoints.md.
- Cache do app atualizado (VERSAO v50).
- Arquivos: js/leitor-percurso.js (novo), js/conteudos-membros.js, js/mural.js, membros.css, conteudos.json, sw.js, docs/ponte-checkpoints.md (novo), HISTORICO.md.

## 20/12/2026: Visual escuro luminoso e Área de Membros com cara de app (PR A)

- Cores novas no site todo: fundo mais profundo, linhas translúcidas e um vermelho carmesim mais vivo. Os títulos passaram para a fonte Newsreader (guardada no próprio site); a Bodoni ficou só no jogo da home, no Card para Stories e na impressão do Caderno.
- Logado, Conteúdos e Meu Perfil viram app: no celular, uma barra fixa embaixo com Acervo, Caderno, Régua e Perfil; no computador, a mesma barra fica na lateral esquerda e o cabeçalho fica mais fino. A Anamnese abre sem o menu do site, para foco total. Deslogado, nada muda.
- Acervo com cards mais limpos e filtros em uma linha que desliza para o lado no celular. No leitor, a troca Modo Escuro/Papel ficou suave, e as reações do Mural respondem na hora.
- Menu de ícones, arraste lateral, aberturas animadas, olho da Privacidade e jogo continuam como estavam. Nenhum texto mudou.
- Cache do app atualizado (VERSAO v49).
- Arquivos: style.css, membros.css (novo), perfil.css, navegacao.js, conteudos.html, js/conteudos-membros.js, js/mural.js, sw.js, newsreader-*.woff2 (novos), fontes-licenca.txt, cabeçalho (preload e theme-color) de todas as páginas, HISTORICO.md.

## 20/12/2026: Feed da pupila mais sensível e mais nítido

- O feed dentro do olho na Privacidade agora anda 3 vezes mais a cada rolagem da página (dedo ou roda do mouse), então qualquer movimento já aparece.
- Os posts dentro da pupila ganharam um realce de nitidez leve, para as letras e avatares ficarem mais definidos enquanto rolam. Nenhum texto mudou.
- Cache do app atualizado (VERSAO v48).
- Arquivos: privacidade.html, sw.js, HISTORICO.md.

## 20/12/2026: Feed na pupila do olho rola junto com a página

- Na abertura da página Privacidade, o feed do celular refletido na pupila agora rola junto com a página: quando a pessoa desce com o dedo (celular) ou com a roda do mouse (PC), os posts sobem dentro do olho, sincronizados.
- Feito na própria foto do olho (mesmos posts, mesmo reflexo, em loop), então o olho, a profundidade 3D e o vermelho do toque continuam iguais. Nenhum texto mudou.
- Cache do app atualizado (VERSAO v47).
- Arquivos: privacidade.html, sw.js, HISTORICO.md.

## 20/12/2026: Cabeçalho do computador sem sobreposição

- No computador, o nome "Convertendo Crente" encolhia e ficava por cima de "Conteúdos", principalmente em telas grandes (1366 a 1920) e com a conta aberta; o botão do Instagram ficava oval e os espaços do menu, desiguais.
- Agora o logo nunca encolhe, o cabeçalho do computador tem largura própria (até 1280px) e os itens têm espaço fixo entre si.
- Em telas médias (760 a 1099px) com a conta aberta, o botão "Meu Perfil" sai do cabeçalho e continua no menu da bolinha da conta; de 980 a 1179px o primeiro nome ao lado da bolinha fica escondido.
- Celular sem nenhuma mudança. Nenhum texto mudou.
- Cache do app atualizado (VERSAO v46).
- Arquivos: style.css, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo do Popper 1 segundo mais curto

- Cortado o último segundo do vídeo do Karl Popper, a pedido do vivek, com um fade curtinho no som para não estalar.
- Cache do app atualizado (VERSAO v45).
- Arquivos: assets/popper/frase-card.mp4, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo novo do Karl Popper

- O vídeo do Popper ("▶ Ouvir a frase dele" e fim da anamnese) foi trocado pelo novo que o vivek mandou; o antigo foi apagado (mesmo arquivo, substituído).
- Cache do app atualizado (VERSAO v44).
- Arquivos: assets/popper/frase-card.mp4 + frase-card-capa.webp (substituídos), sw.js, HISTORICO.md.

## 20/12/2026: Nietzsche igual aos outros no quadradinho

- Nietzsche saiu do boneco grande e passou para o quadradinho vivo, igual aos outros 11: corpo inteiro saindo da moldura, respirando, piscando e girando em 3D.
- O toque continua: ao tocar nele, ele estremece, fecha os olhos, dá um dos 5 gemidos e fala uma das 5 frases gravadas pelo vivek, com a frase no balão.
- "▶ Ouvir a frase dele" e o vídeo do fim da anamnese seguem iguais.
- O boneco grande antigo continua no código (js/boneco-nietzsche.js) e volta com `boneco: true` na lente.
- Cache do app atualizado (VERSAO v43).
- Arquivos: js/boneco-nietzsche.js, js/meu-perfil.js, js/perfil-dados.js, perfil.css, sw.js, HISTORICO.md.

## 20/12/2026: Os 12 filósofos vivos no quadradinho

- O efeito do Popper agora vale para os outros 11: no card Companheiro de Mesa cada filósofo aparece de corpo inteiro saindo do quadradinho, respirando, piscando, mexendo a cabeça e girando de leve em 3D. Feito a partir das 11 artes de corpo inteiro enviadas pelo vivek, recortadas em camadas.
- Nietzsche continua com o boneco grande que reage ao toque e fala; as camadas dele já estão prontas caso o vivek prefira o quadradinho.
- Cada lente ganhou `quadro_vivo` e `quadro` (proporção, altura dos olhos e do pescoço) em js/perfil-dados.js.
- Cache do app atualizado (VERSAO v42).
- Arquivos: assets/<filósofo>/corpo.webp, cabeca.webp, palpebras.webp, fundo.webp (novos, 11 filósofos), js/meu-perfil.js, js/perfil-dados.js, perfil.css, sw.js, HISTORICO.md.

## 20/12/2026: Popper vivo no quadradinho (teste)

- Saiu o efeito do vídeo flutuando em 3D (PR 55): "▶ Ouvir a frase dele" do Popper voltou a abrir o vídeo como antes.
- No card Companheiro de Mesa, o retrato do Popper virou um boneco de corpo inteiro saindo do quadradinho: a cabeça passa da moldura, ele respira, pisca, mexe a cabeça e gira de leve em 3D, com sombra. Feito a partir da arte de corpo inteiro enviada pelo vivek (recortada em camadas).
- Para outro filósofo: camadas corpo/cabeca/palpebras/fundo.webp em assets/<slug>/ e `quadro_vivo` na lente.
- Cache do app atualizado (VERSAO v41).
- Arquivos: assets/popper/corpo.webp, cabeca.webp, palpebras.webp, fundo.webp (novos), js/meu-perfil.js, js/boneco-nietzsche.js, js/perfil-dados.js, perfil.css, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo do Popper sai da tela em 3D (teste)

- Só na lente Karl Popper: "▶ Ouvir a frase dele" não abre mais uma tela por cima. O vídeo nasce do retrato do card, salta em 3D (inclina, cresce e flutua) por cima da página e, ao terminar ou no ×, volta para dentro do retrato. No fim da anamnese acontece o mesmo, com "Sua Lente do Ciclo" em cima.
- Para estender a outro filósofo basta pôr `video_3d: true` na lente em js/perfil-dados.js.
- Cache do app atualizado (VERSAO v40).
- Arquivos: js/boneco-nietzsche.js, js/meu-perfil.js, js/perfil-dados.js, perfil.css, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo de David Hume na frase do card

- Card com lente David Hume: "▶ Ouvir a frase dele" abre o vídeo do vivek com som; no fim da anamnese o vídeo aparece em tela cheia. Mesmo tratamento dos outros.
- Cache do app atualizado (VERSAO v33).
- Arquivos: assets/hume/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo de Hannah Arendt na frase do card

- Card com lente Hannah Arendt: "▶ Ouvir a frase dele/dela" abre o vídeo do vivek com som; no fim da anamnese o vídeo aparece em tela cheia. Mesmo tratamento dos outros.
- Cache do app atualizado (VERSAO v34).
- Arquivos: assets/arendt/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo de Hipátia de Alexandria e Simone de Beauvoir na frase do card

- Card com lente Hipátia de Alexandria e Simone de Beauvoir: "▶ Ouvir a frase dele/dela" abre o vídeo do vivek com som; no fim da anamnese o vídeo aparece em tela cheia. Mesmo tratamento dos outros.
- Cache do app atualizado (VERSAO v35).
- Arquivos: assets/hipatia/frase-card.mp4 + frase-card-capa.webp, assets/beauvoir/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo de Baruch Spinoza na frase do card

- Card com lente Baruch Spinoza: "▶ Ouvir a frase dele/dela" abre o vídeo do vivek com som; no fim da anamnese o vídeo aparece em tela cheia. Mesmo tratamento dos outros.
- Cache do app atualizado (VERSAO v36).
- Arquivos: assets/spinoza/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo de Michel de Montaigne na frase do card

- Card com lente Michel de Montaigne: "▶ Ouvir a frase dele/dela" abre o vídeo do vivek com som; no fim da anamnese o vídeo aparece em tela cheia. Mesmo tratamento dos outros.
- Cache do app atualizado (VERSAO v37).
- Arquivos: assets/montaigne/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo de Charles Sanders Peirce na frase do card

- Card com lente Charles Sanders Peirce: "▶ Ouvir a frase dele/dela" abre o vídeo do vivek com som; no fim da anamnese o vídeo aparece em tela cheia. Mesmo tratamento dos outros.
- Cache do app atualizado (VERSAO v38).
- Arquivos: assets/peirce/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo de Karl Popper na frase do card

- Card com lente Karl Popper: "▶ Ouvir a frase dele/dela" abre o vídeo do vivek com som; no fim da anamnese o vídeo aparece em tela cheia. Mesmo tratamento dos outros.
- Cache do app atualizado (VERSAO v39).
- Arquivos: assets/popper/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo do Tomás de Aquino na frase do card

- Card com lente Tomás de Aquino: "▶ Ouvir a frase dele" abre o vídeo do vivek com som; fim da anamnese em Tomás de Aquino mostra o vídeo com "Ouvir Tomás de Aquino". Mesmo tratamento dos outros.
- Vídeo 720×1280 (1,8 MB) e capa em assets/tomas-de-aquino/.
- Cache do app atualizado (VERSAO v32).
- Arquivos: assets/tomas-de-aquino/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo do Sócrates na frase do card

- Card com lente Sócrates: "▶ Ouvir a frase dele" abre o vídeo do vivek com som; fim da anamnese em Sócrates mostra o vídeo com "Ouvir Sócrates". Mesmo tratamento do Nietzsche e do Aristóteles.
- Vídeo 720×1280 (3,0 MB) e capa frase-card-capa.webp em assets/socrates/.
- Cache do app atualizado (VERSAO v31).
- Arquivos: assets/socrates/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo do Aristóteles na frase do card

- Card "Companheiro de Mesa" com lente Aristóteles: botão "▶ Ouvir a frase dele" abre o vídeo que o vivek mandou, com som, igual ao do Nietzsche.
- Fim da anamnese caindo em Aristóteles: tela cheia com o vídeo e o botão "Ouvir Aristóteles".
- O vídeo agora vem da própria lente (campos video e video_capa em js/perfil-dados.js): para outro filósofo, basta pôr o vídeo em assets/<slug>/frase-card.mp4 (git add -f) e preencher os campos.
- Vídeo comprimido de 1080×1920 para 720×1280 (2,6 MB) e capa frase-card-capa.webp.
- Cache do app atualizado (VERSAO v30).
- Arquivos: assets/aristoteles/frase-card.mp4 + frase-card-capa.webp (novos), js/perfil-dados.js, js/boneco-nietzsche.js, js/meu-perfil.js, sw.js, HISTORICO.md.

## 20/12/2026: Vídeo do Nietzsche na frase do card

- "▶ Ouvir a frase dele" agora abre o vídeo que o vivek mandou (Nietzsche falando a frase do card), com som, por cima da página. Fecha no ×, tocando fora ou sozinho ao terminar.
- A tela cheia do fim da anamnese também passa a mostrar esse vídeo ("Ouvir Nietzsche" dá o play).
- Vídeo comprimido para 720×1280 (2,3 MB, assets/nietzsche/frase-card.mp4, com git add -f) e capa frase-card-capa.webp.
- Cache do app atualizado (VERSAO v29).
- Arquivos: js/boneco-nietzsche.js, js/meu-perfil.js, perfil.css, assets/nietzsche/frase-card.mp4 + frase-card-capa.webp, sw.js, HISTORICO.md.

## 20/12/2026: Nietzsche reage onde é tocado, e as gravações entram de verdade

- Correção: os áudios do vivek (gemidos e frases) não tinham subido, porque o .gitignore bloqueia *.mp3. Agora entram com git add -f em assets/nietzsche/.
- O som passa a tocar por um único player de mídia (toca mesmo com o iPhone no silencioso e emenda o gemido com a frase sem precisar de outro toque). A boca segue a curva de volume de cada gravação.
- Cada toque: gemido e depois uma das 5 frases, sempre.
- Reação conforme o lugar: cabeça (a cabeça sacode para trás), olho (ele fecha aquele olho e vira o rosto), corpo (o tronco encolhe), pé (as pernas sobem num pulinho; nova camada assets/nietzsche/pernas.webp). Tocar no fundo não faz nada.
- Cache do app atualizado (VERSAO v28).
- Arquivos: js/boneco-nietzsche.js, perfil.css, assets/nietzsche/ (mp3 + pernas.webp + corpo.webp), sw.js, HISTORICO.md.

## 20/12/2026: Prévia das 12 lentes para o admin

- Meu Perfil, card "Companheiro de Mesa": só na conta admin aparece "Modo de teste" com uma lista das 12 lentes. Escolher uma redesenha o card com aquela lente (retrato, frase, contraponto, e as falas do Nietzsche). É só uma prévia nesta aba: nada vai para o banco e a lente de verdade não muda. "Minha lente de verdade" volta ao normal.
- Cache do app atualizado (VERSAO v27).
- Arquivos: js/meu-perfil.js, perfil.css, sw.js, HISTORICO.md.
## 20/12/2026: Nietzsche em pé, animado, com a voz do vivek

- Meu Perfil, card "Companheiro de Mesa": quando a lente é Nietzsche, no lugar do retrato pequeno entra ele inteiro, em pé no salão gótico, animado em camadas (fundo, corpo, cabeça, queixo): respira, balança em 3D, olha para os lados, pisca, as velas tremem e o palco inclina seguindo o dedo.
- Ao toque: tranco de dor com clarão vermelho, um dos 5 gemidos gravados pelo vivek e uma das 5 frases na voz dele, sorteados sem repetir a anterior. A boca acompanha o volume da voz. A frase aparece no balão. Com "Som desligado", só o tranco e o balão.
- Embaixo dele, o botão "▶ Ouvir a frase dele" toca a frase do card na voz do vivek.
- Fim da anamnese caindo em Nietzsche: tela cheia "Sua Lente do Ciclo · Friedrich Nietzsche", ele surge e diz a frase do card (botão "Ouvir Nietzsche" se o navegador bloquear o som sem toque) e "Continuar para o meu perfil".
- Saiu a voz do aparelho (speechSynthesis) e o gemido sintetizado.
- Cache do app atualizado (VERSAO v26).
- Arquivos: js/boneco-nietzsche.js (novo), assets/nietzsche/ (novo: 4 camadas webp, 5 gemidos, 5 frases, frase do card), js/meu-perfil.js, js/perfil-dados.js, js/sons.js, perfil.css, sw.js, HISTORICO.md.

## 20/12/2026: Nietzsche geme e fala ao ser tocado

- Meu Perfil, card "Companheiro de Mesa": quando a lente é Nietzsche, tocar no retrato faz ele dar um gemido de dor (som sintetizado no aparelho, Web Audio, sem arquivo) e dizer uma de 5 falas, sorteada a cada toque e nunca a mesma duas vezes seguidas. A fala aparece num balão embaixo do retrato e é lida em voz alta pela voz em português do próprio aparelho. Com "Som desligado", só aparece o balão.
- As falas ficam em js/perfil-dados.js (campo falas da lente); outra lente pode ganhar falas do mesmo jeito.
- Cache do app atualizado (VERSAO v24).
- Arquivos: js/perfil-dados.js, js/meu-perfil.js, js/sons.js, perfil.css, sw.js, HISTORICO.md.

## 20/12/2026: Retratos das 12 lentes

- Os 12 retratos enviados pelo vivek entraram em assets/filosofos/ (webp 1200×1600). Aparecem no card "Companheiro de Mesa" (recorte no rosto) e no fundo do Card para Stories, no lugar do monograma.
- Cache do app atualizado (VERSAO v23).
- Arquivos: assets/filosofos/*.webp (12, novos), perfil.css, sw.js, HISTORICO.md.

## 20/12/2026: 12 Lentes Filosóficas, Contraponto de Treino e Card para Stories

- Meu Perfil: logo abaixo do topo aparece o card "Companheiro de Mesa · Ciclo 1", com a Lente do Ciclo (um de 12 pensadores), a frase da lente, "Por que esta lente apareceu no seu Ciclo" e "Seu Contraponto de Treino" (a pergunta de outro pensador, escolhida pelo ponto mais fraco da sua prática). A resposta ao contraponto vai para o Caderno de Fricção pelo botão "Responder no meu Caderno".
- A lente usa só hábitos (Bloco B), a prática do desafio (Bloco C, critérios separados), a habilidade-foco (Bloco D) e as microcalibrações. Nunca usa dados sensíveis. Sem nota, sem ranking.
- "Gerar card para Stories": imagem 1080×1920 feita no aparelho, com o nome da lente e a frase dela. Sem e-mail, Cofre, Caderno ou números. Compartilhar direto (quando o aparelho deixa) ou baixar a imagem. Enquanto não houver retratos em assets/filosofos/, entra um monograma em Bodoni Moda sobre degradê carmim.
- Anamnese: ao terminar, a lente é calculada e gravada, e o card aparece com animação no Meu Perfil.
- Mural: a pílula "Estágio · Lente" ao lado do nome, e o admin agora também pode apagar contribuições ("Apagar (moderação)").
- Privacidade: parte 09 explica a Lente e o card; parte 11 diz que a administração também pode apagar.
- Banco: migration 20261220160000_lentes_filosoficas.sql (colunas lente_slug e lente_atual, apagar do admin no Mural, autor_lente na listagem). Cache do app atualizado (VERSAO v22).
- Arquivos: js/perfil-dados.js, js/meu-perfil.js, js/card-stories.js (novo), js/anamnese.js, js/mural.js, conteudos.html, perfil.css, privacidade.html, sw.js, docs/spec-anamnese-perfil.md, supabase/migrations/20261220160000_lentes_filosoficas.sql, HISTORICO.md.

## 20/12/2026: Mural da Turma (Investigação Recíproca)

- Embaixo da análise, depois da Microcalibração, está o "Mural da Turma": perguntas e objeções só para quem é da mesma turma. Cada contribuição leva 1 marcação (Pergunta para pauta, Examinar premissa, Testar consequência ou Pedir fonte), e dá para "Investigar resposta" de um colega, em 1 nível.
- Reações Fricção, Expandiu, Pediu fonte e Boa objeção, sem números. O Mural segue a ordem de chegada, nunca a popularidade. O admin destaca como Pauta da Turma ou oculta.
- Meu Perfil: selos "Investigação Recíproca" e "Pauta da Turma", e o card "Minhas contribuições no Mural" com apagar. O botão de apagar dados também apaga o que é seu no Mural.
- Privacidade: a parte 11 agora descreve o Mural ativo.
- Banco: as tabelas do Mural já estavam aplicadas (migrations 20261220150000_mural_turma.sql e 20261220140000_seguranca_funcoes_trigger.sql). Cache do app atualizado (VERSAO v21).
- Arquivos: conteudos.html, js/mural.js (novo), js/conteudos-membros.js, js/perfil-dados.js, js/meu-perfil.js, perfil.css, privacidade.html, sw.js, docs/spec-anamnese-perfil.md, supabase/migrations/20261220150000_mural_turma.sql, supabase/migrations/20261220140000_seguranca_funcoes_trigger.sql, HISTORICO.md.

## 20/12/2026: Microcalibração semanal (60 segundos)

- Embaixo da análise do Debate 03 apareceu a faixa "Microcalibração · ~60s". São 3 passos rápidos (alcance de uma frase, régua CC-MET num argumento novo e a sua confiança de 0% a 100%) e depois vem uma devolutiva que explica o porquê de cada critério. Sem nota e sem soma.
- Meu Perfil: a Régua CC-MET compara, critério por critério, a entrada (anamnese) com a última calibração. O Espelho mostra a direção da calibração mais recente e há um selo novo, "1ª Calibração Semanal". O botão de apagar dados também apaga as calibrações.
- Privacidade: um parágrafo novo na parte 09 sobre as microcalibrações.
- Banco: tabela nova calibracoes (migration 20261220130000_calibracoes.sql). Cache do app atualizado (VERSAO v20).
- Arquivos: conteudos.html, js/conteudos-membros.js, js/perfil-dados.js, js/meu-perfil.js, perfil.css, privacidade.html, sw.js, docs/spec-anamnese-perfil.md, supabase/migrations/20261220130000_calibracoes.sql, HISTORICO.md.

## 20/12/2026: Caderno de Fricção, Modo Papel e privacidade da Área de Membros

- O botão "Registrar minha reflexão" das análises agora salva de verdade: o texto vai para o Caderno de Fricção do membro (no Supabase) e aparece "Salvo no seu Caderno de Fricção". Antes, o texto sumia ao fechar a análise.
- O leitor das análises e guias abre no escuro, mas agora dá para trocar para o "Modo Papel" (claro). O aparelho lembra a escolha.
- O texto de leitura longa ficou um pouco menos branco (#E6E1DA) para cansar menos a vista; os títulos continuam claros.
- Meu Perfil: novo card "Meu Caderno de Fricção", com as reflexões em linha do tempo, atalho para voltar ao debate, exportação em Markdown (.md) e "Imprimir / Salvar PDF". O botão de apagar dados agora apaga também o Caderno.
- Privacidade: parte 01 e 05 revisadas e partes novas 08 a 11 (conta, anamnese e dados sensíveis, Caderno, Mural da Turma). Texto aguardando aprovação.
- Banco: tabela nova caderno_friccao e limpeza das políticas duplicadas (migration 20261220120000_caderno_friccao.sql). Cache do app atualizado (VERSAO v19).
- Arquivos: conteudos.html, js/conteudos-membros.js, js/meu-perfil.js, perfil.css, style.css, privacidade.html, sw.js, docs/spec-anamnese-perfil.md, supabase/migrations/20261220120000_caderno_friccao.sql, HISTORICO.md.

## 20/12/2026: card da análise vira botão 3D

- Na página Conteúdos, cada card de análise e de guia agora tem relevo 3D (luz no topo, borda vermelha embaixo) e afunda ao ser tocado, mostrando que é um botão.
- Tocar em qualquer parte do card abre o conteúdo, igual a "Ler a análise". O vídeo dentro do card continua tocando ali mesmo, menor, como antes.
- Nenhum texto mudou. Cache do app atualizado (VERSAO v16).
- Arquivos: conteudos.html, js/conteudos-membros.js, sw.js, HISTORICO.md.

## 20/12/2026: Conteúdos em blocos por turma e análise sempre no modo escuro

- Aba Análises: as análises dos Debates Temáticos, do Clube do Livro e dos Guias de Leitura e Fricção agora aparecem juntas num bloco para cada turma (ex.: "Turma 1 — A Semente"). Os filtros por turma saíram; ficaram os filtros por tipo (Tudo, Debates Temáticos, Clube do Livro, Guias de Leitura e Fricção).
- Aba Guias de Leitura e Fricção: fica como bloco próprio das leituras de cerca de 40 minutos com audiobook; cada card mostra a duração e "com audiobook" quando tem áudio.
- Ao clicar em "Ler a análise", o conteúdo abre sempre no modo escuro (noturno).
- Textos novos de apresentação das duas abas (aguardando revisão).
- Cache do app atualizado (VERSAO v15).
- Arquivos: conteudos.html, js/conteudos-membros.js, sw.js, HISTORICO.md.

## 16/12/2026, 15h10: jogo Sócrates × Trasímaco no lugar da Auditoria Epistêmica

- Na página inicial, o jogo "Auditoria Epistêmica" saiu e entrou o jogo novo "Sócrates × Trasímaco", no mesmo lugar: logo depois da capa com a animação da cruz ("Ver a página no Instagram") e antes de "01 Por que a cruz invertida".
- O jogo veio do arquivo enviado (jogo-na-inicial.zip), com o título e o texto de apresentação dele como vieram. Só ficou de fora o número "02" em cima do título, porque o jogo agora vem antes da seção 01.
- O resto da página não mudou: textos, título e descrição da página, botões do WhatsApp e do envelope seguem iguais.
- Cache do app atualizado (VERSAO v10).
- Arquivos: index.html, jogo-socrates.js (novo), sw.js, HISTORICO.md.

## 16/12/2026, 14h40: jogo da Auditoria Epistêmica de volta à página inicial

- O jogo "Auditoria Epistêmica" voltou para a página inicial, no mesmo lugar de antes: logo depois da capa com a animação da cruz ("Ver a página no Instagram") e antes de "01 Por que a cruz invertida".
- Nenhum texto do site mudou. O título e a descrição da página (os que aparecem no Google e na prévia do link) continuam "Convertendo Crente" e "Fé sem questionamento não é fé, é condicionamento." Os botões do WhatsApp e do envelope seguem iguais.
- Cache do app atualizado (VERSAO v9).
- Arquivos: index.html, sw.js, HISTORICO.md.

## 16/12/2026, 3h25: jogo da Auditoria Epistêmica retirado da página inicial

- O jogo "Auditoria Epistêmica" saiu da página inicial. Ela voltou a ser como era antes dele: capa com a animação da cruz, "01 Por que a cruz invertida", "02 Por onde seguir" e "Do post pra conversa".
- Também voltaram o título e a descrição originais da página (os que aparecem no Google e na prévia do link): "Convertendo Crente" e "Fé sem questionamento não é fé, é condicionamento."
- O jogo ficava todo dentro do index.html, sem arquivos próprios. Ele continua guardado no histórico do repositório (envio df766ea) e pode voltar quando quiser.
- Cache do app atualizado (VERSAO v8).
- Arquivos: index.html, sw.js, HISTORICO.md.

## 16/12/2026, 3h20: jogo da Auditoria Epistêmica logo abaixo da cruz

- Na página inicial, o jogo "Auditoria Epistêmica" saiu do topo e agora fica logo abaixo da capa com a animação da cruz, depois de "Ver a página no Instagram" e antes de "01 Por que a cruz invertida". Assim a cruz volta a abrir o site e o jogo é a próxima parada de quem desce a página.
- Nenhum texto mudou. O cronômetro do jogo só corre quando ele aparece na tela, então ficar mais abaixo não atrapalha a medição.
- Cache do app atualizado (VERSAO v7).
- Arquivos: index.html, sw.js, HISTORICO.md.

## 16/12/2026, 3h15: botões do WhatsApp e do envelope só na página inicial

- Os dois botões flutuantes (WhatsApp e envelope da caixa de mensagem) agora aparecem só na página inicial. Nas outras páginas eles não aparecem mais.
- Arquivos: navegacao.js, HISTORICO.md.

## 16/12/2026, 3h10: WhatsApp e envelope flutuando juntos

- Os dois botões (WhatsApp e envelope) agora flutuam juntos, no mesmo ritmo, e um pouco mais (sobem 8px em vez de 5px), pra ficar mais visível. Com "reduzir movimento" ligado no celular, continuam parados.
- Arquivos: style.css, HISTORICO.md.

## 16/12/2026, 3h05: caixa de mensagem por e-mail

- Em todas as páginas (menos a da análise do debate) aparece um botão vermelho 3D com um envelope, logo acima do botão do WhatsApp. Ele abre a caixa "Mande uma mensagem", com nome, contato e mensagem. A mensagem chega no e-mail da página pelo Web3Forms, sem a pessoa precisar abrir o WhatsApp ou o e-mail dela.
- O botão do WhatsApp ficou um pouco menor (48px). Os dois flutuam de leve, um alternado com o outro.
- Privacidade: nova seção 07, "A caixa de mensagem", explicando o uso desses dados.
- Correção: na página inicial, no computador, o botão do WhatsApp ficava mais alto do que devia.
- Arquivos: navegacao.js, style.css, privacidade.html, HISTORICO.md.

## 16/12/2026, 2h50: botão do WhatsApp flutuando

- O botão 3D do WhatsApp agora flutua de leve: sobe e desce devagar, sem parar. Quem ativou "reduzir movimento" no celular vê o botão parado.
- Arquivos: style.css, HISTORICO.md.

## 16/12/2026, 2h45: botão do WhatsApp em 3D

- O botão verde do WhatsApp virou uma esfera 3D brilhante: luz em cima, reflexo, sombra embaixo e um brilho verde suave em volta. O ícone branco ganhou relevo. Mesmo lugar, mesmo tamanho e mesmo número.
- Arquivos: style.css, HISTORICO.md.

## 16/12/2026, 2h40: link que abre o guia de instalação no iPhone

- O endereço https://convertendocrente.com.br/?instalar abre a página inicial e, no iPhone, já mostra sozinho o guia "Instalar no iPhone". Em outros aparelhos, ou se o app já estiver instalado, abre o site normal.
- Arquivos: index.html, HISTORICO.md.

## 16/12/2026, 2h25: site mais fluido no celular

- Arrastar o dedo para o lado na animação: a página agora acompanha o dedo de leve. Só troca de página se o arraste passar de 22% da largura da tela ou for um movimento rápido e firme; se soltar antes, ela volta para o lugar. Arrastar para cima ou para baixo continua só rolando a página.
- A troca de página (pelo arraste, pelo menu ou pela barra do app) usa uma curva mais suave e curta, o cabeçalho fica parado e o pontinho vermelho do menu desliza da aba anterior até a nova.
- O arraste não troca de página quando começa em controles deslizantes, áreas que rolam para o lado ou elementos marcados com data-no-swipe.
- Toque mais rápido: sem atraso de clique, sem o quadrado cinza do navegador e com um leve "afundar" ao tocar nos botões, cards, perguntas e links do rodapé e da barra do app.
- A barra de baixo e a barra do app não usam mais desfoque por trás (pesava na rolagem); o fundo ficou um pouco mais opaco para manter o visual.
- O botão do WhatsApp agora sobe e desce com uma animação mais leve, e no app instalado não desce mais por cima da barra de baixo ao rolar.
- No app instalado, puxar a página no topo não estica nem recarrega sem querer. Nada vaza para o lado em telas estreitas.
- Arquivos: navegacao.js, style.css, index.html, sw.js, HISTORICO.md.

## 16/12/2026, 2h00: ícone do app mais vivo

- O ícone do app (a cruz 3D) ficou mais claro e com cores mais vivas: o vermelho do disco está mais intenso e há um brilho vermelho suave em volta, pra destacar na tela do celular. A imagem é a mesma, com o mesmo 3D.
- Arquivos: icon-192.png, icon-512.png, apple-touch-icon.png, sw.js, HISTORICO.md.

## 16/12/2026, 1h55: botão do WhatsApp

- Em todas as páginas aparece um botão verde redondo do WhatsApp no canto de baixo, à direita. Tocar nele abre a conversa com o número +55 61 99398-4088.
- No celular, ele fica logo acima da barra de baixo e desce quando a barra some na rolagem. No computador, fica no canto da tela.
- Ainda não entrou na página da análise do debate, que tem layout próprio.
- Arquivos: navegacao.js, style.css, HISTORICO.md.
## 16/12/2026, 1h50: app com o nome Convertendo

- O app instalado agora se chama "Convertendo" (antes era "O Fruto"), tanto no iPhone quanto no Android.
- Arquivos: manifest.json, sw.js, index.html, o-fruto.html, conteudos.html, proposta.html, entrar.html, perguntas.html, privacidade.html, instagram.html, 404.html, analise-debate-03-a-mesma-regua.html, HISTORICO.md.

## 16/12/2026, 1h25: ícone do app com a cruz 3D

- O ícone do app (celular e computador) agora é a cruz 3D do site, a mesma imagem que aparece no fim da animação de abertura da página inicial (logo-final.webp), sobre o fundo azul-escuro do app. Saiu a maçã.
- O ícone em SVG (icon.svg) foi retirado, porque a cruz 3D é uma imagem e não dá pra desenhar igual em SVG.
- Arquivos: icon-192.png, icon-512.png, apple-touch-icon.png, manifest.json, sw.js, HISTORICO.md (removido: icon.svg).

## 16/12/2026, 1h15: site instalável como app (O Fruto)

- O site agora pode ser instalado como app no celular (iPhone e Android) e no computador. O app se chama "O Fruto" e abre sem a barra do navegador.
- Ícone novo do app: maçã mordida em carmesim, folha branca e um aro fino azul-aço, sobre fundo azul-escuro (icon-192.png, icon-512.png, apple-touch-icon.png e icon.svg).
- Página inicial: botão discreto "Instalar App" no rodapé. No Android/Chrome, instala com um toque. No iPhone, abre um guia de 2 passos (Compartilhar → "Adicionar à Tela de Início"). Quando o site já está aberto como app, o botão some.
- Página inicial aberta pelo app: aparece uma barra fixa embaixo com Conteúdos, Perguntas e Como entrar (no lugar do botão "Conhecer a comunidade", pra não ter duas barras).
- Atualizações do site continuam aparecendo na hora: as páginas sempre vêm da internet primeiro. Sem internet, as páginas já visitadas abrem mesmo assim. Vídeos e áudios não passam pelo cache.
- No iPhone instalado, o topo do site desce o suficiente pra não ficar embaixo do relógio e da bateria.
- Limpeza: saíram dois arquivos grandes de Python (.whl, ~79 MB) que tinham sido enviados por engano. Não fazem parte do site.
- Arquivos: manifest.json, sw.js, icon-192.png, icon-512.png, icon.svg, apple-touch-icon.png, navegacao.js, style.css, index.html, o-fruto.html, conteudos.html, proposta.html, entrar.html, perguntas.html, privacidade.html, instagram.html, 404.html, analise-debate-03-a-mesma-regua.html, HISTORICO.md (removidos: numpy-….whl e opencv_python_headless-….whl).

## 16/12/2026, 0h15: a água sai de onde a pessoa toca

- A proposta: o jato de água agora sai do ponto exato onde a pessoa tocou ou clicou e vai até a muda. Vale tocar em qualquer parte da área da animação, não só em cima da planta. Tocando bem perto da muda, o jato é mais curto e chega mais rápido.
- O som, o splash e o crescimento da muda continuam iguais.
- Arquivos: index.html, o-fruto.html, conteudos.html, proposta.html, privacidade.html, instagram.html (código compartilhado da animação), HISTORICO.md.

## 15/12/2026, 23h50: som do olho mais alto e água jogada na muda

- Privacidade: o som do vídeo de abertura do olho ficou mais alto (estava bem abaixo dos outros sons do site). Só o som mudou. A imagem do vídeo é a mesma, e o som do toque no olho não mudou.
- A proposta: tocar na muda agora joga água nela. Um jato vem de um dos lados (alternando a cada toque), faz um arco no ar, bate na muda e espirra pelas folhas. A muda continua crescendo um pouco a cada toque.
- Som novo pra água (proposta-agua.mp3): jato no ar, splash na hora em que a água bate e gotas pingando das folhas. O volume ficou equilibrado com os outros sons de toque (o anterior estava bem mais alto).
- A proposta: saiu o ponto vermelho brilhante e a mancha vermelha escura na base do caule da muda (imagem final da abertura).
- Arquivos: olho-abertura.mp4, proposta-agua.mp3, proposta-final.webp, index.html, o-fruto.html, conteudos.html, proposta.html, privacidade.html, instagram.html (código compartilhado da animação), HISTORICO.md.

## 15/12/2026, 23h05: site mais enxuto e direto

- Página inicial: no celular, os cards "Por onde seguir" viraram linhas mais curtas (ícone ao lado do texto) e o card inteiro é clicável. A home ficou cerca de 770px mais curta no celular.
- Página inicial: o topo ficou com um parágrafo só. A frase "A página questiona dogma…" foi pro card "Os posts". "Conhecer a comunidade" não se repete mais: o card diz "Conhecer o Fruto" e a faixa vermelha do fim leva a "Quero entrar".
- Textos dos cards encurtados (Fruto, Conteúdos e A marca).
- A semana (segunda, terça e quarta) fica completa só na página Fruto. Em A proposta e no card "Quero debater", entrou uma linha curta com o link "Ver como é a semana".
- Como entrar: no computador, o botão "Preencher o formulário" aparece também logo depois das regras.
- Rótulos: "Começar pelo Avisos" virou "Ver como entrar no Avisos", e "Ver as regras" (em Fruto) virou "Ver as regras de honestidade".
- Celular: nomes do menu um pouco maiores e mais claros, menos espaço vazio entre as seções, links dentro do texto e do rodapé com área de toque maior, e a barra de baixo some enquanto a pessoa rola pra baixo e volta quando ela rola pra cima.
- Arquivos: index.html, o-fruto.html, proposta.html, entrar.html, style.css, navegacao.js, HISTORICO.md.

## 15/12/2026, 22h45: Instagram direto no perfil, em destaque no fim do menu

- O ícone do Instagram virou o último do menu do celular, depois de Privacidade, num círculo vermelho de destaque. Tocar nele abre direto o perfil @convertendocrente no Instagram.
- A página com a animação do Instagram (instagram.html) saiu do menu, do rodapé e do sitemap.xml. O arquivo continua no repositório, mas ninguém chega mais nele pelo site.
- No computador, o Instagram virou um ícone redondo vermelho no fim do menu, depois de "Como entrar". O link do rodapé também abre o perfil.
- Arquivos: index.html, o-fruto.html, conteudos.html, proposta.html, entrar.html, perguntas.html, privacidade.html, instagram.html, 404.html, style.css, sitemap.xml, README.md, HISTORICO.md.

## 15/12/2026, 22h20: navegação mais clara e novidades à vista

- Página inicial: logo abaixo da frase principal aparece a análise mais recente, com o selo "Novo" (ou "Mais recente", depois de 14 dias). Ela sai sozinha do conteudos.json.
- Análise nova ganha o selo "Novo" no card de Conteúdos e um pontinho vermelho no ícone Conteúdos do menu, por 14 dias. Nesse período, o botão de baixo da página Conteúdos vira "Ler a análise nova".
- Menu do celular em nova ordem: Início, Conteúdos, Fruto, Como entrar, A proposta, Perguntas, Instagram, Privacidade. O Instagram agora abre a página do site em todas as páginas. O degradê da faixa só aparece do lado em que ainda há ícones, e uma setinha mostra que dá pra arrastar.
- Menu do computador: ganhou Instagram, e "Entrar" virou "Como entrar", igual ao celular e ao rodapé. Os nomes não quebram mais em duas linhas em telas médias.
- No celular, as animações do topo ficaram um pouco menores pra o título da página aparecer na primeira tela. No computador nada mudou.
- No card da marca, o link virou "Ver lançamentos na comunidade".
- Arrastar o dedo em cima da animação só troca de página com um arraste mais longo e bem de lado, pra não trocar sem querer.
- O código do menu, que se repetia em cada página, foi pro arquivo navegacao.js.
- Saiu o arquivo "index 2.html" (cópia antiga da página inicial). A página Instagram entrou no sitemap.xml.
- Arquivos: index.html, o-fruto.html, conteudos.html, proposta.html, entrar.html, perguntas.html, privacidade.html, instagram.html, 404.html, style.css, navegacao.js (novo), sitemap.xml, README.md, HISTORICO.md. Apagado: index 2.html.

## 15/12/2026, 21h30: página Instagram com o homem que cospe ícones

- Página nova, Instagram (instagram.html). No menu, o Instagram agora abre essa página em vez de ir direto para o perfil. Lá tem o botão "Abrir o Instagram" e a barra de baixo também leva ao perfil.
- Abertura: um homem chega perto, enche as bochechas e cospe ícones do Instagram. No fim fica parado em 3D com profundidade (cabeça arredondada e ícones mais perto da tela), com faíscas laranja flutuando.
- Tocar nele: os ícones voltam para dentro da boca, ele engole (com som de engolir), arrota (com som e um tranco na cabeça) e fica girando na frente dele uma moeda com o símbolo do Instagram de um lado e a cruz do site do outro. Tocar de novo: ele cospe os ícones outra vez, com faíscas.
- Arquivos: as 9 páginas .html (inclui a nova instagram.html), style.css, sitemap.xml, instagram-abertura.mp4, instagram-abertura-inicio.webp, instagram-final.webp, instagram-profundidade.png, instagram-quadros-1.jpg, instagram-quadros-2.jpg, instagram-quadros-3.jpg, instagram-cospe.mp3, instagram-engole.mp3, instagram-arroto.mp3, HISTORICO.md.

## 15/12/2026, 20h50: cabeças com corda na página Perguntas

- A página Perguntas ganhou abertura: duas cabeças de perfil ligadas por uma corda. O vídeo toca inteiro: a corda embolada da cabeça da esquerda vai se organizando em espiral, igual à da direita. A cena inclina em 3D com o mouse e o celular.
- Depois do vídeo, tocar na cabeça da esquerda embola mais a corda (o vídeo volta para trás um pedaço, com som de corda se embolando). Tocar na cabeça da direita desembola (o vídeo anda para a frente, com som de corda girando). O celular vibra a cada toque. Em uns 10 toques vai de toda organizada a toda embolada, e volta. No limite, a cena só dá uma tremida.
- Se o celular não deixar o vídeo tocar sozinho, a cena aparece no fim, já organizada, e os toques funcionam do mesmo jeito. "Ver com som" recomeça o vídeo.
- Arquivos: as 8 páginas .html, style.css, perguntas-abertura.mp4, perguntas-inicio.webp, perguntas-quadros-1.jpg, perguntas-quadros-2.jpg, perguntas-quadros-3.jpg, perguntas-corda.mp3, perguntas-embola.mp3, HISTORICO.md.

## 15/12/2026, 17h35: mancha vermelha no lugar do toque, no olho

- Ao tocar ou clicar no olho, além do vermelho geral que avança por etapas, aparece uma vermelhidão só no ponto do toque: as veias daquele lugar ficam vermelhas e a parte branca em volta fica rosada, com um centro mais escuro onde o dedo apertou. Ela some sozinha em uns 3 segundos e meio.
- Arquivos: as 8 páginas .html, style.css, HISTORICO.md.

## 15/12/2026, 17h20: olho volta ao vídeo original e termina mostrando o globo inteiro

- A abertura do olho voltou a ser o vídeo original inteiro, com o som original dele (sem os sons de gosma acrescentados).
- No fim do vídeo, o olho fica exatamente como terminou (olhando reto para a pessoa) e a imagem se afasta devagar até mostrar o globo inteiro. As partes de cima e de baixo do globo, que o vídeo corta, foram completadas a partir de um quadro anterior do próprio vídeo, em que o olho aparece inteiro.
- O toque continua igual: dedo no olho com o mesmo som, vermelho avançando por etapas e lágrimas avermelhadas. As três etapas de vermelho e o 3D com profundidade foram refeitos para essa nova imagem.
- Mexer o olho depois do vídeo continua sem som.
- Arquivos: as 8 páginas .html, style.css, olho-abertura.mp4, olho-abertura-inicio.webp, olho-final.webp, olho-vermelho-1.webp, olho-vermelho-2.webp, olho-vermelho-3.webp, olho-profundidade.png, HISTORICO.md.

## 15/12/2026, 17h10: cena do Sócrates não fica mais preta

- Na página Como entrar, quando o celular não deixava o vídeo tocar sozinho (por exemplo, iPhone no modo de pouca bateria), a cena ficava preta até apertar "Ver com som". Agora, se o vídeo não começar, aparece a cena final parada (Sócrates na porta com o letreiro), e tocar já faz a batida e o "EMBAIXO, BURRO". O fim do vídeo também fica preso nessa imagem.
- Arquivos: as 8 páginas .html, style.css, HISTORICO.md.

## 15/12/2026, 17h30: olho olha reto para a pessoa e som só no vídeo

- No fim da abertura, o olho agora vira e olha reto para quem está na tela, em vez de ficar olhando para o lado. A imagem final, as três etapas de vermelho e o mapa de profundidade 3D foram ajustados para o olho de frente.
- O som de gosma agora acompanha os movimentos do olho no vídeo: mais forte quando ele gira e se aproxima, e um estalo molhado quando vira para olhar a pessoa.
- Depois do vídeo, mexer o olho com o mouse ou o celular não faz mais barulho. O som do toque (dedo no olho) continua.
- Os arquivos olho-mexe-1.mp3, olho-mexe-2.mp3 e olho-mexe-3.mp3 não são mais usados.
- Também tirei uma escurecida rápida que acontecia na troca do vídeo para a imagem final (no olho e na maçã).
- Arquivos: as 8 páginas .html, style.css, olho-abertura.mp4, olho-abertura-inicio.webp, olho-final.webp, olho-vermelho-1.webp, olho-vermelho-2.webp, olho-vermelho-3.webp, olho-profundidade.png, HISTORICO.md.

## 15/12/2026, 17h: análise da régua sempre abre no modo Noturno

- A análise "A mesma régua" abria no modo claro (Papel) em quem usa o celular ou o computador no modo claro. Agora ela sempre abre no Noturno. O botão Papel continua lá para quem quiser trocar durante a leitura.
- Arquivos: analise-debate-03-a-mesma-regua.html, HISTORICO.md.

## 15/12/2026, 17h20: olho com profundidade 3D, vermelho por etapas e lágrimas avermelhadas

- O olho ganhou o mesmo 3D com profundidade da maçã: o globo é tratado como uma esfera, com a córnea saltada em cima da íris. Ao mexer com o mouse ou o celular, ele gira com volume de verdade e o brilho molhado acompanha.
- O vermelho agora avança aos poucos a cada toque, em três etapas: primeiro as veias ficam mais vermelhas e grossas, depois a parte branca em volta delas vai avermelhando, por fim o olho todo fica vermelho e mais molhado. Cada toque espalha o vermelho devagar, em quase 1 segundo. São uns 8 toques até o máximo. Parado, ele volta ao normal devagar.
- As lágrimas que saltam ficaram avermelhadas, e saem mais lágrimas quanto mais irritado o olho está.
- Arquivos: as 8 páginas .html, style.css, olho-vermelho-1.webp, olho-vermelho-2.webp, olho-vermelho-3.webp, olho-profundidade.png, HISTORICO.md.

## 15/12/2026, 17h: olho inteiro, vermelho no branco e sons de gosma

- A abertura do olho agora termina mostrando o globo ocular inteiro, e não só a íris. O vídeo foi cortado no momento em que o olho inteiro cabe na tela e ficou em câmera lenta.
- O vermelho agora vai para a parte branca do olho: veias grossas, novas veias finas nascendo das bordas e o branco ficando rosado, como olho irritado e lacrimejando. A íris quase não muda.
- Sons novos, de gosma: o aperto do dedo soa como enfiar o dedo em ferida molhada (afunda, gruda e estala ao sair). A abertura tem deslizes molhados enquanto o olho gira e se aproxima. Depois, mexer o olho com o mouse, o dedo ou o celular faz pequenos sons molhados.
- Arquivos: as 8 páginas .html, style.css, olho-abertura.mp4, olho-abertura-inicio.webp, olho-final.webp, olho-vermelho.webp, olho-aperta.mp3, olho-mexe-1.mp3, olho-mexe-2.mp3, olho-mexe-3.mp3, HISTORICO.md.

## 15/12/2026, 12h: olho na página Privacidade

- A página Privacidade ganhou abertura: um olho chega perto da tela até ficar em close, com o reflexo de um celular aberto na pupila. No final ele fica parado, inclina em 3D com o mouse e o celular, e tem lágrimas bem pequenas flutuando em volta.
- Tocar no olho é enfiar o dedo nele: o olho afunda no ponto do toque e volta, toca um som molhado de aperto, o celular vibra e saltam lágrimas pequenas em 3D. A cada toque ele fica mais vermelho, com as veias mais fortes. Parado uns segundos, volta ao normal devagar.
- Arrastar o dedo para o lado em cima do olho também troca de página, como nas outras aberturas.
- Arquivos: as 8 páginas .html, style.css, olho-abertura.mp4, olho-abertura-inicio.webp, olho-final.webp, olho-vermelho.webp, olho-aperta.mp3, HISTORICO.md.

## 15/12/2026, 11h30: arrastar o dedo na animação troca de página, e menu mais premium

- No celular, arrastar o dedo para o lado em cima das animações (cruz, maçã, cacos, planta e Sócrates) leva para a página vizinha do menu: para a esquerda vai para a próxima, para a direita volta para a anterior. A página sai deslizando e a nova entra deslizando do mesmo lado. Tocar continua fazendo a interação de sempre.
- A faixa do menu ficou mais premium: cada ícone dentro de um círculo escuro com borda fina e brilho de cima, nomes em letras maiúsculas pequenas e espaçadas. A página atual ganha o círculo com borda e brilho vermelho e um pontinho vermelho embaixo do nome.
- Arquivos: todas as páginas .html, style.css, HISTORICO.md.

## 15/12/2026, 11h: menu do celular virou uma faixa de ícones

- No celular, o botão "Menu" que abria a lista saiu. No lugar, logo abaixo do topo, fica uma faixa com todas as páginas lado a lado, cada uma com um ícone minimalista: cruz (Início), maçã mordida (Fruto), vidro rachado (Conteúdos), broto (A proposta), porta com letreiro (Como entrar), interrogação (Perguntas), cadeado (Privacidade) e o ícone do Instagram. Arrasta para o lado para ver as outras. A página em que você está fica em vermelho e aparece no meio da faixa.
- No computador nada mudou.
- Arquivos: todas as páginas .html, style.css, HISTORICO.md.

## 15/12/2026, 2h40: "EMBAIXO, BURRO" treme junto com a cena

- Ao clicar para bater, a cena treme a cada batida. O letreiro "EMBAIXO, BURRO" ficava parado enquanto o resto tremia. Agora ele treme junto, colado na placa.
- Arquivos: style.css, HISTORICO.md.

## 15/12/2026, 2h30: letreiro do Sócrates acende na hora do clique

- Agora, ao clicar na cena, a batida na porta e o letreiro acontecem juntos: toca o som da batida e o letreiro já pisca e para em "EMBAIXO, BURRO", sem esperar as batidas terminarem.
- O "EMBAIXO, BURRO" foi refeito em cima da placa original do vídeo: mesma placa, mesma letra, mesmo brilho de neon e a maçã embaixo. Só o texto muda.
- Arquivos: entrar.html, entrar-placa-burro.webp, entrar-placa-apagado.webp, HISTORICO.md.

## 15/12/2026, 2h20: cena do Sócrates no mesmo formato das outras aberturas

- Tirei a moldura (caixa com borda e sombra) em volta da cena do Sócrates na página Como entrar. Agora a cena sobe pro topo e as bordas somem no fundo escuro, igual à cruz, à maçã, aos cacos e à planta. A batida na porta e o "EMBAIXO, BURRO" continuam iguais.
- Arquivos: style.css, entrar.html, HISTORICO.md.

## 15/12/2026, 2h10: Sócrates batendo na porta, na página Como entrar

- O topo da página Como entrar ganhou uma cena em vídeo: o Sócrates anda até a porta, bate, o letreiro "LEIA AS REGRAS" acende e ele olha pra ele. O vídeo termina parado nessa cena, que inclina em 3D com o mouse e o celular.
- Tocar na cena é bater na porta: toca o som das batidas, a cena treme a cada batida e o celular vibra. Depois o letreiro pisca com o som do neon e mostra "EMBAIXO, BURRO" com uma seta pra baixo, porque as regras estão logo abaixo na página. Em seguida volta a "LEIA AS REGRAS".
- Arquivos: entrar.html, style.css, entrar-abertura.mp4, entrar-abertura-inicio.webp, entrar-final.webp, entrar-placa-apagado.webp, entrar-placa-burro.webp, entrar-batida.mp3, entrar-neon.mp3, HISTORICO.md.

## 15/12/2026, 2h: som da rega no iPhone

- O som de água ao regar a muda não tocava no iPhone. Agora é um arquivo de áudio (proposta-agua.mp3), que toca como os outros sons do site.
- Arquivos: proposta.html, index.html, o-fruto.html, conteudos.html, proposta-agua.mp3, HISTORICO.md.

## 15/12/2026, 1h45: abertura da muda na página A proposta

- O topo da página A proposta ganhou uma abertura em vídeo: a casca se parte e uma muda verde cresce, com pedaços de casca e gotas voando.
- No fim, o vídeo dá lugar à muda recortada do último quadro, sem fundo. Os pedaços de casca e as gotas continuam flutuando em volta, em 3D (o mesmo efeito da cruz, sem o de profundidade da maçã).
- Tocar na muda é regar: cai água de cima, as gotas respingam nas folhas, toca um som de água e o celular vibra. A cada rega a muda cresce um pouco e balança, até um limite. "Ver com som" repete a abertura.
- Arquivos: proposta.html, style.css, proposta-abertura.mp4, proposta-abertura-inicio.webp, proposta-final.webp, proposta-pedacos.webp, HISTORICO.md, e index.html, o-fruto.html e conteudos.html (código compartilhado).

## 15/12/2026, 1h20: abertura do vidro na página Conteúdos

- O topo da página Conteúdos ganhou uma abertura em vídeo: o retrato do filósofo surge, o vidro do círculo estoura e os cacos voam.
- No fim, o vídeo dá lugar ao retrato recortado do último quadro, sem fundo. Os cacos continuam flutuando em volta, em 3D, acompanhando a inclinação (o mesmo efeito da cruz, sem o de profundidade da maçã).
- Tocar no retrato: os cacos voam até as bordas da tela, parte fica flutuando, toca o som do vidro e o celular vibra. "Ver com som" repete a abertura.
- Arquivos: conteudos.html, o-fruto.html, index.html, style.css, conteudos-abertura.mp4, conteudos-abertura-inicio.webp, conteudos-final.webp, conteudos-cacos.webp, conteudos-vidro.mp3, HISTORICO.md.

## 15/12/2026, 0h50: cruz volta ao 3D anterior

- A profundidade na cruz foi desfeita, porque ficou pior. A cruz voltou a inclinar inteira, com o brilho, como antes. A maçã da página Fruto continua com profundidade.
- O arquivo logo-profundidade.png não é mais usado e pode ser apagado.
- Arquivos: index.html, HISTORICO.md.

## 15/12/2026, 0h30: cruz com profundidade de verdade

- O logo da página inicial ganhou o mesmo efeito de profundidade da maçã: a tinta da cruz fica em alto-relevo sobre o círculo, o círculo tem a borda chanfrada e as pontas do pincel ficam à frente.
- Mexendo o mouse ou o celular, a cruz se desloca sobre o círculo e a luz muda, acendendo um lado e escurecendo o outro.
- Arquivo novo: logo-profundidade.png.
- Arquivos: index.html, o-fruto.html, style.css, logo-profundidade.png, HISTORICO.md.

## 15/12/2026, 0h15: maçã com profundidade de verdade

- O miolo da página Fruto deixou de inclinar como uma foto plana. Agora cada parte da maçã se desloca conforme a distância: a polpa do meio vem pra frente e o fundo das mordidas afunda.
- A luz muda com a inclinação: um lado da casca acende e o outro escurece, com um reflexo na casca molhada.
- Funciona com WebGL. Em aparelho sem suporte, volta pro efeito anterior.
- Arquivo novo: maca-profundidade.png (mapa de profundidade da maçã).
- Arquivos: o-fruto.html, index.html, style.css, maca-profundidade.png, HISTORICO.md.

## 15/12/2026, 0h: abertura da maçã na página Fruto

- A maçã desenhada no topo da página Fruto virou uma abertura em vídeo: a maçã vai sendo mordida, os pedaços voam e ela termina no miolo.
- No fim, o vídeo dá lugar ao miolo recortado do último quadro do próprio vídeo, sem fundo, e os pedaços do último quadro continuam no mesmo lugar, agora flutuando.
- O miolo inclina em 3D com o mouse e com o movimento do celular, tem brilho só na fruta e respira quando ninguém mexe.
- Tocar na maçã: os pedaços voam até as bordas da tela, parte fica flutuando em volta (nunca na frente da fruta), toca o som da mordida e o celular vibra.
- "Ver com som" repete a abertura com áudio. É o mesmo código da cruz da página inicial.
- Arquivos: o-fruto.html, index.html, style.css, maca-abertura.mp4, maca-abertura-inicio.webp, maca-final.webp, maca-pedacos.webp, maca-mordida.mp3, HISTORICO.md.

## 14/12/2026, 23h45: gotas de tinta em 3D flutuando

- As gotas de tinta agora têm volume: reflexo de luz em cima, borda clara e um reflexo vermelho embaixo, no mesmo estilo das gotas do logo.
- No fim da abertura, aparecem gotas flutuando em volta do logo.
- No toque, a tinta voa pela tela toda, e parte das gotas desacelera e fica flutuando em volta do logo, junto com as outras.
- As gotas flutuantes balançam devagar e acompanham a inclinação do logo, as mais perto mexem mais.
- Elas ficam só na área do logo, não descem sobre o texto e somem quando a pessoa rola a página.
- Arquivos: index.html, HISTORICO.md.

## 14/12/2026, 23h30: respingo de tinta até as bordas da tela

- Ao tocar no logo, as gotas de tinta agora voam pela tela inteira, até as laterais do celular, em vez de pararem perto do logo. Saem mais gotas e mais longe.
- Arquivos: index.html, style.css, HISTORICO.md.

## 14/12/2026, 21h: vídeo da análise do Debate 03 de volta

- O envio das 18h45 substituiu a página da análise do Debate 03 por uma versão sem o vídeo, que tinha sido colocado às 18h03. O vídeo voltou, com as três partes e o botão "Prefere assistir?".
- Arquivos: analise-debate-03-a-mesma-regua.html, HISTORICO.md.

## 14/12/2026, 18h45: nova imagem de compartilhamento

- A imagem que aparece quando alguém manda o link (WhatsApp, Instagram) agora é o logo novo no centro, com "Convertendo Crente" embaixo. O WhatsApp corta a imagem num quadrado pelo meio, e agora o recorte mostra o logo inteiro.
- O arquivo novo se chama og-2.jpg (nome novo pra o WhatsApp não usar a imagem antiga guardada). O og.jpg antigo não é mais usado.
- Arquivos: todas as páginas .html, og-2.jpg, HISTORICO.md.

## 14/12/2026, 18h25: vibração no toque do logo

- Tocar no logo agora também vibra o celular, junto com o respingo e o som. No Android, vibração normal. No iPhone (iOS 18 ou mais novo), um toque leve.
- Arquivos: index.html, HISTORICO.md.

## 14/12/2026, 18h20: movimento do logo mais intenso

- O logo inclina mais (até 20 graus, antes 13), responde a movimentos menores do celular e do mouse e acompanha mais rápido.
- Arquivos: index.html, HISTORICO.md.

## 14/12/2026, 18h10: logo inteiro inclina no iPhone

- No iPhone, só o brilho se mexia e o logo ficava parado. A inclinação agora é aplicada direto no logo, do jeito que o Safari entende.
- Arquivos: index.html, style.css, HISTORICO.md.

## 14/12/2026, 18h: logo 3D no celular

- No celular, o logo passou a inclinar quando a pessoa mexe o aparelho, como no computador com o mouse.
- O jeito que a pessoa está segurando o celular vira o centro, e o logo responde a partir dali.
- No iPhone, o Safari pergunta uma vez se o site pode usar o movimento, no primeiro toque na tela.
- O botão da abertura ficou menor e mais discreto: só o ícone de som e "Ver com som", sem borda.
- Arquivos: index.html, style.css, HISTORICO.md.

## 14/12/2026, 17h45: troca suave no fim da abertura

- No fim da abertura, a imagem final entra por baixo do vídeo antes dele sumir: a troca não escurece nem dá salto, e a luz da página acende devagar.
- O botão "Ver a abertura com som" ficou por cima do logo: antes, no celular, o toque nele às vezes caía no logo.
- Tocar no logo só faz o respingo, e só no círculo e na cruz. Durante a abertura, o toque não corta o vídeo.
- No celular, o botão não fica mais vermelho depois de tocado.
- Arquivos: index.html, style.css, HISTORICO.md.

## 14/12/2026, 17h30: logo em alta qualidade, sem sombra em volta

- Saiu a sombra escura em volta do círculo e o brilho que deixava a cruz acinzentada.
- No fim da abertura, o vídeo dá lugar a uma imagem do logo em alta resolução, recortada do vídeo original, com fundo transparente: só o círculo, a cruz e as gotas, sem borda.
- A cruz aparece inteira, com as pontas do pincel em cima e embaixo.
- O vídeo da abertura foi refeito com mais qualidade.
- A luz da página só acende depois que a abertura termina.
- Arquivos: index.html, style.css, logo-abertura.mp4, logo-abertura-inicio.webp, logo-final.webp, logo-respingo.mp3, HISTORICO.md. O logo-abertura-fim.webp não é mais usado e pode ser apagado.

## 14/12/2026, 17h: logo realista e interativo

- A abertura do logo foi trocada pelo vídeo novo, mais realista: fumaça, o círculo, o X de tinta e o respingo que forma a cruz invertida.
- Depois da abertura, o logo vira um objeto 3D: inclina seguindo o mouse (no celular, seguindo o movimento do aparelho), tem um brilho de luz que se move e "respira" quando ninguém mexe.
- Clique ou toque no logo: respinga tinta, o logo balança e toca o som do respingo.
- O botão "Ver a abertura com som" repete a abertura inteira com áudio.
- Quem desativa animações no aparelho vê o logo parado.
- Arquivos: index.html, style.css, logo-abertura.mp4, logo-abertura-inicio.webp, logo-abertura-fim.webp, logo-respingo.mp3, HISTORICO.md.

## 14/12/2026, 16h: abertura do logo

- O símbolo da página inicial virou uma animação: o círculo se forma e a cruz é pincelada.
- A animação toca ao abrir o site e repete quando a pessoa passa o mouse ou toca no logo.
- O botão "Ver com som" repete com áudio. O som só sai quando o navegador permite.
- Arquivos: index.html, style.css, logo-abertura.mp4, logo-abertura-inicio.webp, logo-abertura-fim.webp.

## 14/12/2026, 15h04: Conteúdos em duas seções

- A página Conteúdos ganhou duas seções: Análise espelho do debate temático e Guia de leitura e fricção.
- A lista de análises passou a sair do arquivo conteudos.json.
- Entrou a primeira análise aberta: "Crer e pensar criticamente: a mesma régua para todos?" (analise-debate-03-a-mesma-regua.html).
- Os arquivos do site ficam todos soltos, sem pasta.

## 14/12/2026, 14h00: visual novo

- Fundo preto e grafite, títulos em Bodoni Moda e o nome da marca em letra gótica.
- O nome da comunidade passou de "O Fruto" pra "Fruto".
- O botão do formulário de entrada passou a funcionar.
- Saiu a seção do Éden. No lugar entrou "Como é a semana".
- Entraram o menu do celular, a página de erro (404), a imagem de compartilhamento e a página Conteúdos.

## 10/12/2026: primeira versão no ar

- Site do Convertendo Crente com as páginas Início, Fruto, A proposta, Como entrar, Perguntas e Privacidade.
