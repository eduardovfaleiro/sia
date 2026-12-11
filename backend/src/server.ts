import { app } from './app.ts';
import { config } from './shared/config.ts';
import { closeConnection } from './shared/db.ts';

const server = app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`Server listening on http://localhost:${config.port}`);
});

// Ao encerrar (Ctrl+C ou parada do container), termina as requisições e fecha o pool do banco.
function shutdown() {
  server.close(async () => {
    await closeConnection();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
