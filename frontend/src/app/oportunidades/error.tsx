"use client"; // Error boundaries precisam ser Client Components

export default function OportunidadesError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-3xl p-8">
      <p>Não foi possível carregar as oportunidades.</p>
      <button className="mt-2 underline" onClick={() => retry()}>
        Tentar de novo
      </button>
    </main>
  );
}
