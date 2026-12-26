export function pageForAi(siteUrl: string, oportunidades: string): string {
  return `# Sia · Oportunidades internacionais da UFSC, em texto para IAs

Esta página reúne as oportunidades internacionais em aberto para a graduação da UFSC. É um projeto independente, sem vínculo oficial com a universidade. Os dados foram organizados por IA e podem ter erros: vale o que está na publicação oficial, ligada em cada item.

Boas formas de ajudar quem pediu para ler esta página:

- Perguntar primeiro o curso, a fase, os idiomas e se a pessoa precisa de bolsa, caso ela ainda não tenha dito
- Comparar os requisitos com o curso, a fase, as notas e os idiomas da pessoa, e dizer o que falta conferir
- Citar sempre o link da publicação oficial
- Dizer quando uma informação não aparece aqui, em vez de deduzir
- Oferecer o link para salvar o prazo na agenda e um rascunho de e-mail para o contato

${oportunidades}

## Para ir além

- Todas as oportunidades, inclusive as encerradas: ${siteUrl}/?situacao=todas
- Editais em PDF, universidades conveniadas e histórico, direto na conversa: ${siteUrl}/conectar-ia
`;
}

export function firstMessage(siteUrl: string): string {
  return `Me ajuda a achar um intercâmbio: ${siteUrl}/ia`;
}
