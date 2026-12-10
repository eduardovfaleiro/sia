import { app } from './app.ts';
import { config } from './shared/config.ts';

app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`Server listening on http://localhost:${config.port}`);
});
