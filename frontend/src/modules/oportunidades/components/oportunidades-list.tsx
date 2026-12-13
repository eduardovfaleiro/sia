import { fetchOportunidades } from "../oportunidades.api";
import { OportunidadeCard } from "./oportunidade-card";

export async function OportunidadesList() {
  const oportunidades = await fetchOportunidades();

  if (oportunidades.length === 0) {
    return <p>Nenhuma oportunidade encontrada.</p>;
  }

  return (
    <div>
      {oportunidades.map((oportunidade) => (
        <OportunidadeCard key={oportunidade.id} oportunidade={oportunidade} />
      ))}
    </div>
  );
}
