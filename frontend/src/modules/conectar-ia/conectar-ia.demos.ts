export type ChatStep =
  | { kind: "question"; text: string }
  | { kind: "tool"; name: string; label: string; result: string }
  | { kind: "answer"; lines: { text: string; item?: boolean }[] };

export type ChatDemo = { id: string; label: string; steps: ChatStep[] };

export const chatDemos: ChatDemo[] = [
  {
    id: "quando-abre",
    label: "Quando abre de novo?",
    steps: [
      { kind: "question", text: "Perdi o prazo do Escala Grado 😩 Quando abre de novo?" },
      {
        kind: "tool",
        name: "listar_oportunidades",
        label: "Procurando as edições do Escala Grado",
        result: "5 publicações desde 2025",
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
          { text: "Ele tem aberto duas vezes por ano, no fim de abril e no fim de setembro, por cerca de um mês:" },
          { text: "22/04 a 26/05/2025", item: true },
          { text: "25/09 a 23/10/2025", item: true },
          { text: "29/04 a 01/06/2026", item: true },
          { text: "22/09 a 21/10/2026", item: true },
          { text: "Se o padrão continuar, o próximo abre no fim de abril. Ainda não há data oficial." },
        ],
      },
      { kind: "question", text: "O que eu já posso adiantar?" },
      {
        kind: "tool",
        name: "ler_edital",
        label: "Lendo o último edital",
        result: "Edital nº 11/2026/SINTER",
      },
      {
        kind: "answer",
        lines: [
          { text: "O que mais demora, pelo último edital:" },
          { text: "Carta de motivação em espanhol, com até 400 palavras", item: true },
          { text: "Vídeo de apresentação em espanhol, com até 4 minutos", item: true },
          { text: "Formulário assinado pelo coordenador, com pelo menos uma disciplina para validar", item: true },
          { text: "Quer que eu comece pelo rascunho da carta?" },
        ],
      },
    ],
  },
  {
    id: "tenho-chance",
    label: "Eu teria chance?",
    steps: [
      {
        kind: "question",
        text: "Faço Design, já fiz metade do curso, meu IAA é 7,8 e meu espanhol é intermediário. Eu poderia tentar o Escala?",
      },
      {
        kind: "tool",
        name: "ler_oportunidade",
        label: "Abrindo a última edição",
        result: "Escala Grado 2027.1 · 11 vagas",
      },
      {
        kind: "tool",
        name: "ler_edital",
        label: "Conferindo os requisitos no PDF",
        result: "Edital nº 11/2026/SINTER, item 5",
      },
      {
        kind: "answer",
        lines: [
          { text: "Pelas regras da última edição, quase tudo certo:" },
          { text: "✅ Curso: aceita todos os da UFSC", item: true },
          { text: "✅ Metade do curso: o mínimo é 30%", item: true },
          { text: "✅ Espanhol intermediário (B1), sem precisar de certificado", item: true },
          { text: "⚠️ IAA: precisa ser igual ou maior que a média do seu curso. Confira se 7,8 passa.", item: true },
          { text: "Atenção: quem está com a matrícula trancada ou já fez intercâmbio com bolsa pela SINTER não pode." },
        ],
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
          { text: "Ter convênio não garante vaga: a seleção sai em edital da SINTER." },
        ],
      },
      { kind: "question", text: "Escreve um e-mail em inglês para a RWTH perguntando das disciplinas" },
      {
        kind: "answer",
        lines: [
          { text: "Aqui está, é só trocar o nome:" },
          {
            text: "“Dear International Office, I am a Mechanical Engineering student at UFSC, in Brazil, a partner of RWTH Aachen. Could you tell me which courses are taught in English for exchange students? Kind regards, [your name]”",
          },
        ],
      },
    ],
  },
];

export function firstQuestion({ steps }: ChatDemo): string {
  return steps.find((step) => step.kind === "question")?.text ?? "";
}
