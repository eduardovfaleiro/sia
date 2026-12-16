const HINT = '(veja backend/.env.example)';

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ${name} não definida ${HINT}`);
  return value;
}

export function requiredPositiveNumber(name: string): number {
  const value = Number(requiredEnv(name));
  if (!(value > 0)) throw new Error(`Variável de ambiente ${name} deve ser um número positivo ${HINT}`);
  return value;
}

export function requiredPort(name: string): number {
  const value = Number(requiredEnv(name));
  if (!Number.isInteger(value) || value < 1 || value > 65_535) {
    throw new Error(`Variável de ambiente ${name} deve ser uma porta, de 1 a 65535 ${HINT}`);
  }
  return value;
}

export function requiredList(name: string): string[] {
  const items = requiredEnv(name)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length === 0) throw new Error(`Variável de ambiente ${name} deve ter ao menos um valor ${HINT}`);
  return items;
}
