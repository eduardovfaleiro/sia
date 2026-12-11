function obrigatoria(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável de ambiente ${nome} não definida (veja backend/.env.example)`);
  return valor;
}

export const config = {
  port: Number(process.env.PORT ?? 3333),
  databaseUrl: obrigatoria('DATABASE_URL'),
};
