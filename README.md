# Convertendo Crente · site

Site do Convertendo Crente, com a parte da comunidade Fruto. É um site estático (HTML e CSS), publicado pelo GitHub Pages. Não precisa instalar nada pra ele funcionar.

## Regra que não muda

Este repositório é público: qualquer pessoa na internet consegue ver tudo o que está aqui. Esconder um link ou um botão não protege um arquivo. Por isso, nunca suba:

- nomes, telefones, @ ou prints de membros
- respostas ou planilhas do formulário
- exportações do WhatsApp
- análises ou sínteses que citam membros
- material pago ou exclusivo (fica no Kiwify)
- listas de pedidos pendentes

Antes de cada atualização, confira se nada disso entrou.

## Páginas

| Arquivo | O que é |
| --- | --- |
| index.html | Início: a proposta da página, a cruz invertida e os caminhos (comunidade, marca, posts) |
| o-fruto.html | A comunidade Fruto: as quatro entradas, por que levar a sério e como é a semana |
| conteudos.html | Lista das análises e materiais abertos a qualquer pessoa |
| analise-*.html | As análises interativas publicadas, uma página por análise |
| proposta.html | Manifesto, o que a comunidade faz, o que não faz e as três regras de honestidade |
| entrar.html | Como entrar, com o botão do formulário |
| instagram.html | Página antiga do Instagram, com a animação. Saiu do menu em 15/12/2026: o ícone do Instagram agora abre direto o perfil @convertendocrente |
| perguntas.html | Perguntas frequentes (o endereço perguntas.html#debate já abre a pergunta certa) |
| privacidade.html | Privacidade e aviso de 18+ |
| anamnese.html | Área de Membros: Anamnese Interativa do Ciclo 1 (4 etapas). Visual em css/anamnese.css, sons em js/anamnese-sons.js. Spec em docs/spec-anamnese-perfil.md |
| meu-perfil.html | Área de Membros: "Meu Perfil", o dossiê personalizado de cada membro |
| agora.html | Área de Membros: "Ágora", o mapa das lentes e as conexões entre membros. Código em js/agora*.js, visual em css/agora.css, banco em supabase/migrations/20261224120000_agora.sql |
| 404.html | Página que aparece quando alguém digita um endereço que não existe |

## Outros arquivos

| Arquivo | O que é |
| --- | --- |
| style.css | Visual do site. Cores, fontes e espaços ficam no topo, em variáveis |
| og.jpg | Imagem que aparece quando alguém compartilha o link no WhatsApp ou no Instagram |
| sitemap.xml, robots.txt | Ajudam o Google a encontrar as páginas |
| marca-480.webp, marca-128.webp | Logo da página |
| favicon-64.png, apple-touch-icon.png | Ícone da aba e do atalho no celular |
| fruto.svg | Miolo de maçã, símbolo da comunidade |
| *.woff2 | Fontes Bodoni Moda (títulos), Inter (texto) e Grenze Gotisch (nome da marca), servidas daqui mesmo |
| fontes-licenca.txt | Licença das fontes (SIL Open Font License) |
| navegacao.js | Código do menu, usado por todas as páginas: faixa de ícones do celular, arrastar o dedo para trocar de página e o aviso de análise nova |
| conteudos.json | Ficha de cada análise que aparece em Conteúdos |
| video-*.mp4, video-*-capa.webp | Vídeo de cada análise e a imagem que aparece antes do play |
| _src/ | Moldes que geram as páginas e os HTMLs originais das análises. O site não mostra essa pasta, mas ela aparece no repositório, que é público |

Os arquivos lora-400.woff2, lora-400-italic.woff2 e lora-600.woff2 eram da versão anterior e não são mais usados. Dá pra apagar.

## Como as páginas são montadas

Cabeçalho, menu e rodapé ficam num lugar só: `_src/molde.html`. O texto de cada página fica em `_src/paginas/`. O comando abaixo junta tudo e gera os arquivos .html da raiz:

    python3 _src/build.py

Mudou cabeçalho, menu ou rodapé? Muda só no molde e roda o comando: as sete páginas saem iguais.

Correção pequena de texto também pode ser feita direto no .html da raiz, pelo lápis do GitHub. Nesse caso, faça a mesma correção em `_src/paginas/`, senão ela some na próxima vez que o comando rodar.

## Como colocar uma análise nova em Conteúdos

A página Conteúdos tem duas seções: Análise espelho do debate temático (tema escolhido na enquete) e Guia de leitura e fricção (debate do guia do livro). A lista sai do arquivo conteudos.json, então dá pra fazer tudo pelo GitHub:

1. Confira se a análise não tem nome, telefone, @, print, horário de fala ou relato pessoal de membro.
2. Suba o HTML da análise junto com os outros arquivos, com nome começando por `analise-`, curto e sem espaço (ex.: `analise-debate-04.html`). Não precisa de pasta.
3. Abra conteudos.json, toque no lápis e cole uma ficha nova logo depois do `[` da primeira linha, com vírgula no fim. Em "serie", use "debate" pra Análise espelho do debate temático ou "leitura" pro Guia de leitura e fricção. "data" fica no formato ano-mês-dia e serve pra ordenar.
4. Salve. A análise aparece sozinha na seção certa.

Por 14 dias a partir da "data", a análise nova ganha o selo "Novo" em Conteúdos, um pontinho vermelho no ícone Conteúdos do menu e o botão de baixo da página Conteúdos passa a levar direto a ela. A página inicial sempre mostra a análise mais recente logo abaixo da frase principal. Tudo isso sai do conteudos.json, sem mexer em mais nada. O prazo de 14 dias fica no topo da parte de novidades em navegacao.js (DIAS_NOVO) e em conteudos.html.

Se mandar o HTML pro Claude, ele faz isso e ainda acrescenta a barra de volta ao site no topo da análise (o original fica em `_src/analises/`).

## Como atualizar pelo GitHub

Abra o arquivo, toque no lápis, edite e salve em "Commit changes". Pra trocar vários arquivos de uma vez, use "Add file" → "Upload files" e arraste os arquivos novos: os que têm o mesmo nome são substituídos. O site atualiza sozinho em alguns minutos.

## Voltar uma versão

Todo envio fica guardado no histórico. Em "Commits", abra o envio anterior, veja o arquivo como era e copie o conteúdo de volta.

## Domínio próprio (depois)

Em Settings → Pages → Custom domain, digite o domínio e salve. Depois, no painel do domínio, configure o DNS apontando pro GitHub. Por último, troque o endereço da linha SITE em `_src/build.py` pelo domínio novo e rode o comando de novo, pra atualizar os links de compartilhamento, o sitemap e o robots.txt.
