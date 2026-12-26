import { readPublicUrl } from "@/shared/public-origin";
import { readMcpPublicUrl } from "./conectar-ia.config";
import { chatDemos, firstQuestion } from "./conectar-ia.demos";

export async function llmsText(): Promise<string> {
  const siteUrl = await readPublicUrl();
  const mcpUrl = await readMcpPublicUrl();

  return `# SIA · Oportunidades internacionais da UFSC

> Intercâmbios, bolsas, cursos, descontos e eventos internacionais para estudantes de graduação da Universidade Federal de Santa Catarina (UFSC), reunidos das publicações da SINTER, com prazo, requisitos, bolsa e texto dos editais. Gratuito e atualizado todo dia.

O SIA é um projeto independente, sem vínculo oficial com a UFSC. Os dados são organizados por IA e podem ter erros: confirme na publicação original, que tem link em cada oportunidade.

## Leitura rápida

- [Oportunidades em aberto, em texto](${siteUrl}/ia): requisitos, prazos, contatos e links oficiais numa página só

## Servidor MCP

Quem usa um assistente de IA com suporte a MCP pode conectar o SIA e perguntar direto na conversa.

- Endereço: ${mcpUrl}
- Transporte: Streamable HTTP, só leitura, sem login e sem custo
- Como conectar: ${siteUrl}/conectar-ia

Ferramentas:

- \`listar_oportunidades\`: oportunidades em aberto, com filtros; também mostra as encerradas
- \`ler_oportunidade\`: ficha completa, fontes e edições anteriores
- \`ler_edital\`: texto dos editais em PDF
- \`listar_universidades\`: universidades conveniadas com a UFSC
- \`salvar_na_agenda\`: links com o prazo e os lembretes já preenchidos no Google Agenda
- \`preparar_email\`: e-mail pronto para o contato oficial, que a pessoa revisa e envia
- \`acompanhar_prazos\`: agenda para assinar, com filtros por país, bolsa e tipo

Exemplos de perguntas:

${chatDemos.map((demo) => `- ${firstQuestion(demo)}`).join("\n")}

## Páginas

- [Oportunidades em aberto](${siteUrl}/): lista com filtros por país, bolsa, idioma e seleção da UFSC
- [Todas as oportunidades](${siteUrl}/?situacao=todas): inclui as encerradas
- [Conectar com IA](${siteUrl}/conectar-ia): passo a passo para o Claude e o ChatGPT
- [Conectar com agenda](${siteUrl}/conectar-agenda): prazos no Google Agenda ou no Calendário da Apple, todos ou um só
- [Mapa do site](${siteUrl}/sitemap.xml): endereço de cada oportunidade
`;
}
