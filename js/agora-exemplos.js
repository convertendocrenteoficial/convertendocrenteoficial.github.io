// Exemplos da Ágora: mostram como o espaço fica quando a turma ativar os cards.
// Vivem só aqui, no navegador: nada disto vai ao banco, entra em contagem ou aparece no Radar de verdade.
// Pessoas fictícias, sempre com o selo "Prévia". Só aparecem para quem ainda não ativou o próprio card,
// e somem da lente assim que ela tiver um membro real.

// Mesmos textos gravados por supabase/migrations/20261224120000_agora.sql. Valem enquanto o banco não responde
// (antes da migration) e no modo "Ver como membro novo"; depois, quem manda é o banco.
export const TEXTOS_LENTE = {
  socrates: ["Não engole conclusão sem fazer a segunda pergunta.", "Que pergunta você evita fazer a si mesmo?"],
  popper: ["Prefere saber o que derrubaria a própria ideia.", "O que faria você abandonar uma convicção que defende hoje?"],
  "tomas-de-aquino": ["Monta o melhor argumento do outro antes de responder.", "Qual é o melhor argumento contra algo em que você acredita?"],
  aristoteles: ["Quer as palavras definidas antes de a discussão começar.", "Que palavra as pessoas à sua volta usam sem definir?"],
  hume: ["Desconfia quando três casos viram regra geral.", "Que regra você criou a partir de poucas experiências?"],
  arendt: ["Usa a mesma régua para o próprio lado e para o outro.", "Que frase do seu grupo você já repetiu sem pensar?"],
  montaigne: ['Consegue dizer "ainda não sei" sem pressa de fechar.', "Sobre o que você ainda não sabe, e tudo bem?"],
  nietzsche: ["Separa o que conforta do que se sustenta.", "Que ideia sua conforta mais do que convence?"],
  spinoza: ["Ouve a crítica à ideia sem tomar como ataque.", "Que crítica doeu na hora e depois se mostrou útil?"],
  beauvoir: ["Trata mudar de ideia como trabalho, não como traição.", "Que roteiro pronto você parou de seguir?"],
  hipatia: ["Vai atrás da fonte antes de passar adiante.", 'Que "fato" você repetia até conferir a fonte?'],
  peirce: ["Leva a ideia para a mesa e deixa o grupo achar o furo.", "Que ideia sua melhorou depois que alguém discordou?"],
};

// lente, nome, estágio, área, profissão, formação, cidade, UF, tipo da frase, frase, ajudar, buscando, tipo da referência, referência, aberturas, resposta, retribui o "Ressoou"
const LINHAS = [
  ["socrates", "Lia", "broto", "educacao", "Professora de história", "Licenciatura em História", "Recife", "PE", "digerindo", "Quantas das minhas certezas são só hábito.", "Montar aula e conduzir roda de conversa", "Aprender a discordar sem perder a amizade", "livro", "Um romance que reli três vezes", ["papo_profundo", "minha_cidade"], "Se eu ainda escolheria a minha profissão hoje.", true],
  ["popper", "Caio", "raiz", "tecnologia", "Desenvolvedor", "Sistemas de Informação", "Campinas", "SP", "digerindo", "Testar a ideia antes de me apegar a ela.", "Programação e automação de tarefas", "Alguém para revisar meus argumentos", "filme", "Uma ficção científica dos anos 80", ["troca_profissional", "papo_profundo"], "Um caso em que ela previsse o contrário do que acontece.", false],
  ["tomas-de-aquino", "Rute", "tronco", "direito", "Advogada", "Direito", "Belo Horizonte", "MG", "quase_nao_converso", "Que o outro lado às vezes argumenta melhor.", "Escrita de textos claros e contratos simples", "Repertório em filosofia medieval", "livro", "Um diálogo antigo, cheio de anotações", ["papo_profundo"], "Que eu posso estar chamando costume de verdade.", true],
  ["aristoteles", "Davi", "broto", "engenharia", "Engenheiro civil", "Engenharia Civil", "Curitiba", "PR", "digerindo", "Metade das minhas brigas era sobre palavras.", "Planejamento de obra e de estudo", "Gente para um grupo de lógica", "musica", "Um disco instrumental para pensar", ["troca_profissional", "minha_cidade"], "Liberdade. Cada um fala de uma coisa.", false],
  ["hume", "Nina", "raiz", "saude", "Enfermeira", "Enfermagem", "Salvador", "BA", "digerindo", "O que eu generalizei cedo demais.", "Rotina de plantão e cuidado com o sono", "Entender estatística do zero", "filme", "Um documentário sobre erros médicos", ["minha_cidade", "papo_profundo"], "Que gente quieta não tem opinião. Errei feio.", true],
  ["arendt", "Téo", "broto", "comunicacao", "Jornalista", "Jornalismo", "São Paulo", "SP", "quase_nao_converso", "O quanto eu repito o meu próprio grupo.", "Entrevista, pauta e edição de texto", "Trocar fontes sobre política", "livro", "Uma reportagem que virou livro", ["troca_profissional", "minha_cidade"], "“Todo mundo sabe disso.” Eu não sabia.", false],
  ["montaigne", "Iara", "raiz", "psicologia", "Psicóloga", "Psicologia", "Florianópolis", "SC", "digerindo", "Ficar em paz com um “ainda não sei”.", "Conversar sobre ansiedade de ter opinião", "Escrever ensaios curtos", "livro", "Ensaios lidos fora de ordem", ["papo_profundo", "so_observando"], "Se mudar de cidade foi coragem ou fuga.", true],
  ["nietzsche", "Breno", "broto", "artes", "Ilustrador", "Autodidata", "Porto Alegre", "RS", "quase_nao_converso", "Que certas ideias só me serviam de abrigo.", "Desenho, capa e identidade visual", "Parceria para um zine de filosofia", "musica", "Uma sinfonia ouvida no escuro", ["troca_profissional"], "Que tudo acontece por um motivo.", false],
  ["spinoza", "Olga", "tronco", "ciencias", "Pesquisadora em biologia", "Mestrado em Biologia", "Brasília", "DF", "digerindo", "Escutar crítica sem preparar a defesa.", "Ler artigo científico sem sofrer", "Conversas sobre natureza e ética", "filme", "Um filme lento sobre o mar", ["papo_profundo", "minha_cidade"], "Que eu explicava para vencer, não para ser entendida.", true],
  ["beauvoir", "Malu", "broto", "negocios", "Dona de uma pequena loja", "Administração", "Goiânia", "GO", "digerindo", "Mudar de ideia em público e seguir de pé.", "Vendas e organização financeira simples", "Aprender a escrever melhor", "livro", "Uma autobiografia emprestada", ["troca_profissional", "minha_cidade"], "O de ter a vida resolvida aos trinta.", false],
  ["hipatia", "Ravi", "raiz", "estudante", "Estudante de física", "Física, 3º período", "Fortaleza", "CE", "quase_nao_converso", "Quantas coisas compartilhei sem conferir.", "Matemática básica e busca de fontes", "Alguém para estudar junto à noite", "filme", "Um filme sobre a corrida espacial", ["papo_profundo", "minha_cidade"], "Que a gente usa só dez por cento do cérebro.", true],
  ["peirce", "Cléo", "tronco", "servico_publico", "Servidora pública", "Ciências Sociais", "Belém", "PA", "digerindo", "Minhas ideias melhoram quando alguém aponta o furo.", "Mediação de conversa difícil", "Um grupo para testar hipóteses", "musica", "Um samba antigo sobre o tempo", ["papo_profundo", "troca_profissional"], "A de que consenso é sinal de acerto.", false],
];

const PREFIXO = "exemplo-";
export const ehExemplo = (id) => String(id || "").startsWith(PREFIXO);
export const EXEMPLOS = LINHAS.map((l) => {
  const [lente, nome, estagio, area, profissao, formacao, cidade, uf, frase_tipo, frase, posso_ajudar, buscando, referencia_tipo, referencia, aberturas, resposta, retribui] = l;
  return { card_id: PREFIXO + lente, exemplo: true, lente, nome, avatar: null, estagio, area, profissao, formacao, cidade, uf, frase_tipo, frase, posso_ajudar, buscando, referencia_tipo, referencia, aberturas, resposta, retribui, e_meu: false, mutuo: false };
});
const por = (id) => EXEMPLOS.find((e) => e.card_id === id);
export const respostasExemplo = (lente) => EXEMPLOS.filter((e) => e.lente === lente).map((e) => ({ ...e, id: e.card_id, texto: e.resposta }));

/* ---------- Efeitos de mentira: ficam só na memória desta página ---------- */
const marcas = {}; // card -> motivo
const fios = {}; // card -> situação
const mutuo = (e) => Boolean(marcas[e.card_id] && e.retribui);

export const apiExemplo = {
  abrir(id, minhaLente) {
    const e = por(id);
    const aberto = mutuo(e) || fios[id] === "aceito";
    return {
      ...e, minha_lente: minhaLente, mutuo: mutuo(e), meu_motivo: marcas[id] || null, fio: fios[id] || "nenhum",
      contatos: {
        abertos: [{ canal: "instagram", nivel: "public" }, ...(aberto ? [{ canal: "whatsapp", nivel: "mutual_only" }] : [])],
        condicionais: aberto ? [] : ["whatsapp"],
      },
    };
  },
  ressoar(id, motivo) {
    if (motivo) marcas[id] = motivo;
    else delete marcas[id];
    return { mutuo: mutuo(por(id)) };
  },
  puxarFio(id) {
    fios[id] = "enviado";
    return { ok: true };
  },
  responderFio(id, aceitar) {
    fios[id.replace(/^exemplo-fio-/, PREFIXO)] = aceitar ? "aceito" : "ignorado";
    return { ok: true };
  },
};

const pessoa = (lente) => {
  const { card_id, nome, avatar } = por(PREFIXO + lente);
  return { card_id, nome, avatar, lente, exemplo: true };
};
export function caixaExemplo() {
  const f = fios[`${PREFIXO}peirce`];
  return {
    ressonancias: [{ ...pessoa("socrates"), motivo: "visao", novo: true, mutuo: Boolean(marcas[`${PREFIXO}socrates`]) }, { ...pessoa("nietzsche"), motivo: "repertorio", novo: false, mutuo: false }],
    fios: f === "ignorado" ? [] : [{ ...pessoa("peirce"), id: "exemplo-fio-peirce", ancora: "busca", texto: "Vi o que você está buscando. Passei por isso no ano passado e tenho um material curto que ajudou. Quer trocar uma ideia?", status: f === "aceito" ? "aceito" : "pendente", novo: !f }],
    enviados: [{ ...pessoa("tomas-de-aquino"), ancora: "referencia", texto: "Também li esse diálogo. Que parte você mais anotou?", status: "enviado" }],
    indicacoes: [{ ...pessoa("arendt"), tipo: "livro", titulo: "Um livro de ensaios sobre pensar em público", nota: "Lembrei da sua frase de momento.", novo: true }],
  };
}

export function radarExemplo() {
  return {
    kpis: { cards_ativos: 12, aptos: 18, ressonancias: 27, fios_enviados: 9, fios_aceitos: 6, indicacoes: 11 },
    matriz: EXEMPLOS.map((e) => ({ lente: e.lente, area: e.area, n: 1 })),
    demandas: EXEMPLOS,
    cidades: EXEMPLOS.filter((e) => e.aberturas.includes("minha_cidade")).map((e) => ({ cidade: e.cidade, uf: e.uf, n: 1 })),
    ocultos: [],
  };
}
