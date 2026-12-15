import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { openDatabase } from './db/database.js';
import type { Database } from './db/schema.js';

// Entry point: `node apps/server/dist/main.js`. The built client sits beside the server in
// the repository and in the Docker image, at apps/web/dist.
const config = loadConfig(process.env);
const clientDir = fileURLToPath(new URL('../../web/dist/', import.meta.url));
// All state lives in one SQLite file in the data directory (RISK-14).
mkdirSync(config.dataDir, { recursive: true });
const db = await openDatabase<Database>({ path: path.join(config.dataDir, 'larder.sqlite') });
const app = await buildApp({ config, db, clientDir });
app.addHook('onClose', () => db.destroy());

// Stop accepting requests and finish open ones when Docker or the operator stops the server.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

await app.listen({ host: '0.0.0.0', port: config.port });
