import type { Metadata } from "next";
import { ConectarIaGuide } from "@/modules/conectar-ia";
import { Container } from "@/shared/ui";

export const metadata: Metadata = {
  title: "Conectar com IA (MCP)",
  description: 
    "Servidor MCP gratuito com intercâmbios, bolsas e editais internacionais da UFSC: como conectar no Claude e no ChatGPT.",
};

export default function ConectarIaPage() {
  return (
    <Container page>
      <ConectarIaGuide />
    </Container>
  );
}
