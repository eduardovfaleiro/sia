function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ${name} não definida (veja backend/.env.example)`);
  return value;
}

function positiveNumber(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!(value > 0)) throw new Error(`Variável de ambiente ${name} deve ser um número positivo`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3333),
  databaseUrl: required('DATABASE_URL'),
  ingestIntervalMinutes: positiveNumber('INGEST_INTERVAL_MINUTES', 60),
};
