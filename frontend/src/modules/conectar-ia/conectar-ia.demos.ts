export type ChatStep =
  | { kind: "question"; text: string }
  | { kind: "tool"; name: string; label: string; result: string }
  | { kind: "action"; title: string; detail: string; action: string }
  | { kind: "answer"; lines: { text: string; item?: boolean }[] };

export type ChatDemo = { id: string; label: string; steps: ChatStep[] };

export const chatDemos: ChatDemo[] = [
  {
    id: "quando-abre",
    label: "Quero ir com bolsa",
    steps: [
      { kind: "question", text: "Quero fazer um intercâmbio com bolsa, mas nunca sei quando abre 😩 Me ajuda?" },
      {
        kind: "tool",
        name: "listar_oportunidades",
        label: "Procurando intercâmbios com bolsa",
        result: "inclusive os que já encerraram",
      },
      {
        kind: "tool",
        name: "ler_oportunidade",
        label: "Comparando as datas",
        result: "4 períodos de inscrição",
      },
      {
        kind: "answer",
        lines: [
          { text: "Um bom para você: um semestre na América do Sul, com ajuda para viagem, moradia e alimentação." },
          { text: "Ele tem aberto duas vezes por ano, por cerca de um mês:" },
          { text: "No fim de abril", item: true },
          { text: "No fim de setembro", item: true },
          { text: "Se o padrão continuar, a próxima chance é no fim de abril. Ainda não há data oficial." },
        ],
      },
      { kind: "question", text: "Me lembra quando estiver perto? E o que já dá para adiantar?" },
      {
        kind: "tool",
        name: "ler_edital",
        label: "Lendo o último edital",
        result: "PDF do edital",
      },
      {
        kind: "answer",
        lines: [
          { text: "O que mais demora, pelo último edital:" },
          { text: "Carta de motivação em espanhol, com até 400 palavras", item: true },
          { text: "Vídeo de apresentação em espanhol, com até 4 minutos", item: true },
          { text: "Formulário assinado pelo coordenador, com pelo menos uma disciplina para validar", item: true },
          { text: "E aqui está o seu lembrete:" },
        ],
      },
      {
        kind: "action",
        title: "📅 Ver se as inscrições abriram",
        detail: "20 de abril · com o link da publicação oficial",
        action: "Salvar no Google Agenda",
      },
    ],
  },
  {
    id: "tenho-chance",
    label: "Eu teria chance?",
    steps: [
      {
        kind: "question",
        text: "Faço Design, já fiz metade do curso, meu IAA é 7,8 e meu espanhol é intermediário. Consigo ir para a América do Sul?",
      },
      {
        kind: "tool",
        name: "ler_oportunidade",
        label: "Procurando intercâmbios na América do Sul",
        result: "1 semestre, com bolsa · 11 vagas",
      },
      {
        kind: "tool",
        name: "ler_edital",
        label: "Conferindo os requisitos no PDF",
        result: "PDF do edital, parte de requisitos",
      },
      {
        kind: "answer",
        lines: [
          { text: "Pelas regras da última seleção, quase tudo certo:" },
          { text: "✅ Curso: aceita todos os da UFSC", item: true },
          { text: "✅ Metade do curso: o mínimo é 30%", item: true },
          { text: "✅ Espanhol intermediário (B1), sem precisar de certificado", item: true },
          { text: "⚠️ IAA: precisa ser igual ou maior que a média do seu curso. Confira se 7,8 passa.", item: true },
          { text: "Atenção: quem está com a matrícula trancada ou já fez intercâmbio com bolsa pela UFSC não pode." },
        ],
      },
      { kind: "question", text: "Não sei a média do meu curso. Pergunta para eles?" },
      {
        kind: "tool",
        name: "preparar_email",
        label: "Escrevendo o e-mail",
        result: "contato oficial da seleção",
      },
      {
        kind: "action",
        title: "✉️ Dúvida sobre o IAA mínimo",
        detail: "“Olá! Sou estudante de Design, com IAA 7,8. Onde encontro a média do meu curso para saber se posso me inscrever?”",
        action: "Revisar e enviar",
      },
    ],
  },
  {
    id: "alemanha",
    label: "Quero ir para a Alemanha",
    steps: [
      { kind: "question", text: "Faço Engenharia Mecânica e quero estudar na Alemanha. Por onde eu começo?" },
      {
        kind: "tool",
        name: "listar_universidades",
        label: "Buscando convênios na Alemanha",
        result: "40 universidades aceitam intercâmbio",
      },
      {
        kind: "answer",
        lines: [
          { text: "São 40 convênios. Eu começaria por três universidades técnicas, com convênio para todas as áreas:" },
          { text: "RWTH Aachen: até dezembro de 2030", item: true },
          { text: "TU Berlin: até julho de 2031", item: true },
          { text: "Universität Stuttgart: até abril de 2030", item: true },
          { text: "Ter convênio não garante vaga: é preciso passar na seleção da UFSC." },
        ],
      },
      { kind: "question", text: "Me avisa quando aparecer alguma coisa para lá?" },
      {
        kind: "tool",
        name: "acompanhar_prazos",
        label: "Montando uma agenda só da Alemanha",
        result: "atualiza sozinha",
      },
      {
        kind: "action",
        title: "🔔 Prazos na Alemanha",
        detail: "Assine uma vez: cada oportunidade nova entra no seu calendário, sem cadastro.",
        action: "Assinar agenda",
      },
    ],
  },
];

export function firstQuestion({ steps }: ChatDemo): string {
  return steps.find((step) => step.kind === "question")?.text ?? "";
}
