import 'dotenv/config';
import { createApiApp } from './app.ts';

const port = Number(process.env.PORT) || 5000;
const app = createApiApp(process.env);

app.listen(port, '0.0.0.0', () => {
  console.log(`Melde API listening on http://0.0.0.0:${port}`);
});
