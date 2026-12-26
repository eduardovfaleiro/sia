import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader, SiteNotice, SkipLink } from "@/shared/layout";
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
        <SiteNotice />
        <SiteHeader />
        <main id="conteudo" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
