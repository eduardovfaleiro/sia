# Eval da extração estruturada (ficha v2)

`gabarito-v2.json` tem 20 publicações reais (SINTER e Oportunidades Internacionais), escolhidas de propósito entre os
casos difíceis, com a ficha **esperada** de cada uma. O texto da fonte (`sourceText`: título + conteúdo em Markdown, o
mesmo do transform) vem junto, então o eval roda sem rede. A validação é o `parseFicha(ficha, sourceText)`
(`oportunidades.ficha.ts`).

Composição: 6 seleções da UFSC, 3 retificações ou prorrogações, 2 resultados, 3 notícias, 3 cursos ou descontos e
3 eventos ou prêmios. Publicações com nomes de estudantes ficaram de fora.

Rascunho preenchido pelo Claude; **precisa da revisão de uma pessoa** antes de valer como gabarito. Revise os itens com
`doubt` preenchido; `note` explica por que o caso é difícil.

## Regras da ficha v2

Regra geral: o que não é informado fica nulo ou lista vazia, nunca inventado. Todo campo é obrigatório e campo
desconhecido é recusado.

| Campo | Valor | Regra |
|---|---|---|
| `publicationKind` | `abertura`, `retificacao`, `resultado`, `noticia` | `abertura`: anuncia uma oportunidade. `retificacao`: muda ou prorroga uma oportunidade. `noticia`: não é oportunidade. `abertura` vira card; `retificacao` também vira quando a abertura não foi publicada (quem decide é o banco; a ficha só classifica). |
| `kind` | `intercambio`, `cursos_descontos`, `eventos_premios`, `auxilios` ou `null` | `intercambio`: o estudante vive uma experiência em outro país ou com uma instituição de fora, presencial ou online: semestre fora, summer school, estágio (inclusive virtual) ou graduação no exterior, com ou sem bolsa. `auxilios`: só paga um valor (bolsa, auxílio, ajuda de custo) a quem já estuda na UFSC e continua nela, sem ida ao exterior nem atividade com instituição de fora. `cursos_descontos`: idiomas, cursos online, proficiência, descontos. `eventos_premios`: congressos, palestras, concursos, chamadas de trabalhos e atividades na UFSC sem viagem, como apadrinhar estudantes estrangeiros. Obrigatório em abertura e retificação. Com `countries` só `BR` e `online: false`, a extração pede uma confirmação de `intercambio` e aceita se a IA mantiver. |
| `program` | `elap`, `outgoing`, `escala_grado`, `uhk`, `rwu`, `offenburg`, `phw` ou `null` | Bolsa específica vence o programa geral (RWU dentro do Outgoing é `rwu`). Só na inscrição do próprio programa: atendimento de dúvidas ou bolsa de universidade fora da lista é `null`. |
| `ufscSelection` | booleano | A inscrição ou a seleção passa pela UFSC/SINTER, mesmo que a escolha final seja de fora. |
| `opensAt` | `AAAA-MM-DD` ou `null` | Início das inscrições (com várias janelas, o da primeira). Não pode ser depois do prazo. "Prazos variam entre A e B" não informa a abertura. |
| `deadline` | `AAAA-MM-DD` ou `null` | O dia em que o estudante perde a chance se não fizer nada. Com várias etapas, o prazo da **primeira etapa obrigatória**; com janelas de inscrição independentes, o fim da **última**. Evento com data marcada e sem prazo de inscrição: o último dia do evento. Prorrogado: a data nova. Resultado, recurso, nomeação, pagamento posterior e início das aulas não contam. |
| `deadlineEvidence` | trecho literal ou `null` | Obrigatório com `deadline`, proibido sem. Tem que existir no texto (ignorando espaços, caixa e Markdown) e citar o dia do prazo (e o ano, se escrever o ano). |
| `countries` | códigos ISO 3166-1 alfa-2, sem repetição | Mesma regra da v1. |
| `scholarship` | `sim`, `nao`, `nao_informado` | Mesma regra da v1. |
| `audience` | `graduacao`, `pos_graduacao`, `docentes_pesquisadores`, `outros` | Mesma regra da v1. |
| `languages` | `ingles`, `espanhol`, `frances`, `alemao`, `italiano`, `mandarim`, `portugues`, `outro` | Idiomas ensinados ou certificados; só em `cursos_descontos`. |
| `online` | booleano | A atividade é toda à distância. Híbrido ou não dito: `false`. |
| `summary` | uma frase | Sempre preenchido. Sem nomes de estudantes. |
| `benefits` | lista | O que a pessoa recebe, nunca o que ela paga. |
| `eligibility` | uma frase ou `null` | Quem pode, com os mínimos que eliminam candidatos (nota ou índice, idioma, área). |
| `eligibleCourses` | lista | Cursos da UFSC aceitos; vazia se não restringe. |
| `steps` | lista | Como se inscrever. As datas das outras etapas ou janelas ficam aqui, e os custos do participante no item "Por sua conta: ...". |
| `vacancies` | inteiro positivo ou `null` | Número de vagas; `null` se o total é nacional ou dividido com outras instituições. |
| `contact` | e-mail ou `null` | E-mail da organização que aparece no texto (pode ser gmail), nunca o de um estudante. |
| `applyUrl` | `http(s)` ou `null` | Onde se inscrever, presente no texto (o `;jsessionid=...` pode ser cortado). Página só de informação ou edital não conta. |

Em `resultado` e `noticia` ficam vazios `kind`, `opensAt`, `deadline`, `deadlineEvidence`, `audience`, `languages`,
`benefits`, `eligibility`, `eligibleCourses`, `steps`, `vacancies` e `applyUrl`, com `scholarship: nao_informado` e
`online: false`. Continuam valendo `program`, `ufscSelection`, `countries`, `summary` e `contact`.

## Rodar o eval

`npm run eval:fichas` envia os casos ao modelo configurado nas variáveis `AI_*` (veja `.env.example`) e mostra o acerto
por campo, as divergências, as fichas inválidas (contam como erro em todos os campos), os tokens e o custo estimado.
Publicações de resultado não são enviadas e ficam fora da nota.
