export type AiProvider = {
  id: string;
  name: string;
  settingsUrl: string;
  settingsLabel: string;
  helpUrl: string;
  availability: string;
  steps: string[];
};

export const aiProviders: AiProvider[] = [
  {
    id: "claude",
    name: "Claude",
    settingsUrl: "https://claude.ai/customize/connectors",
    settingsLabel: "Abrir conectores do Claude",
    helpUrl: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
    availability: "Funciona em todos os planos, inclusive o gratuito (que permite um conector personalizado).",
    steps: [
      "Abra a página de conectores do Claude pelo botão abaixo e faça login.",
      "Clique em “+ Add” e depois em “Add custom connector”.",
      "Cole o endereço do servidor, clique em “Continue”, escolha “No sign-in” (sem login) e clique em “Add”.",
      "Numa conversa, clique no “+”, abra “Connectors” e ative o conector do SIA.",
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

export const suggestedQuestion = "Quais oportunidades de intercâmbio estão abertas agora?";
