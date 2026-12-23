# Especificação · Anamnese Interativa + "Meu Perfil" (Meu Dossiê)

Referência permanente para as próximas sprints da Área de Membros de convertendocrente.com.br.
Versão 1 · 20/12/2026 · Ciclo 1 · Régua CC-MET 1.2-RC2.1.

Arquivos que implementam esta especificação:

| Arquivo | Papel |
| --- | --- |
| `supabase/migrations/20261220090000_anamnese_perfil.sql` | Tabelas, RLS, view anônima e RPC de admin |
| `anamnese.html` + `js/anamnese.js` | Anamnese Interativa (4 etapas, 16 itens) |
| `meu-perfil.html` + `js/meu-perfil.js` | Página "Meu Perfil" personalizada |
| `js/perfil-dados.js` | Itens da anamnese, gabaritos, trilhas e leitura do espelho (fonte única) |
| `perfil.css` | Visual do Meu Perfil e peças comuns às duas páginas |
| `css/anamnese.css` | Visual da Anamnese (ouro-âmbar) |
| `js/anamnese-sons.js` | Trilha ambiente e efeitos da Anamnese |
| `js/conteudos-membros.js` | Redireciona para a anamnese no primeiro acesso |
| `navegacao.js` | Atalho "Meu Perfil" no cabeçalho (foto/iniciais + selo da turma) |

---

## 1. Direção visual, animações e gatilhos de UX

- Estética: identidade editorial dark do site (fundo escuro profundo, detalhes em vermelho carmesim, bordas finas sutis, tipografia editorial de alto contraste, mobile-first). Visual de "dossiê intelectual exclusivo". **Zero confete, zero gamificação infantil.**
- Micro-animações em CSS/JS leve, todas desligadas com `prefers-reduced-motion`:
  - Transição suave entre etapas da anamnese (slide/fade), barra de progresso contínua no topo, cartões clicáveis com estado ativo elegante (escala sutil + borda vermelha).
  - Micro-feedback contextual de 1 linha ao avançar (ex.: "Ritmo registrado — vamos ajustar suas recomendações a isso").
  - Tela de transição de ~1,8 s ao clicar em "Gerar meu perfil" (Labor Illusion) com 3 frases sequenciais: "Calibrando sua Lente…", "Cruzando seu Espelho…", "Destravando Selo de Verificado…". Depois, o perfil entra com cards escalonados.
  - Preenchimento animado das 5 barras do CC-MET e do checklist do Protocolo de 5 Passos (Zeigarnik).
  - "Cofre da Convicção": texto privado borrado (blur) por padrão, botão "Revelar" (ícone de olho).
- Sons (`js/sons.js`, sintetizados com Web Audio, sem arquivos): "tic" ao escolher, virada de página ao avançar, sino em cada frase da montagem, acorde ao revelar o dossiê, deslize nas barras do CC-MET, check no Protocolo, trava no Cofre. Botão "Som / Sem som" nas duas páginas (padrão ligado, guardado em `cc-som`).
- Anamnese (desde a v65): identidade própria em ouro-âmbar sobre obsidiana, com índigo/safira no Desafio de Calibração. Uma pergunta por tela, na ordem da seção 5; os itens 13 e 14 ficam inteiros, cada um numa tela. Três planos: orbes, palco e balões/blocos 3D. A regra "borda vermelha" e os climas por etapa acima são da versão antiga.
- Som da Anamnese (`js/anamnese-sons.js`): trilha acústica que muda por etapa (violão de nylon, piano com feltro, contrabaixo pizzicato e kalimba; no máximo 3 notas juntas, sem som contínuo, volume até 0,08) e efeitos em Ré maior pentatônica. Só começa depois de um toque, segue `cc-som` e cala em segundo plano.

## 2. Regras inegociáveis de método (CC-MET 1.2-RC2.1) e LGPD

- Nunca exibir nota única/soma total, ranking entre membros ou rótulo de inteligência/crença.
- Os 5 critérios do CC-MET (Clareza, Relevância, Suficiência, Força Inferencial, Exatidão) aparecem **sempre separados**.
- Manter, restringir ou mudar uma convicção têm exatamente o mesmo peso visual e o mesmo valor.
- Linguagem pedagógica e construtiva ("hábito em prática", "ponto de treino"), nunca diagnóstico psicológico ("você tem viés X").
- LGPD (Art. 5º II e Art. 11): respostas do Bloco A (religião/trajetória) e a convicção livre (16b) são dados pessoais sensíveis.
  - Ficam em tabela própria (`anamnese_dados_sensiveis`) com RLS estrito `auth.uid() = user_id`.
  - Exigem checkbox de consentimento específico **desmarcado por padrão**.
  - Botão claro para pular, sem nenhum bloqueio de acesso.
  - Botão no rodapé do perfil para apagar esses dados em 1 clique, mantendo a conta ativa.

## 3. Banco de dados (Supabase, projeto `paerpofwmlgeiqjwltmf`)

RLS habilitado em todas as tabelas.

1. `perfis_membros`: `user_id` (PK, ref `auth.users`), `nome`, `avatar_url`, `turma`, `estagio` (default `'semente'`), `tempo_semanal`, `objetivo_comunidade`, `habilidade_foco`, `anamnese_ciclo_atual` (int default 0), `anamnese_concluida_em` (timestamptz), `updated_at`. RLS: só `auth.uid() = user_id`.
2. `anamnese_dados_sensiveis`: `user_id` (PK, ref `auth.users`), `consentimento_lgpd` (bool), `consentimento_em` (timestamptz), `posicao_atual`, `mudou_infancia`, `influencias` (text[]), `conviccao_em_exame` (text), `updated_at`. RLS estrito: só `auth.uid() = user_id` para SELECT/INSERT/UPDATE/DELETE. Nem o admin lê.
3. `anamnese_ciclos`: `id` (uuid PK), `user_id`, `ciclo_num` (int), `bloco_b` (jsonb, 7 itens), `bloco_c` (jsonb: alcance, 5 critérios CC-MET separados, justificativa curta, `confianca_pct`), `desfecho_conviccao` (`'manteve' | 'restringiu' | 'mudou'`, nullable), `desfecho_justificativa` (nullable), `created_at`. Único por (`user_id`, `ciclo_num`). RLS: só `auth.uid() = user_id`.
4. `progresso_conteudos`: `id` (uuid PK), `user_id`, `conteudo_slug`, `concluido` (bool), `protocolo_passos` (jsonb default `'{}'`), `updated_at`. Unique (`user_id`, `conteudo_slug`). RLS: só `auth.uid() = user_id`. O checklist do Cofre usa um registro por ciclo (`cofre-ciclo-1`, `cofre-ciclo-2`…).
5. View `vw_turma_pautas_anon`: contagens anônimas (sem `user_id` nem e-mail) de objetivos, tempo semanal, habilidades-foco e critérios CC-MET, para planejar pautas. Acesso só para `service_role` (revogada de `anon`/`authenticated`). O admin lê pela RPC `cc_turma_pautas_anon()`, que confere `cc_eh_admin()`.

### Formato do JSON

```json
// anamnese_ciclos.bloco_b — escala 1 a 6 (sem ponto neutro)
{ "i6": 1-6, "i7": 1-6, "i8": 1-6, "i9": 1-6, "i10": 1-6, "i11": 1-6, "i12": 1-6 }

// anamnese_ciclos.bloco_c
{
  "alcance": { "a": "possibilidade|frequencia|garantia", "b": "...", "c": "..." },
  "alcance_justificativa": "texto curto opcional (item 13)",
  "ccmet": { "clareza": 1-5, "relevancia": 1-5, "suficiencia": 1-5, "forca_inferencial": 1-5, "exatidao": 1-5 },
  "confianca_pct": 50-100
}

// progresso_conteudos.protocolo_passos (slug cofre-ciclo-1)
{ "p1": true, "p2": false, ... "p6": false }
```

## 4. Fluxo automático de entrada

- Logo após o login (Google ou código por e-mail), a página Conteúdos lê `perfis_membros.anamnese_ciclo_atual`.
- Se for 0 (ou não houver linha), redireciona para `anamnese.html`.
- Ao concluir: grava no Supabase, `anamnese_ciclo_atual = 1`, `anamnese_concluida_em = now()`, roda a transição de montagem do dossiê e leva direto para `meu-perfil.html`.
- Nos acessos seguintes, entra direto na Área de Membros; o cabeçalho mostra o atalho "Meu Perfil" (foto do Google ou iniciais + selo da turma).
- A anamnese tem um link discreto "Fazer depois", que só adia o redirecionamento nesta sessão do navegador (não bloqueia acesso a nada).

## 5. As 4 etapas da anamnese (16 itens)

Abertura: "Vamos montar o seu dossiê de estudo. Não medimos fé nem inteligência, e ninguém aqui é ranqueado contra ninguém — a única régua é a sua própria evolução."

### Etapa 1 — Seu Ritmo e Contexto (Bloco A)

- 4. "Quanto tempo real por semana você consegue dedicar sem se frustrar?" (< 30 min | 30 a 60 min | 1 a 2h | Mais de 2h)
- 5. "O que você mais busca aqui dentro?" (Aprender a argumentar | Entender minha fé/visão | Conversar com quem pensa diferente | Sair de dúvidas | Montar repertório)
- Bloco colapsável com cadeado: "Trajetória pessoal (100% opcional e privado)"
  - Checkbox desmarcado: "Autorizo salvar minhas respostas abaixo apenas para personalizar meu percurso privado (LGPD). Posso apagar com 1 clique quando quiser."
  - Botão secundário: "Pular bloco opcional e continuar"
  - Itens 1–3 só liberam com o checkbox marcado:
    1. "Hoje você se descreve como:" (Crente praticante | Crente sem igreja | Em dúvida | Sem religião | Outro | Prefiro não informar)
    2. "Essa posição é a mesma da sua infância?" (Sim | Mudou uma vez | Mudou mais de uma vez | Prefiro não informar)
    3. "O que mais influenciou sua posição atual?" (múltipla: Família | Igreja/comunidade | Leitura/estudo | Experiência pessoal | Amigos | Crise ou perda | Outro)

### Etapa 2 — Seus Hábitos de Raciocínio (Bloco B · 1 a 6, sem ponto neutro)

1 = Discordo totalmente → 6 = Concordo totalmente.

- 6. "Quando alguém critica uma convicção importante minha, costumo sentir como um ataque pessoal." (reverso no espelho)
- 7. "Quando ouço um argumento contra a minha posição, procuro reconstruir a melhor versão dele antes de responder."
- 8. "Exijo das ideias com que concordo o mesmo nível de prova que exijo das ideias de que discordo."
- 9. "Consigo dizer claramente que tipo de evidência ou argumento me faria revisar uma convicção importante."
- 10. "Se uma crença me traz paz ou sentido, isso já pesa mais para mim do que saber se ela se sustenta." (reverso no espelho)
- 11. "Antes de concluir algo sobre um grupo inteiro (crentes, ateus, igrejas), penso nos casos que não conheço."
- 12. "Sei explicar por que confio nas minhas principais fontes de informação — e em quais assuntos não confiaria nelas."

### Etapa 3 — Desafio Prático de Calibração (Bloco C)

- 13. Cenário: "Uma pesquisa entrevistou 200 universitários religiosos e constatou que 60% passaram a questionar ensinamentos da infância no primeiro ano de curso." Botões [Possibilidade] [Frequência] [Garantia]:
  - A) "A convivência universitária pode levar jovens religiosos a revisar crenças da infância." → Possibilidade
  - B) "Na amostra entrevistada, a maioria relatou questionamentos no primeiro ano." → Frequência
  - C) "Todo jovem religioso que entrar na universidade vai abandonar a fé." → Garantia
  - Campo opcional: "Em uma frase, onde a opção C passa do ponto?"
- 14. Régua CC-MET (pílulas 1 = fraco a 5 = forte, sem somar): "A maioria das pessoas adota a religião dos pais na infância; portanto, a crença religiosa dessas pessoas não pode ser verdadeira." Clareza | Relevância | Suficiência | Força Inferencial | Exatidão.
  - Referência pedagógica: Clareza alta e Exatidão plausível na premissa; Relevância, Suficiência e Força Inferencial baixas (falácia genética: a origem de uma ideia não prova sua falsidade).
  - Referência usada no código: Clareza 5, Relevância 2, Suficiência 1, Força Inferencial 1, Exatidão 4. "Perto da referência" = diferença de até 1 ponto.
- 15. Slider de confiança, 50% a 100%: "De 50% (chute) a 100% (certeza absoluta), qual sua confiança de que suas calibrações nos itens 13 e 14 acertaram o alvo?"

### Etapa 4 — Seu Compromisso de 90 Dias (Bloco D)

- 16a. "Qual habilidade você quer afiar neste primeiro ciclo de 90 dias?" (Ouvir o outro lado | Argumentar melhor | Checar fontes | Lidar com dúvida | Mudar de ideia sem culpa)
- 16b. Campo privado e opcional (mesma regra LGPD; fica trancado no Cofre): "Escolha 1 convicção sua que você aceita colocar na mesa nos próximos 90 dias (só você enxerga isso):"

## 6. Página "Meu Perfil"

1. **Hero do membro**: foto do Google ou monograma, nome, selo da turma, estágio (Raiz, Broto, Tronco ou Copa; ver docs/ponte-checkpoints.md), "Ciclo 1 · Dia X de 90" (contado de `anamnese_concluida_em`). Selo da trilha pela habilidade 16a e frase que liga o objetivo (5) à habilidade:
   - Ouvir o outro lado → "Trilha do Ciclo: Ouvir sem Armadura"
   - Argumentar melhor → "Trilha do Ciclo: Afiar a Argumentação"
   - Checar fontes → "Trilha do Ciclo: Curadoria de Fontes"
   - Lidar com dúvida → "Trilha do Ciclo: Habitar a Dúvida"
   - Mudar de ideia sem culpa → "Trilha do Ciclo: Revisar sem Culpa"
2. **Seu próximo passo recomendado**: pelo tempo (4) + objetivo (5). `< 30 min` → síntese em texto do Debate 03 (~10 min); `30 a 60 min` → síntese + trecho do vídeo; `1 a 2h` ou `+2h` → vídeo completo + análise HTML. CTA para `conteudos.html#analises`.
3. **Sua Régua CC-MET · Ciclo 1**: 5 barras independentes e animadas (item 14). Tocar abre nota explicando o critério e comparando com a referência da falácia genética. Nenhuma soma.
4. **Espelho de calibração (autoavaliação × prática)**: autoavaliação = média do Bloco B (itens 6 e 10 invertidos) + confiança; prática = acertos no item 13 (0–3) + critérios do item 14 perto da referência (0–5). Três leituras construtivas:
   - Calibração alinhada
   - Confiança à frente da prática (confiança alta e deslize na garantia/alcance ou na falácia genética → convite a desacelerar)
   - Rigor maior do que a confiança (acertou bem, confiança baixa → boa cautela epistêmica)
   - Mais 1 ponto forte (maior hábito do Bloco B ou acerto do Bloco C) e 1 hábito-foco (menor hábito do Bloco B) para os 90 dias.
   - Os números do espelho nunca viram nota única na tela; aparecem como frases.
5. **Cofre da Convicção em Exame**: cadeado, texto 16b borrado + "Revelar / Ocultar" (ou "Escolher uma convicção agora"). Checklist animado de 6 passos (1. Formular com precisão · 2. Identificar razões · 3. Delimitar alcance · 4. Procurar objeção · 5. Dizer o que faria mudar · 6. Repetir com a hipótese concorrente), progresso `X/6`, salvo em tempo real em `progresso_conteudos`. Nota discreta: ao fim dos 90 dias, registrar se manteve, restringiu ou mudou (mesmo valor para as 3).
6. **Selos pessoais e rodapé LGPD**: `Anamnese Ciclo 1` desbloqueado; `Primeiro Debate`, `Protocolo Completo` (acende com 6/6) e `Reavaliação 90d` bloqueados. Rodapé "Privacidade & LGPD" com "Apagar meus dados sensíveis (Bloco A e Convicção)" → modal de confirmação → DELETE em `anamnese_dados_sensiveis`, sem deslogar.

## Próximas sprints (ideias registradas, não implementadas)

- Tela de reavaliação aos 90 dias (Ciclo 2) gravando `desfecho_conviccao` e comparando ciclos.
- Selo "Primeiro Debate" ligado a `progresso_conteudos.concluido` do Debate 03.
- Painel de pautas para admin lendo `cc_turma_pautas_anon()`.

## PR 1 de 3 (20/12/2026): Caderno de Fricção, Modo Papel e LGPD

- **Tabela `caderno_friccao`** (migration `20261220120000_caderno_friccao.sql`): uma linha por caixa de reflexão de cada conteúdo (`user_id`, `conteudo_slug`, `caixa_id`, `lente`, `texto`), `UNIQUE(user_id, conteudo_slug, caixa_id)`, RLS com 4 políticas `auth.uid() = user_id`, anon sem acesso.
- **Ponte segura** (`js/conteudos-membros.js`): o documento da análise continua num iframe `sandbox="allow-scripts allow-popups"` (nunca `allow-same-origin`). O site injeta no HTML um script pequeno que só conversa por `postMessage`:
  - leitor → site: `{cc:"leitor", tipo:"pronto"|"salvar"|"tema"}`; site → leitor: `{cc:"site", tipo:"carregar"|"salvo"|"tema"}`.
  - O site aceita mensagem só se `event.source` for o iframe aberto agora, confere tipo e campos (`caixa` `^[A-Za-z0-9_-]{1,40}$`, texto ≤ 20.000, lente ≤ 160) e grava com a sessão do próprio membro. Texto vazio apaga a linha.
  - Vale para qualquer análise ou guia com `<textarea data-save="…">`: o HTML guardado no banco não precisa mudar.
- **Tema do leitor**: Escuro por padrão; "Modo Papel" pelo botão no topo do leitor ou pelo Papel/Noturno da própria análise. A escolha fica em `localStorage["cc-leitor-tema"]`.
- **Leitura longa**: texto de corpo `#E6E1DA` (`--texto-corpo`) no site e no escuro da análise; títulos continuam `#F3F1EF`/`#F5F3EF`.
- **Meu Perfil**: card "Meu Caderno de Fricção" (linha do tempo por conteúdo, filtro quando há mais de um, atalho `conteudos.html#ler=<slug>`), exportação `.md` e "Imprimir / Salvar PDF" (folha branca via `@media print`), com pergunta Incluir/Omitir o Cofre. "Apagar" agora apaga também o Caderno.

## PR 2 de 3 (20/12/2026): Microcalibração semanal (Pilar A)

- **Tabela `calibracoes`** (migration `20261220130000_calibracoes.sql`): `confianca_pct` 0–100, os 5 critérios CC-MET em colunas separadas (1–5), `acerto_alcance`, `semana` ISO (`2026-W51`), `respostas_json`; `UNIQUE(user_id, conteudo_slug)` (revisar = atualizar). RLS com 4 políticas `auth.uid() = user_id`. **Sem coluna de soma, nota total ou ranking.**
- **Exercícios por conteúdo:** `MICROCALIBRACOES` em `js/perfil-dados.js`, por slug (`debate-03-a-mesma-regua`): frase de alcance + gabarito + porquê de cada opção, argumento inédito, referência e leitura por critério. Para um debate ou guia novo, basta acrescentar uma entrada com o mesmo formato.
- **Painel** (`js/conteudos-membros.js`): faixa "Microcalibração · ~60s" embaixo do leitor, fora do iframe. São 3 passos (Alcance, Régua CC-MET e Calibração com slider 0–100%) e depois vem a devolutiva explicativa: o porquê do alcance, a leitura de cada critério separando efeito prático de sustentação inferencial, e a direção da calibração. Se o membro já respondeu, abre direto no resumo, com "Revisar minhas respostas".
- **Direção da calibração** (`direcaoCalibracao`): prática = metade alcance, metade critérios perto da referência (até 1 ponto). Se confiança − prática > 0,25, o resultado é "frente"; se prática − confiança > 0,2, é "rigor"; senão, "alinhada". Os números ficam só no código; a tela mostra frases.
- **Meu Perfil:** a régua mostra, por critério, a barra da Entrada (anamnese) e a da Última calibração, cada uma com a sua referência, e um selo de tendência pela **distância até a referência** ("Mais perto", "Mesma distância", "Mais longe"), porque os argumentos são diferentes. O Espelho ganha o bloco da microcalibração mais recente. Entra o selo novo "1ª Calibração Semanal". "Apagar" inclui `calibracoes`.

## PR 3 de 3 (20/12/2026): Mural da Turma · Investigação Recíproca (Pilar C)

- **Banco** (já aplicado; arquivos `20261220150000_mural_turma.sql` e `20261220140000_seguranca_funcoes_trigger.sql`, vindos das PRs #35 e #34 de outra sessão):
  - `mural_posts` (chave de turma = `turma_id` bigint, a mesma de `turma_membros`) e `mural_reacoes` (`UNIQUE(post_id, user_id, tipo)`).
  - Trava `cc_mural_guardar_campos`: não-admin não marca destaque nem oculta, e só muda o texto. As respostas ficam em 1 nível e precisam ser da mesma turma e do mesmo conteúdo.
  - RLS por turma com `cc_tem_acesso_turma`. Só o autor apaga o próprio post.
  - Leitura pela função `cc_mural_listar(p_turma_id, p_conteudo_slug)`, que devolve só nome de exibição, foto e estágio, mais `reacoes_presentes` / `minhas_reacoes`, sem contagem.
- **Interface** (`js/mural.js`, montado por `js/conteudos-membros.js`): faixa "Mural da Turma" embaixo da Microcalibração. Só uma das duas fica aberta por vez.
  - Formulário com 1 tag obrigatória e a explicação da tag escolhida.
  - "Investigar resposta" em 1 nível, só com Examinar premissa, Testar consequência ou Pedir fonte.
  - 4 reações em pílula, sem números: "presente" quando alguém usou, "minha" em destaque.
  - Filtros Todos, Pauta da Turma e por tag. A ordem é cronológica, com os mais recentes primeiro e as respostas em ordem de chegada.
  - Admin: "Destacar como Pauta da Turma" e "Ocultar".
- **Tags e reações** ficam em `MURAL_TAGS` / `MURAL_REACOES` (`js/perfil-dados.js`).
- **Meu Perfil:** selos "Investigação Recíproca" (respondeu a um colega) e "Pauta da Turma" (contribuição destacada), e o card "Minhas contribuições no Mural" com apagar. "Apagar meus dados" inclui `mural_reacoes` e `mural_posts`.

## PR 4 (20/12/2026): 12 Lentes Filosóficas, Contraponto de Treino e Card para Stories

- Dados: `LENTES` (12, textos fixos aprovados), `calcularLenteDoCiclo(perfil, ciclo, calibracoes)` e `contrapontoDe(lente, ciclo, cal)` em `js/perfil-dados.js`.
- Regra dura: o cálculo usa só Bloco B (hábitos), Bloco C (alcance e critérios CC-MET, sempre separados), Bloco D (habilidade-foco) e `calibracoes`. Nunca `anamnese_dados_sensiveis`.
- Pesos (afinidade, empate pela ordem fixa de `LENTES`, sem sorteio): hábito 5–6 soma v−3, hábito 4 soma 1; habilidade-foco +3 na lente principal e +1 na secundária; alcance 3/3 Hume +2; cada critério perto da referência +1 na lente do critério; 4+ critérios perto Sócrates +2; espelho rigor Montaigne +2, alinhada Peirce +3; calibração mais recente +1 por sinal. Simulação de 3000 perfis: as 12 lentes aparecem.
- A lente fica estável no ciclo: gravada em `anamnese_ciclos.lente_slug` e `perfis_membros.lente_atual` ao concluir a anamnese (ou no primeiro acesso ao perfil). O contraponto é recalculado a cada visita (calibração mais recente > anamnese > hábito mais fraco); sem ponto fraco, vale o contraponto clássico da lente.
- Resposta ao contraponto: `caderno_friccao` com `conteudo_slug = contraponto-ciclo-<n>` e `caixa_id = <slug do pensador>`.
- Card para Stories: `js/card-stories.js`, canvas 1080×1920 no aparelho; só nome, subtítulo e frase da lente. Retratos esperados em `assets/filosofos/<slug>.webp` (retrato vertical); sem arquivo, monograma.
- Mural: `cc_mural_listar` devolve `autor_lente`; pílula "Estágio · Lente". Admin pode apagar (policy `cc_mural_posts_delete` com `cc_eh_admin()`).
