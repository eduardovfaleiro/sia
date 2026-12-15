# Eval da extração estruturada (ficha v1)

`gabarito.json` tem 30 posts reais do banco de dev com a ficha **esperada** de cada um. Ele serve para medir a
extração com IA: roda-se o modelo nos mesmos posts e compara-se campo a campo.

Amostra: posts vigentes sorteados de forma fixa (`md5(id || 'sia-gabarito-v1')`), puxada para os recentes:
10 de 2026, 5 de 2025, 3 de 2024, 4 de 2023, 4 de 2022 e 4 anteriores.

Rascunho preenchido pelo Claude; **precisa da revisão de uma pessoa** antes de valer como gabarito. Os casos de dúvida
estão no campo `note`.

## Regras da ficha v1

| Campo | Valor | Regra |
|---|---|---|
| `countries` | lista de códigos ISO 3166-1 alfa-2 (`IT`, `BR`), sem repetição, em ordem alfabética | Onde a atividade acontece, inclusive o Brasil (`BR`). Sem local físico (online, publicação): o país da instituição organizadora, se o post disser. Organismo de vários países ou nada dito: lista vazia. |
| `deadline` | `AAAA-MM-DD` ou `null` | O **último** prazo para o participante se inscrever, candidatar ou submeter trabalho. Datas do evento, do resultado ou do início não contam. Sem ano no texto: o primeiro ano que faz sentido a partir da publicação. Sem prazo, ou "varia conforme a vaga": `null`. |
| `scholarship` | `sim`, `nao` ou `nao_informado` | `sim`: quem se inscreve recebe algum apoio financeiro (bolsa, auxílio, passagens, hospedagem, isenção de taxas). `nao`: o post diz que o participante paga (taxas, custos), mesmo com desconto. `nao_informado`: o post não fala disso. Prêmio de concurso não é bolsa. |
| `audience` | subconjunto de `graduacao`, `pos_graduacao`, `docentes_pesquisadores`, `outros` | Quem pode se inscrever. "Estudantes" sem nível: `graduacao` e `pos_graduacao`. Aberto a qualquer pessoa: os quatro. Servidores, profissionais, empresas, recém-formados: `outros`. Nada dito: lista vazia. |

`fichas-haiku-v1.jsonl` tem as fichas dos 463 posts extraídas pelo Claude Haiku 5.5 (esforço baixo, 46 posts por
chamada). O modelo escreveu os países por nome; eles foram convertidos para o código ISO depois, por uma tabela fixa.
