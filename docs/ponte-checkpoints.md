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

## PR C: os marcos vão para o banco (gamificação epistêmica)

Migration: `supabase/migrations/20261221120000_gamificacao_epistemica.sql`. Código: `js/telemetria.js` (eventos e créditos)
e `js/gamificacao.js` (Sementes, Pautas, Destaques, Expedições, Próximo Passo e painel admin).

| origem | evento em `eventos_jornada` | Sementes (`creditar_semente_marco`) |
| --- | --- | --- |
| `bloco_1_concluido` | `bloco_1_concluido` (alvo = slug) | +1 (`bloco_1`) |
| `bloco_2_concluido` | `bloco_2_concluido` | +1 (`bloco_2`) |
| `espelho_protocolo_ok` | `espelho_protocolo_ok` | +1 (`espelho_protocolo`) |
| `exercicio_transferencia_ok` | `exercicio_transferencia_ok` | +2 (`exercicio_transferencia`) |
| `exercicio_destravado` | (só local) | — |
| Microcalibração salva | `micro_concluida` | +1 (`micro`) |
| Expedição concluída | `expedicao_concluida` (alvo = slug da expedição) | +3 (`expedicao`) |
| 70% de um capítulo do vídeo | `video_parte_concluida` (alvo = `slug:id`) | — |
| 3 min com o documento aberto | `leitura_engajada` | — |
| Caderno salvo / Cofre revelado / Contraponto salvo | `caderno_salvo` / `cofre_revisitado` / `contraponto_respondido` | — |
| Ouvir frase / Card para Stories | `lente_audio_ouvido` / `stories_gerado` (alvo = lente) | — |
| Post no Mural / Semente recebida | `mural_postado` / `mural_reacao_recebida` (só pela RPC) | +1 ao autor (`semente_recebida`) |

- Teto: 5 por debate, 10 por semana (segunda 00:00, Brasília). Acima do teto o crédito fica para depois: ao abrir o app,
  `sincronizarJornada()` reenvia os marcos locais (`cc-progresso-debates`), as microcalibrações e as expedições concluídas.
- Progresso em qualquer aparelho: ao abrir o app, `conciliarProgresso()` traz de `eventos_jornada` os marcos feitos em outro
  aparelho. Debate já enviado que sumiu do banco foi apagado pela pessoa em outro aparelho, e sai do aparelho local também.
- Nunca vai texto do membro para `eventos_jornada` (`meta` só aceita marcadores curtos).
- Sem a migration, tudo falha em silêncio e as novidades ficam escondidas.

## Sementes: boas-vindas, festa e turmas

- `receber_semente_boas_vindas()`: 1 Semente por conta com turma liberada, uma única vez. O app chama em `sincronizarJornada`.
- Todo crédito confirmado pelo banco chama `festejarSemente(motivo, n)` (js/semente-festa.js). A fila `cc-membros-festa` (sessionStorage) sobrevive à troca de página.
- `pautas_votacao.turma_id`: turma que vê e vota; vazio = todas. `destaques_mesa_listar()` só devolve destaques de análises que a pessoa pode ler.

## Estágios do membro e frutos

- Iguais em todas as turmas: Raiz (Anamnese), Broto (reflexão no Caderno e um debate concluído), Tronco (6 passos do Cofre, microcalibração e resposta a um colega no Mural), Copa (reavaliação do fim dos 90 dias). Cada um pede os anteriores.
- Frutos: na Copa, cada ciclo de 90 dias fechado com a reavaliação (`ciclos_historico`, `numero_ciclo` >= 2) vale 1. O primeiro vem junto com a Copa. Só a própria pessoa vê.
- `meu_estagio(p_zerar)` calcula, guarda em `perfis_membros.estagio` e devolve estágio, passos e frutos. Nunca desce, a não ser com `p_zerar` (depois de "Apagar tudo"). O app não consegue gravar a coluna (gatilho `cc_perfis_estagio_guarda`).
- `estagio = 'semente'` é o valor antigo e quer dizer "ainda sem estágio": nada aparece. Sementes não contam para o estágio.
