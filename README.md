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
| analises/ | As análises interativas publicadas, uma página por análise |
| proposta.html | Manifesto, o que a comunidade faz, o que não faz e as três regras de honestidade |
| entrar.html | Como entrar, com o botão do formulário |
| perguntas.html | Perguntas frequentes (o endereço perguntas.html#debate já abre a pergunta certa) |
| privacidade.html | Privacidade e aviso de 18+ |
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
| _src/ | Moldes que geram as páginas, a ficha de cada conteúdo (conteudos.json) e os HTMLs originais das análises. O site não mostra essa pasta, mas ela aparece no repositório, que é público |

Os arquivos lora-400.woff2, lora-400-italic.woff2 e lora-600.woff2 eram da versão anterior e não são mais usados. Dá pra apagar.

## Como as páginas são montadas

Cabeçalho, menu e rodapé ficam num lugar só: `_src/molde.html`. O texto de cada página fica em `_src/paginas/`. O comando abaixo junta tudo e gera os arquivos .html da raiz:

    python3 _src/build.py

Mudou cabeçalho, menu ou rodapé? Muda só no molde e roda o comando: as sete páginas saem iguais.

Correção pequena de texto também pode ser feita direto no .html da raiz, pelo lápis do GitHub. Nesse caso, faça a mesma correção em `_src/paginas/`, senão ela some na próxima vez que o comando rodar.

## Como colocar uma análise nova em Conteúdos

1. Confira se o material não tem nome, telefone, @, print, horário de fala ou relato pessoal de membro.
2. Salve o HTML da análise em `_src/analises/`, com um nome curto (ex.: `debate-04-tema.html`). Só coloque ali o que já pode ser público: o repositório inteiro, inclusive `_src`, é aberto.
3. Em `_src/conteudos.json`, copie a ficha que já existe e troque título, resumo, datas, tempo de leitura e o arquivo (`analises/debate-04-tema.html`). Deixe `"status": "publicado"`.
4. Rode `python3 _src/build.py`. Ele copia a análise pra pasta `analises/` sem mexer no texto dela, acrescenta só a barra de volta ao site, o ícone e as informações de compartilhamento, e atualiza conteudos.html e o sitemap.
5. Suba o que mudou: conteudos.html, sitemap.xml e as pastas `analises` e `_src`.

## Como atualizar pelo GitHub

Abra o arquivo, toque no lápis, edite e salve em "Commit changes". Pra trocar vários arquivos de uma vez, use "Add file" → "Upload files" e arraste os arquivos novos: os que têm o mesmo nome são substituídos. O site atualiza sozinho em alguns minutos.

## Voltar uma versão

Todo envio fica guardado no histórico. Em "Commits", abra o envio anterior, veja o arquivo como era e copie o conteúdo de volta.

## Domínio próprio (depois)

Em Settings → Pages → Custom domain, digite o domínio e salve. Depois, no painel do domínio, configure o DNS apontando pro GitHub. Por último, troque o endereço da linha SITE em `_src/build.py` pelo domínio novo e rode o comando de novo, pra atualizar os links de compartilhamento, o sitemap e o robots.txt.
