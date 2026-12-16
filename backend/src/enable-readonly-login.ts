import { enableReadOnlyLogin } from './modules/oportunidades/index.ts';
import { closeConnection } from './shared/db.ts';

try {
  const url = process.env.READONLY_DATABASE_URL;
  if (!url) throw new Error('Variável de ambiente READONLY_DATABASE_URL não definida (veja backend/.env.example)');
  console.log(`Login liberado para ${await enableReadOnlyLogin(url)}, com a senha do READONLY_DATABASE_URL.`);
} catch (error) {
  console.error('Não foi possível liberar o login só de leitura:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
