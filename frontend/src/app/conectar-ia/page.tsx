import type { Metadata } from "next";
import { ConectarIaGuide } from "@/modules/conectar-ia";
import { Container } from "@/shared/ui";

export const metadata: Metadata = {
  title: "Conectar com IA",
  description: "Como conectar o Claude ou o ChatGPT às oportunidades internacionais da UFSC.",
};

export default function ConectarIaPage() {
  return (
    <Container>
      <ConectarIaGuide />
    </Container>
  );
}
