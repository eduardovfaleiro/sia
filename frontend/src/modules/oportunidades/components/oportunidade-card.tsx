import type { Oportunidade } from "../oportunidades.types";

export function OportunidadeCard({ oportunidade }: { oportunidade: Oportunidade }) {
  const data = new Date(oportunidade.publicadaEm).toLocaleDateString("pt-BR");

  return (
    <article className="border-b py-4">
      <h2 className="font-semibold">
        <a href={oportunidade.link} target="_blank" rel="noopener noreferrer">
          {oportunidade.titulo}
        </a>
      </h2>
      <p className="text-sm text-zinc-500">{data}</p>
      {/* TODO: mostrar um resumo do conteudoHtml */}
    </article>
  );
}
