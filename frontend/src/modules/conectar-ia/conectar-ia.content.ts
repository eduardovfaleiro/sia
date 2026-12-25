export type AiProvider = {
  id: string;
  name: string;
  settingsUrl: string;
  settingsLabel: string;
  helpUrl: string;
  availability: string;
  steps: string[];
  prefillsForm?: boolean;
};

export const CONNECTOR_NAME = "SIA UFSC";

export const aiProviders: AiProvider[] = [
  {
    id: "claude",
    name: "Claude",
    settingsUrl: "https://claude.ai/customize/connectors",
    settingsLabel: "Adicionar ao Claude",
    prefillsForm: true,
    helpUrl: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
    availability: "Funciona em todos os planos, inclusive o gratuito (que permite um conector personalizado).",
    steps: [
      "Clique no botão abaixo e faça login. O formulário abre já preenchido.",
      "Confira o endereço, escolha “No sign-in” (sem login) e clique em “Add”. Se aparecer “Continue”, clique antes.",
      "Numa conversa, clique no “+”, abra “Connectors” e ative o “SIA UFSC”.",
    ],
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    settingsUrl: "https://chatgpt.com/plugins",
    settingsLabel: "Abrir plugins do ChatGPT",
    helpUrl: "https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt",
    availability:
      "Segundo a OpenAI, só funciona no ChatGPT pela web e em planos Business, Enterprise ou Edu; o administrador do workspace pode bloquear.",
    steps: [
      "Abra a página de plugins do ChatGPT pelo botão abaixo.",
      "Clique no “+”, escolha “Add custom MCP server” e dê um nome, como “SIA UFSC”.",
      "Em “Connection”, cole o endereço do servidor, sem autenticação. Aceite o aviso de risco e clique em “Create as a plugin”.",
      "Numa conversa nova, digite @ e escolha o plugin do SIA. Repita o @ a cada pergunta nova.",
    ],
  },
];

export const suggestedQuestions = [
  "Quais intercâmbios com bolsa estão abertos?",
  "O que o edital do Escala Grado exige?",
  "Quais universidades da Alemanha têm convênio com a UFSC?",
];
