import { app } from './app.ts';
import { config } from './shared/config.ts';
import { fecharConexao } from './shared/db.ts';

const server = app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`Server listening on http://localhost:${config.port}`);
});

// Ao encerrar (Ctrl+C ou parada do container), termina as requisições e fecha o pool do banco.
function encerrar() {
  server.close(async () => {
    await fecharConexao();
    process.exit(0);
  });
}

process.on('SIGINT', encerrar);
process.on('SIGTERM', encerrar);
