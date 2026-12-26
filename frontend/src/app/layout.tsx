import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DoacaoBand } from "@/modules/doacao";
import { SiteFooter, SiteHeader, SkipLink } from "@/shared/layout";
import { fontVariables } from "@/shared/theme/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SIA · Oportunidades internacionais da UFSC",
    template: "%s · SIA",
  },
  description: "Oportunidades internacionais de graduação publicadas pela SINTER/UFSC, com consulta por IA.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SkipLink targetId="conteudo" />
        <SiteHeader />
        <main id="conteudo" className="flex-1 py-8 sm:py-12">
          {children}
        </main>
        <Suspense fallback={null}>
          <DoacaoBand />
        </Suspense>
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
