function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ${name} não definida (veja frontend/.env.example)`);
  return value;
}

export const apiUrl = () => requiredEnv("API_URL");

export const mcpPublicUrl = () => requiredEnv("MCP_PUBLIC_URL");

export const pixRecipient = () => ({
  key: requiredEnv("PIX_KEY"),
  name: requiredEnv("PIX_NAME"),
  city: requiredEnv("PIX_CITY"),
});

export function assertRequiredEnv() {
  apiUrl();
  mcpPublicUrl();
  pixRecipient();
}
