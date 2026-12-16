import { app, closeRemoteMcp } from './app.ts';
import { closeConnection } from './shared/db.ts';
import { requiredPort } from './shared/env.ts';

const port = requiredPort('PORT');

const server = app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Server listening on http://localhost:${port}`);
});

function shutdown() {
  server.close(async () => {
    await Promise.all([closeConnection(), closeRemoteMcp()]);
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
