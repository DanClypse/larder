import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { loadConfig } from './config.js';

// Entry point: `node apps/server/dist/main.js`. The built client sits beside the server in
// the repository and in the Docker image, at apps/web/dist.
const config = loadConfig(process.env);
const clientDir = fileURLToPath(new URL('../../web/dist/', import.meta.url));
const app = await buildApp({ config, clientDir });

// Stop accepting requests and finish open ones when Docker or the operator stops the server.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

await app.listen({ host: '0.0.0.0', port: config.port });
