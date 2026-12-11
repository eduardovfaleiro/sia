import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// O drizzle-kit não lê o .env sozinho.
if (existsSync('.env')) process.loadEnvFile('.env');

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Variável de ambiente DATABASE_URL não definida (veja backend/.env.example)');

export default defineConfig({
  dialect: 'postgresql',
  // Cada módulo declara as próprias tabelas em <modulo>.schema.ts.
  schema: './src/modules/**/*.schema.ts',
  out: './drizzle',
  dbCredentials: { url },
});
