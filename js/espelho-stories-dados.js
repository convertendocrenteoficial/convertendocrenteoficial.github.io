// Espelho nos Stories: frases e regras de seleção do Card para Stories. 100% regras fixas, sem API de IA.
// Textos do dono da página (MATRIZ-ESPELHO-STORIES v2, 25/12/2026): não reescrever.
//
// Regra de privacidade: o card só recebe a CARGA fechada que `montarWhitelistStories` devolve, nunca o perfil.
// Ficam sempre de fora: trajetória e convicção (anamnese_dados_sensiveis), objetivos, estágio, qualquer
// rastro do Cofre, textos livres, nome do membro, notas e porcentagens.

import { BLOCO_B, CCMET, LENTES, direcaoCalibracao, espelho, habilidadeDe, habitoAjustado, semanaIso } from "./perfil-dados.js";

const enq = (p, a, b) => ({ p, o: [a, b] });

/* ---------- Ângulo 2 · O Espelho: { f: frases, e: enquete sugerida } ---------- */
export const ESPELHO_POOL = {
  frente_garantia: {
    f: [
      "Entrei confiante na calibração — e deixei um salto de 'alguns casos' pra 'todo mundo' passar sem pedir documento.",
      "Marquei confiança alta, mas tratei tendência de amostra como se fosse lei universal. Clássico erro no piloto automático.",
      "Cheguei confiante e comprei um 'todo mundo faz isso' baseado em recorte pequeno. A régua me pegou no flagra.",
    ],
    e: enq("Você também generaliza rápido?", "Direto", "Me policio"),
  },
  rigor_ajuste: {
    f: [
      "Fui cauteloso na confiança — e ainda bem: acertei o limite do dado, mas minha régua pros argumentos pede ajuste.",
      "Segurei a mão na certeza e fiz bem: percebi onde o dado para, mas ainda preciso afinar os critérios de análise.",
      "Pelo menos não posei de sabe-tudo: fui prudente na confiança e o exercício mostrou exatamente onde calibrar.",
    ],
    e: enq("Peca por excesso de certeza ou dúvida?", "Certeza", "Dúvida"),
  },
  frente_forca_inferencial: {
    f: [
      "Fui rápido no gatilho: a frase parecia redonda, mas a conclusão deu um salto que as razões não sustentavam.",
      "Marquei confiança alta num argumento bem embrulhado — só esqueci de checar se a conclusão realmente saía das premissas.",
      "A frase fazia sentido no ouvido, eu confiei demais, e o salto lógico passou batido na minha cara.",
    ],
    e: enq("Já defendeu conclusão com salto lógico?", "Quem nunca", "Hoje não"),
  },
  frente_relevancia: {
    f: [
      "Marquei confiança alta, mas deixei a origem da ideia falar no lugar da prova. Como alguém aprendeu algo não prova se é verdade.",
      "Minha confiança correu na frente: julguei a validade de uma ideia pelo caminho que trouxe ela, não pelo que ela afirma.",
      "Caí na falácia favorita da internet: confundi explicar de onde a ideia veio com provar que ela está errada.",
    ],
    e: enq("Você julga a ideia por quem disse?", "Às vezes sim", "Tento não"),
  },
  alinhada_forca_inferencial: {
    f: [
      "Calibração alinhada na entrada: nem soberba nem falsa modéstia. Agora quero manter a mesma régua pra saltos lógicos no debate real.",
      "Acertei o tamanho da minha própria certeza — sei até onde vai. Meu treino no ciclo é flagrar saltos entre premissa e conclusão.",
      "Nem chutei pra cima nem fingi dúvida: calibrei direito. O desafio agora é não baixar essa guarda no calor da conversa.",
    ],
    e: enq("Você sabe medir sua própria certeza?", "Acho que sim", "Me engano fácil"),
  },
  alinhada_relevancia: {
    f: [
      "Minha confiança bateu com a prática. Fácil no exercício frio — o teste real é separar origem de verdade quando a crença é minha.",
      "Sei medir o que sei no papel. Agora quero ver manter essa honestidade quando o argumento tocar num tema que me importa.",
      "Calibração alinhada no treino. Quero levar essa mesma frieza pra separar quem falou do que realmente foi provado.",
    ],
    e: enq("Usa a mesma régua pra própria visão?", "Tento muito", "Ainda não"),
  },
  frente_clareza: {
    f: [
      "Fui cheio de certeza na calibração — e caí no clássico: frase nítida parece certa até você checar se ela para de pé.",
      "Confiei na primeira leitura porque a frase era direta demais. Clareza não salva argumento furado.",
    ],
    e: enq("Frase bonita te convence fácil?", "Confesso que sim", "Nem sempre"),
  },
  frente_suficiencia: {
    f: [
      "Minha confiança correu na frente da evidência: aceitei uma premissa verdadeira como se ela já fechasse a conta sozinha.",
      "Fui rápido em bater o martelo: um fato real não basta pra sustentar qualquer conclusão que colarem nele.",
    ],
    e: enq("Você conclui rápido com 1 dado só?", "Senti a pedrada", "Seguro o freio"),
  },
  frente_exatidao: {
    f: [
      "Confiei mais no embalo do argumento do que na checagem do fato. Às vezes a conclusão falha mesmo quando o dado é real.",
      "Subestimei o peso de conferir a base factual antes de julgar o resto. Confiança alta demais cobra juros.",
    ],
    e: enq("Checa o fato ou vai no embalo?", "Vou no embalo", "Confiro antes"),
  },
  rigor_clareza: {
    f: [
      "Fui mais duro comigo do que precisava: o método segurou bem. Agora é só separar frase clara de frase certa sem hesitar.",
      "Duvidei da minha régua e ela acertou mais do que eu esperava. Próximo ajuste: diferenciar nitidez de validade.",
    ],
    e: enq("Duvida demais do próprio raciocínio?", "O tempo todo", "Raro"),
  },
  rigor_relevancia: {
    f: [
      "Duvidei da minha própria régua e ela funcionou melhor do que eu achei. Próximo ajuste: não deixar a origem da ideia roubar a cena.",
      "Entrei cauteloso e meu critério segurou pressão. Falta só confiar mais no método e cortar o ruído da origem.",
    ],
    e: enq("Confia no seu método de análise?", "Ainda treinando", "Confio"),
  },
  rigor_suficiencia: {
    f: [
      "Entrei pisando em ovos, mas meu critério segurou bem. O treino agora é checar se as razões realmente bastam antes de fechar.",
      "Fui mais prudente do que a prática exigia — bom sinal. Agora é usar essa calma pra medir se a prova fecha a conta.",
    ],
    e: enq("Prefere errar por cautela ou pressa?", "Cautela", "Pressa"),
  },
  rigor_forca_inferencial: {
    f: [
      "Fui mais cauteloso do que o necessário — o método está funcionando. Falta só flagrar mais rápido o salto entre premissa e conclusão.",
      "Minha cautela passou na frente do ego e o resultado surpreendeu. Próximo passo: afiar o olho pra saltos lógicos.",
    ],
    e: enq('Segura o "ainda não sei" fácil?', "Sim", "Me dá agonia"),
  },
  rigor_exatidao: {
    f: [
      "Minha cautela falou mais alto que o ego, e o exercício segurou bem. Próximo passo: confiar no método e conferir o peso de cada fato.",
      "Duvidei do meu palpite, mas a prática acompanhou. Agora é manter o rigor na hora de checar a base factual.",
    ],
    e: enq("Mais difícil: checar dado ou admitir dúvida?", "Checar dado", "Admitir dúvida"),
  },
  alinhada_clareza: {
    f: [
      "Acertei o tamanho da minha própria certeza — sei o que sei e o que não sei. O teste agora é manter essa clareza quando o tema doer.",
      "Confiança e prática andando juntas na entrada. Quero sustentar essa lucidez quando a conversa sair do abstrato.",
    ],
    e: enq("Fácil ser racional quando o tema é seu?", "Nem um pouco", "Consigo"),
  },
  alinhada_suficiencia: {
    f: [
      "Fui honesto sobre até onde eu sabia. O próximo nível é não deixar a pressa encurtar a prova quando o assunto for pessoal.",
      "Minha confiança combinou com a prática. O treino do ciclo é exigir evidência suficiente mesmo nas ideias que eu já amo.",
    ],
    e: enq("Quando o tema é pessoal, sua régua cai?", "Cai sim", "Segura firme"),
  },
  alinhada_exatidao: {
    f: [
      "Sei medir a própria certeza sem inflar. Meu foco neste ciclo é aplicar esse mesmo rigor na hora de checar se o fato aguenta a frase.",
      "Calibração no ponto certo. O próximo passo é manter o mesmo critério pra checar a fonte antes de repassar qualquer dado.",
    ],
    e: enq("Confere o original antes de repassar?", "Quase sempre", "Quase nunca"),
  },
};

/* ---------- Ângulo 3 · Minha Tensão ---------- */
export const TENSAO_ENQUETE = enq("Qual lado vence mais em você hoje?", "A razão", "O piloto automático");
// Pares na chave forte_fraco, mais os dois casos uniformes.
export const TENSAO_HABITOS = {
  uniforme_alta: [
    "Marquei nota alta em quase todos os hábitos — o teste de verdade dos próximos 90 dias é descobrir onde eu me superestimei.",
    "No papel eu passo em quase tudo. Agora quero colocar essa autoimagem na mesa e ver o que sobrevive ao primeiro atrito.",
    "Autoavaliação lá em cima: ótimo ponto de partida, desde que eu aguente descobrir qual desses hábitos só funciona na teoria.",
  ],
  uniforme_equilibrada: [
    "Entrei sem posar de pronto em nenhum hábito: prefiro começar honesto e deixar os 90 dias calibrarem a minha régua.",
    "Sem pontos extremos na autoavaliação — meu treino neste ciclo é sair da média confortável e criar método de verdade.",
    "Não fingi que domino tudo nem que não sei nada. Começo o ciclo no ponto exato onde dá pra construir hábito real.",
  ],
  i6_i7: "Até não levo crítica pro pessoal, mas ainda respondo rápido antes de entender o ponto mais forte de quem discorda.",
  i6_i8: "Consigo ouvir crítica sem vestir armadura — meu ponto cego é cobrar prova dura do outro lado e aliviar pro meu.",
  i6_i9: "Não me ofendo quando questionam uma ideia minha, mas ainda travo se me perguntarem o que me faria mudar de opinião.",
  i6_i10: "Separo bem a crítica da minha pessoa, mas ainda deixo o conforto emocional pesar mais do que a sustentação de uma ideia.",
  i6_i11: "Aguento crítica sem perder a calma — só ainda escorrego quando generalizo um grupo inteiro pelos poucos casos que vi.",
  i6_i12: "Ouço críticas sem armadura, mas nem sempre sei explicar por que confio nas fontes que uso pra montar minha visão.",
  i7_i6: "Sei reconstruir o melhor argumento do outro lado — só que, quando a crítica bate numa ideia minha, ainda sinto como ataque.",
  i7_i8: "Consigo entender bem o ponto forte de quem discorda, mas ainda uso uma régua mais generosa pras ideias de que eu já gosto.",
  i7_i9: "Entendo bem o argumento contrário antes de responder, mas ainda tenho dificuldade em dizer o que me faria revisar o meu.",
  i7_i10: "Sei ouvir o melhor argumento do outro, mas na hora H o que me traz conforto ainda pesa mais do que o que se sustenta.",
  i7_i11: "Faço justiça ao argumento de quem conversa comigo — só ainda preciso lembrar dos casos que não conheço antes de rotular um grupo.",
  i7_i12: "Busco sempre o ponto forte do argumento alheio, mas ainda falho em auditar por que confio nas minhas próprias fontes.",
  i8_i6: "Tento cobrar a mesma prova dos dois lados, mas quando criticam uma convicção minha o reflexo ainda é vestir armadura.",
  i8_i7: "Quero a mesma régua pra todo mundo — só que na pressa de rebater ainda ataco a versão mais fraca do outro argumento.",
  i8_i9: "Cobro o mesmo rigor dos dois lados, mas ainda não consigo definir com clareza qual evidência me faria voltar atrás.",
  i8_i10: "Exijo a mesma prova de quem concordo e de quem discordo — exceto quando uma ideia confortável me faz abaixar a guarda.",
  i8_i11: "Me preocupo em usar a mesma régua no debate, mas ainda fecho rótulos sobre grupos inteiros sem pensar no que não vi.",
  i8_i12: "Tento medir todos os lados pela mesma régua, mas ainda dependo de fontes em que confio mais por hábito do que por critério.",
  i9_i6: "Sei dizer o que me faria mudar de ideia — meu desafio é ouvir a crítica sem sentir que estão atacando quem eu sou.",
  i9_i7: "Tenho claro o que me faria revisar uma posição, mas na conversa ainda rebato antes de entender o melhor ponto do outro.",
  i9_i8: "Consigo dizer que evidência me faria mudar, mas no dia a dia ainda pego mais leve com as ideias que já fecham comigo.",
  i9_i10: "Na teoria sei o que me faria revisar uma ideia; na prática, o conforto que ela me dá ainda tenta vetar o teste.",
  i9_i11: "Sei abrir espaço pra revisão nas minhas ideias, mas ainda generalizo grupos inteiros a partir da minha própria bolha.",
  i9_i12: "Sei dizer que prova me faria mudar de ideia — só ainda preciso afinar o critério pra saber em quais fontes posso confiar.",
  i10_i6: "Não compro ideia só porque conforta, mas quando alguém critica o que eu defendo ainda sinto o golpe no lado pessoal.",
  i10_i7: "Prefiro verdade incômoda a conforto fácil — meu treino agora é entender o melhor ponto de quem discorda antes de rebater.",
  i10_i8: "Rejeito conforto fácil nas ideias, mas ainda preciso vigiar se estou exigindo do meu lado a mesma prova que cobro do outro.",
  i10_i9: "Não me prendo a uma ideia só porque dá paz, mas ainda me falta clareza pra dizer de antemão o que me faria mudá-la.",
  i10_i11: "Separo bem conforto de sustentação — só ainda corro o risco de julgar um grupo inteiro pelos exemplos mais barulhentos.",
  i10_i12: "Não compro uma ideia só porque ela conforta, mas ainda preciso saber explicar melhor por que confio nas minhas fontes.",
  i11_i6: "Evito generalizar grupos inteiros sem conhecer o resto — meu calo aperta mesmo quando a crítica mira uma convicção minha.",
  i11_i7: "Lembro bem dos casos que não conheço, mas no debate cara a cara ainda respondo antes de entender a versão mais forte do outro.",
  i11_i8: "Seguro a mão antes de rotular grupos inteiros, mas ainda preciso usar a mesma exigência de prova pras ideias que eu aprovo.",
  i11_i9: "Sei que minha bolha não é o mundo inteiro — só ainda travo na hora de dizer exatamente o que me faria mudar de opinião.",
  i11_i10: "Evito generalizações apressadas sobre os outros, mas pras minhas próprias ideias o conforto ainda pesa demais na balança.",
  i11_i12: "Desconfio de rótulos sobre grupos inteiros, mas nem sempre paro pra checar por que confio nas fontes que me informam.",
  i12_i6: "Sei bem por que confio nas minhas fontes — só ainda preciso aprender a ouvir crítica sem sentir que é ataque pessoal.",
  i12_i7: "Cuido bem da origem das minhas fontes, mas no atrito ainda rebato antes de entender o ponto mais forte do outro lado.",
  i12_i8: "Sei auditar onde confio e onde não confio nas fontes — meu ponto cego é exigir menos prova quando a ideia já me agrada.",
  i12_i9: "Tenho critério firme pras minhas fontes, mas ainda me custa dizer claramente que tipo de prova me faria mudar de lado.",
  i12_i10: "Sei explicar por que confio nas minhas fontes — só ainda preciso vigiar quando o conforto de uma ideia tenta falar mais alto.",
  i12_i11: "Tenho boa régua pra escolher fontes, mas ainda escorrego quando concluo sobre um grupo inteiro sem pensar nos casos que não vi.",
};

/* ---------- Ângulo 4 · Meu Foco: FOCO_MATRIZ[habilidade][critério] ---------- */
export const FOCO_MATRIZ = {
  argumentar: {
    clareza: "Quero construir argumentos mais sólidos — meu treino começa em não confundir frase bem escrita com raciocínio que se sustenta.",
    relevancia: "Entrei pra afiar minha argumentação; o espelho avisou que uma razão boa no assunto errado continua não provando nada.",
    suficiencia: "Quero argumentos mais fortes, mas ainda fecho a conclusão antes de juntar evidência que realmente baste.",
    forca_inferencial: "Meu foco é lógica e rigor — e o ponto cego do ciclo está bem no salto invisível entre a premissa e a conclusão.",
    exatidao: "Quero sustentar melhor minhas ideias; o primeiro teste do ciclo é conferir o fato antes de montar a tese em cima dele.",
  },
  fontes: {
    clareza: "Quero checar melhor minhas fontes — e lembrar que um dado nítido demais ainda pode servir de embalagem pra argumento furado.",
    relevancia: "Foco em curadoria de fontes: o treino agora é checar não só de onde veio o dado, mas se ele realmente responde à pergunta.",
    suficiencia: "Quero medir até onde um dado vai — e meu ponto de atenção é justamente não esticar uma premissa verdadeira além da conta.",
    forca_inferencial: "Estou treinando curadoria de fontes; o desafio do ciclo é não deixar um fato real dar carona pra uma conclusão que não decorre dele.",
    exatidao: "Escolhi afiar o olho pra fontes — e o espelho já marcou o treino certo: conferir a base factual antes de avaliar o resto.",
  },
  ouvir: {
    clareza: "Quero ouvir quem discorda sem armadura — começando por entender o que o outro disse antes de atacar o que eu imaginei.",
    relevancia: "Meu treino é ouvir sem defensiva: parar de desqualificar a ideia pela origem dela e olhar pro que ela realmente afirma.",
    suficiencia: "Quero debater sem vestir armadura — e aprender a perguntar 'o que falta pra isso se sustentar?' em vez de só rebater.",
    forca_inferencial: "Ouvir o outro lado não é concordar: neste ciclo, é encontrar o ponto exato onde a conclusão dele salta além das premissas.",
    exatidao: "Quero escutar melhor quem pensa diferente — e checar se o fato que ele trouxe é real antes de descartar o pacote inteiro.",
  },
  mudar_sem_culpa: {
    clareza: "Estou treinando revisar ideias sem culpa: às vezes a dúvida nem é medo, é só uma frase mal definida pedindo clareza.",
    relevancia: "Quero revisar minhas convicções com honestidade — separando como uma ideia entrou na minha vida da pergunta sobre se ela é real.",
    suficiencia: "Meu compromisso é segurar o 'ainda não sei' quando as razões ainda não bastam — sem correr pra primeira certeza disponível.",
    forca_inferencial: "Revisar convicções sem culpa começa aqui: admitir quando uma conclusão que eu gostava não decorre das razões que eu tinha.",
    exatidao: "Quero mudar de ideia sem drama quando fizer sentido — começando por conferir se os fatos que sustentam minha visão ainda estão de pé.",
  },
  piloto_automatico: {
    clareza: "Quero sair do piloto automático: na rotina, o primeiro freio é perguntar o que a frase realmente afirma antes de reagir.",
    relevancia: "Sair do piloto automático do meu grupo exige um corte simples: parar de julgar ideias só por quem disse ou de onde vieram.",
    suficiencia: "Meu treino de rotina é desacelerar a conclusão — um exemplo bom no feed quase nunca basta pra fechar a questão.",
    forca_inferencial: "Quero aplicar método fora da teoria: flagrar no dia a dia aquele salto rápido que parece óbvio até alguém pedir a ligação.",
    exatidao: "Sair do automático na prática começa pequeno: conferir o fato antes de repassar a frase pronta que todo mundo concordou.",
  },
};
export const FOCO_ENQUETE = {
  argumentar: enq("O que te trava mais num debate?", "Montar lógica", "Achar o furo"),
  fontes: enq("Você confere a fonte original?", "Sempre", "Quase nunca"),
  ouvir: enq("Consegue ouvir quem discorda sem ferver?", "Consigo", "Ainda treino"),
  mudar_sem_culpa: enq("Quando foi a última vez que mudou de ideia?", "Recentemente", "Faz tempo"),
  piloto_automatico: enq("Quantas opiniões suas vieram prontas do grupo?", "Poucas", "Mais do que admito"),
};

/* ---------- Ângulo 5 · Semana ---------- */
// Debate novo: acrescente uma entrada com o slug do conteúdo na Biblioteca. Sem entrada, vale o pool "concluiu_analise".
export const CARDS_POR_DEBATE = {
  "debate-03-a-mesma-regua": [
    "Fechei o Debate 03 esta semana: explicar o efeito de uma prática não é o mesmo que provar a verdade por trás dela.",
    "Passei pelo Debate 03 até o teste de alcance — o difícil não é achar um dado bom, é não esticar a conclusão além dele.",
    "Debate 03 concluído esta semana. Um recorte de pesquisa mostra tendência, não sentença definitiva sobre ninguém.",
  ],
};
export const SEMANA_POOL = {
  concluiu_analise: {
    selo: "SEMANA EM MOVIMENTO · O FRUTO",
    f: [
      "Fechei uma análise inteira esta semana — da primeira leitura ao teste de alcance. Pensar devagar dá trabalho, mas limpa o ruído.",
      "Análise concluída esta semana. Ler até o fim antes de opinar virou quase ato de rebeldia.",
      "Fui do primeiro bloco ao exercício de transferência esta semana — é outro jogo quando você mede o argumento em vez de só reagir.",
    ],
  },
  concluiu_expedicao: {
    selo: "EXPEDIÇÃO CONCLUÍDA · O FRUTO",
    f: [
      "Tirei o método do papel numa Expedição esta semana. Teoria bonita todo mundo tem; o espelho só aparece no atrito real.",
      "Fechei uma Expedição de Fricção esta semana — é na prática que a gente descobre onde a régua ainda entorta.",
      "Mais uma Expedição entregue esta semana. Pensar bem sem testar na vida real é só estética.",
    ],
  },
  micro_frente: {
    selo: "MICROCALIBRAÇÃO · O FRUTO",
    f: [
      "Testei minha régua na prática esta semana — minha confiança ainda correu na frente, mas agora sei onde segurar o freio.",
      "Na microcalibração desta semana eu confiei um degrau acima do que a análise sustentou. Ajuste registrado.",
      "A prática desta semana me deu um puxão de orelha saudável: desacelerar antes de bater o martelo continua sendo o treino.",
    ],
  },
  micro_rigor: {
    selo: "MICROCALIBRAÇÃO · O FRUTO",
    f: [
      "Esta semana minha cautela superou minha confiança no teste prático. Bom sinal: o método já segura mais do que eu imaginava.",
      "Subestimei minha própria análise na microcalibração desta semana — o critério está ficando mais firme do que o ego.",
      "Entrei cauteloso no teste prático da semana e a análise entregou bem. Hora de confiar mais no método quando ele funciona.",
    ],
  },
  micro_alinhada: {
    selo: "MICROCALIBRAÇÃO · O FRUTO",
    f: [
      "Confiança e prática bateram na microcalibração desta semana. O difícil não é acertar tudo — é saber onde está o limite.",
      "Régua calibrada no teste prático da semana: nem excesso de certeza nem falsa modéstia.",
      "Esta semana eu soube medir exatamente até onde minha análise ia. Calibração alinhada na prática.",
    ],
  },
  participou_mural: {
    selo: "MESA DA TURMA · O FRUTO",
    f: [
      "Coloquei minha análise na mesa da turma esta semana. Sozinho na bolha qualquer argumento parece invencível.",
      "Entrei no Mural da Turma esta semana — nada afia mais um raciocínio do que deixar outro olhar procurar o furo.",
      "Troca real no Mural esta semana. Ideia que não aguenta mesa aberta ainda não foi testada de verdade.",
    ],
  },
  respondeu_contraponto: {
    selo: "CONTRAPONTO DA SEMANA · O FRUTO",
    f: [
      "Encarei a provocação do meu Contraponto ({contraponto.nome}) esta semana — sem fugir da pergunta que incomoda.",
      "Respondi ao meu Contraponto esta semana. Mais difícil do que refutar os outros é aguentar quem cutuca o nosso ponto cego.",
      "Esta semana não desviei do Contraponto ({contraponto.nome}): colocar a própria ideia na bancada dói menos do que eu achava.",
    ],
  },
  registrou_atrito: {
    selo: "ATRITO DO DIA · O FRUTO",
    f: [
      "Anotei um atrito real da minha semana antes de responder no automático. Frear cinco minutos já muda metade das conversas.",
      "Capturei um atrito real no meu caderno esta semana — observar o próprio reflexo antes de reagir é metade do método.",
      "Um atrito real registrado esta semana. Sair do piloto automático começa no segundo em que você pausa pra olhar.",
    ],
  },
  avancou_analise: {
    selo: "ESTUDO EM CURSO · O FRUTO",
    f: [
      "Avancei na análise do debate esta semana, no meu ritmo — um bloco de cada vez, sem pressa de fechar conclusão pronta.",
      "Mais um bloco de análise avançado esta semana. Não precisa maratonar: basta continuar pensando sem atalho.",
      "Segui no estudo do debate esta semana sem pressa. Ideia boa aguenta pausa.",
    ],
  },
  constancia: {
    selo: "CONSTÂNCIA · O FRUTO",
    f: [
      "Mantive a prática ativa esta semana no meu próprio ritmo. Método não é intensidade de um dia — é voltar pra mesa.",
      "Presença mantida nesta semana — sem pressa, sem ranking, só constância de quem está afinando a régua.",
      "Mais uma semana de prática real. Constância silenciosa vale mais do que empolgação de domingo à noite.",
    ],
  },
};
export const SEMANA_VAZIA =
  "Nenhuma prática pública registrada nos últimos 7 dias — o Espelho da Semana não inventa progresso. Conclua uma leitura, atrito ou análise para destravar este card; enquanto isso, você pode usar as abas do ciclo.";

/* ---------- Whitelist: tudo o que o card pode saber ---------- */

/** Hash curto e estável (FNV-1a), só para variar a frase que abre primeiro. */
function hash(texto) {
  let h = 2166136261;
  for (const c of String(texto)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

// Critério em foco: o mais distante da referência no desafio. Quando a confiança passou à frente porque um
// critério fraco foi lido como forte (4 ou 5), é ele que vale. Empate: a ordem abaixo, do ponto central para fora.
const ORDEM_FOCO = ["forca_inferencial", "relevancia", "suficiencia", "exatidao", "clareza"];
export function criterioFoco(blocoC, esp) {
  const notas = blocoC?.ccmet || {};
  const lista = ORDEM_FOCO.map((k) => ({ k, v: Number(notas[k]), d: Math.abs(Number(notas[k]) - CCMET.find((c) => c.k === k).ref) })).filter((x) => x.v >= 1);
  const altos = esp.tipo === "frente" && esp.forcaAlta ? lista.filter((x) => x.v >= 4 && ["forca_inferencial", "relevancia", "suficiencia"].includes(x.k)) : [];
  return (altos.length ? altos : lista).sort((a, b) => b.d - a.d)[0]?.k || null;
}

/** Hábito mais firme × mais frágil, já sem as notas. Sem hábito firme de verdade (4 ou mais), não há tensão a mostrar. */
export function calcularTensaoHabitos(blocoB, seed) {
  const hs = BLOCO_B.map((it) => ({ k: it.k, v: habitoAjustado(it, blocoB?.[it.k]) })).filter((h) => h.v !== null);
  if (hs.length < BLOCO_B.length) return null;
  const vs = hs.map((h) => h.v);
  const max = Math.max(...vs);
  const min = Math.min(...vs);
  if (max - min < 2) return { modo: vs.reduce((s, v) => s + v, 0) / vs.length >= 4.8 ? "uniforme_alta" : "uniforme_equilibrada" };
  if (max < 4) return { modo: "uniforme_equilibrada" };
  const sorteado = (v, sal) => {
    const c = hs.filter((h) => h.v === v);
    return c[hash(`${seed}|${sal}`) % c.length].k;
  };
  return { modo: "par", forte: sorteado(max, "forte"), fraco: sorteado(min, "fraco") };
}

const SETE_DIAS = 7 * 24 * 60 * 60 * 1000;

/**
 * Sinais dos últimos 7 dias, só em sim/não e nomes públicos. Lê apenas data, tipo e slug: nunca texto.
 * @param b { eventos, expedicoes, calibracao, posts, caderno, praticaSemCofre, regou, agora }
 */
export function sinaisDaSemana({ eventos = [], expedicoes = [], calibracao = null, posts = [], caderno = [], praticaSemCofre = false, regou = false, agora = Date.now() }) {
  const recente = (v) => {
    const t = new Date(v || 0).getTime();
    return t > agora - SETE_DIAS && t <= agora + 60000;
  };
  // Lista fechada de tipos: "cofre_revisitado" nunca é olhado.
  const ev = (...tipos) => eventos.filter((e) => tipos.includes(e.tipo) && recente(e.criado_em)).sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));
  const analise = ev("exercicio_transferencia_ok")[0];
  const meus = posts.filter((p) => recente(p.created_at) && !p.oculto_moderacao);
  const micro = calibracao && recente(calibracao.updated_at || calibracao.created_at) ? direcaoCalibracao(calibracao) : null;
  const cp = caderno.filter((r) => /^contraponto-ciclo-\d+$/.test(r.conteudo_slug) && recente(r.created_at)).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
  return {
    concluiu_analise: Boolean(analise),
    debate_slug: analise?.alvo || null,
    concluiu_expedicao: expedicoes.some((x) => x.status === "concluida" && recente(x.concluida_em)),
    fez_microcalibracao: Boolean(micro),
    direcao_micro: micro?.tipo || null,
    participou_mural: meus.length > 0,
    mural_foi_resposta: meus.length > 0 && meus.every((p) => p.parent_id),
    respondeu_contraponto: Boolean(cp),
    // A caixa começa com o slug do pensador respondido, que pode não ser mais o Contraponto de hoje.
    contraponto_respondido: cp ? LENTES.find((l) => String(cp.caixa_id).startsWith(l.slug))?.nome || null : null,
    registrou_atrito: caderno.some((r) => r.conteudo_slug === "atrito-do-dia" && recente(r.created_at)),
    avancou_analise: ev("bloco_1_concluido", "bloco_2_concluido", "espelho_protocolo_ok", "video_parte_concluida").length > 0,
    leu_com_atencao: ev("leitura_engajada").length > 0,
    pratica_sem_cofre: Boolean(praticaSemCofre),
    regou_na_semana: Boolean(regou),
  };
}

/** Semente que só varia a frase que abre primeiro: muda por ciclo, lente e semana. */
export const seedStories = (cicloNum, slug) => hash(`${cicloNum}|${slug}|${semanaIso()}`);

/** Resultado do espelho de calibração sem as notas, com o critério em foco. */
export function espelhoParaStories(ciclo) {
  if (!ciclo?.bloco_c?.ccmet) return null;
  const e = espelho(ciclo.bloco_b, ciclo.bloco_c);
  return { ...e, foco: criterioFoco(ciclo.bloco_c, e) };
}

const PERMITIDOS = {
  lente: ["slug", "nome", "subtitulo", "frase_card"],
  contraponto: ["nome"],
  espelho: ["tipo", "foco", "errouGarantia", "perto", "alc"],
  tensao: ["modo", "forte", "fraco"],
  semanaResumo: [
    "concluiu_analise", "debate_slug", "concluiu_expedicao", "fez_microcalibracao", "direcao_micro", "participou_mural", "mural_foi_resposta",
    "respondeu_contraponto", "contraponto_respondido", "registrou_atrito", "avancou_analise", "leu_com_atencao", "pratica_sem_cofre", "regou_na_semana",
  ],
};
const so = (campos, obj) => (obj ? Object.freeze(Object.fromEntries(campos.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]))) : null);

/** A única coisa que chega ao card. Campo novo aqui exige rever a nota da janela e a seção 09 da Privacidade. */
export function montarWhitelistStories({ cicloNum = 1, lente, contraponto, habilidadeFoco, espelho: esp, tensao, semanaResumo = null, seed = 0 }) {
  return Object.freeze({
    cicloNum: Number(cicloNum) || 1,
    seed: Number(seed) || 0,
    habilidadeFoco: habilidadeDe(habilidadeFoco)?.v || null,
    lente: so(PERMITIDOS.lente, lente),
    contraponto: so(PERMITIDOS.contraponto, contraponto),
    espelho: so(PERMITIDOS.espelho, esp),
    tensao: so(PERMITIDOS.tensao, tensao),
    semanaResumo: so(PERMITIDOS.semanaResumo, semanaResumo),
  });
}

/* ---------- Seleção: whitelist -> card ---------- */
export const MODOS = [
  { k: "lente", t: "A Lente" },
  { k: "espelho", t: "O Espelho" },
  { k: "tensao", t: "Minha Tensão" },
  { k: "foco", t: "Meu Foco" },
  { k: "semana", t: "Semana" },
];

export function chaveEspelho(e) {
  if (e.tipo === "frente" && e.errouGarantia) return "frente_garantia";
  if (e.tipo === "rigor" && e.perto < 3) return "rigor_ajuste";
  const chave = `${e.tipo}_${e.foco}`;
  return ESPELHO_POOL[chave] ? chave : { frente: "frente_garantia", rigor: "rigor_ajuste" }[e.tipo] || "alinhada_forca_inferencial";
}

/** Primeira chave da fila com sinal na semana; null = semana vazia. */
export function chaveSemana(s) {
  if (!s) return null;
  if (s.concluiu_analise) return "concluiu_analise";
  if (s.concluiu_expedicao) return "concluiu_expedicao";
  if (s.fez_microcalibracao) return `micro_${s.direcao_micro}`;
  if (s.participou_mural) return "participou_mural";
  if (s.respondeu_contraponto) return "respondeu_contraponto";
  if (s.registrou_atrito) return "registrou_atrito";
  if (s.avancou_analise) return "avancou_analise";
  return s.pratica_sem_cofre || s.regou_na_semana || s.leu_com_atencao ? "constancia" : null;
}

// Chave, selo, subtítulo, frases e enquete do modo; null = sem dados para ele.
function base(w, modo) {
  const n = w.cicloNum;
  const treino = w.contraponto?.nome ? `Contraponto: ${w.contraponto.nome}` : w.lente.subtitulo;
  if (modo === "lente") return { chave: `lente_${w.lente.slug}`, selo: `LENTE DO CICLO ${n} · O FRUTO`, subtitulo: w.lente.subtitulo, frases: [`“${w.lente.frase_card}”`] };
  if (modo === "espelho") {
    if (!w.espelho) return null;
    const chave = chaveEspelho(w.espelho);
    let frases = ESPELHO_POOL[chave].f;
    // As duas primeiras afirmam que a pessoa acertou o limite do dado: só valem com os 3 alcances certos.
    if (chave === "rigor_ajuste" && w.espelho.alc < 3) frases = frases.slice(2);
    return { chave, selo: `ESPELHO DO CICLO ${n} · O FRUTO`, subtitulo: treino, frases, enquete: ESPELHO_POOL[chave].e };
  }
  if (modo === "tensao") {
    if (!w.tensao) return null;
    const chave = w.tensao.modo === "par" ? `${w.tensao.forte}_${w.tensao.fraco}` : w.tensao.modo;
    const frases = TENSAO_HABITOS[chave];
    return frases ? { chave, selo: `MINHA TENSÃO · CICLO ${n} · O FRUTO`, subtitulo: "Autoimagem em exame", frases: [frases].flat(), enquete: TENSAO_ENQUETE } : null;
  }
  if (modo === "foco") {
    const frase = FOCO_MATRIZ[w.habilidadeFoco]?.[w.espelho?.foco];
    if (!frase) return null;
    return { chave: `${w.habilidadeFoco}_${w.espelho.foco}`, selo: `CICLO ${n} · ${habilidadeDe(w.habilidadeFoco).trilha.toUpperCase()}`, subtitulo: treino, frases: [frase], enquete: FOCO_ENQUETE[w.habilidadeFoco] };
  }
  const s = w.semanaResumo;
  const chave = chaveSemana(s);
  if (!chave) return { chave: "semana_vazia", aviso: SEMANA_VAZIA };
  let frases = (chave === "concluiu_analise" && CARDS_POR_DEBATE[s.debate_slug]) || SEMANA_POOL[chave].f;
  // Quem só respondeu colegas não colocou a própria análise na mesa.
  if (chave === "participou_mural" && s.mural_foi_resposta) frases = frases.slice(1);
  if (chave === "respondeu_contraponto") {
    const nome = s.contraponto_respondido || w.contraponto?.nome || w.lente.nome;
    frases = frases.map((f) => f.replace("{contraponto.nome}", nome));
  }
  return { chave, selo: SEMANA_POOL[chave].selo, subtitulo: treino, frases };
}

/** Card pronto para desenhar. `indiceVariacao` conta os toques em "Outra frase", a partir da frase sorteada pela seed. */
export function resolverCardStories(whitelist, modo, indiceVariacao = 0) {
  const b = base(whitelist, modo);
  if (!b?.frases) return { disponivel: false, chave: b?.chave || null, avisoIndisponivel: b?.aviso || "" };
  const totalVariacoes = b.frases.length;
  const indiceAtual = (hash(`${whitelist.seed}|${modo}`) + indiceVariacao) % totalVariacoes;
  return {
    disponivel: true,
    selo: b.selo,
    titulo: whitelist.lente.nome,
    subtitulo: b.subtitulo,
    frase: b.frases[indiceAtual],
    enquete: b.enquete || null,
    totalVariacoes,
    indiceAtual,
    chave: b.chave,
    avisoIndisponivel: "",
  };
}
