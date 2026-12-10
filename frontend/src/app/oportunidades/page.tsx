import { Suspense } from "react";
import { OportunidadesList } from "@/modules/oportunidades";

export default function OportunidadesPage() {
  return (
    <main className="mx-auto w-full max-w-3xl p-8">
      <h1 className="mb-4 text-2xl font-bold">Oportunidades internacionais — Graduação</h1>
      {/* Com cacheComponents, dados buscados a cada request precisam de um <Suspense> em volta. */}
      <Suspense fallback={<p>Carregando oportunidades...</p>}>
        <OportunidadesList />
      </Suspense>
    </main>
  );
}
