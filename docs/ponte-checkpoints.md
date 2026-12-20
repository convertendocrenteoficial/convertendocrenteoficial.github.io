# Ponte padrão de checkpoints e leitor sincronizado (Debates Temáticos)

Molde para todos os próximos debates. O HTML de cada análise continua fora do GitHub
(vem do banco, `conteudos.conteudo_json.html`, ou do Storage). Nada aqui exige mudar o banco.

## Como funciona

- O site abre o HTML num iframe `sandbox="allow-scripts allow-popups"` (sem `allow-same-origin`) e
  injeta no `srcdoc` dois scripts: a ponte do Caderno (já existente) e `SCRIPT_CHECKPOINTS`
  (`js/leitor-percurso.js`). Esse script só observa o documento; não muda nada nele.
- O `<html>` recebe `data-cc-debate="<slug>"`, que volta em cada mensagem como `debate`.
  O site ignora esse campo e usa sempre o slug do leitor aberto.

## Mensagens (leitor → site), todas `{cc:"leitor", debate, ...}`

| tipo | campos | quando |
| --- | --- | --- |
| `checkpoint_mapa` | `chaves: string[]` | ao carregar: quais marcos este documento consegue emitir |
| `checkpoint` | `chave`, `meta: {}` | uma vez por marco atingido |
| `questoes_abertas` | `itens: string[]` (até 6, 300 caracteres cada) | ao carregar |
| `tese_pronta` | `texto`, `classe`, `evidencia` | Etapa B da Seção 7 completa (reenviada se mudar) |

Site → leitor (novo): `{cc:"site", tipo:"ir", alvo:"<id da seção>"}` rola até a seção.
O contrato anterior (`pronto`, `salvar`, `tema`, `carregar`, `salvo`) não mudou.

## Marcos e seletores do template

| chave | condição |
| --- | --- |
| `bloco_1_concluido` | rádios `name="p1"`, `p2`, `p3` marcados e os 5 critérios da Régua `#ruler` (`input[name="cr"]`, ids `cr0`…`cr4`) vistos |
| `bloco_2_concluido` | `name="p4"` marcado e o fim de `#checagens` e de `#produtos` passou pela tela |
| `espelho_protocolo_ok` | uma reflexão `textarea[data-save="l1|l2|l3"]` com 10+ caracteres e os 5 `[data-step]` marcados |
| `exercicio_destravado` | `details#fbd` aberto com `name="opt"` marcado e `#just` com 10+ caracteres |
| `exercicio_transferencia_ok` | destravado + `#claim` (10+), `name="cls"` marcado e `#evid` (5+) |

Questões em aberto: `.open > div` (o `<small>` de rótulo é descartado).
Seções usadas pelo Percurso: `#contexto`, `#checagens`, `#espelho`; o botão do aviso do vídeo vai para `#exercicio`.
Se um seletor faltar, o marco correspondente simplesmente não entra no mapa.

Diferença em relação ao pedido original: no HTML real, as pausas são grupos de rádio
`name="p1".."p4"` dentro de `div[data-pause]` (não há ids `p1..p4`), `cls` é `name="cls"` dentro de `#cls`,
e não existe o texto "Etapa B": a Etapa B é o bloco `#task` (`#claim`, `cls`, `#evid`).

## Progresso local

`localStorage["cc-progresso-debates"]` =
`{ "<user id>": { "<slug>": { "checkpoints": { "<chave>": "<ISO>" }, "atualizado": "<ISO>" } } }`.
Pronto para sincronizar com o Supabase numa PR futura.

## Vídeo com capítulos (opcional por debate)

No item do debate (em `conteudo_json` no banco ou no item de mesmo `slug` em `conteudos.json`):

```json
"capitulos": [{"id":"p1","titulo":"1. Contexto e Régua","inicio":0}],
"pausa_antes_exercicio": 233,
"errata_video": "texto curto",
"alvo_exercicio": "exercicio"
```

Com `youtube_id`, o leitor mostra a faixa "Vídeo do debate" (YouTube IFrame Player API, host
youtube-nocookie). Na `pausa_antes_exercicio`, se `exercicio_destravado` ou `exercicio_transferencia_ok`
ainda não existir no progresso, o vídeo pausa e mostra o aviso com "Ir para o Exercício 7" e
"Assistir fecho mesmo assim". Se a API não carregar, entra um player simples sem trava.
