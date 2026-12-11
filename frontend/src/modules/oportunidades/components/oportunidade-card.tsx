import type { Oportunidade } from "../oportunidades.types";

export function OportunidadeCard({ oportunidade }: { oportunidade: Oportunidade }) {
  const publishedDate = new Date(oportunidade.publishedAt).toLocaleDateString("pt-BR");

  return (
    <article className="border-b py-4">
      <h2 className="font-semibold">
        <a href={oportunidade.link} target="_blank" rel="noopener noreferrer">
          {oportunidade.title}
        </a>
      </h2>
      <p className="text-sm text-zinc-500">{publishedDate}</p>
      {/* TODO: mostrar um resumo do contentHtml */}
    </article>
  );
}
