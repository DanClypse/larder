import fastifyCookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { PROTOCOL_VERSION } from '@larder/domain';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Kysely } from 'kysely';
import { Type } from 'typebox';
import type { Config } from './config.js';
import type { Database } from './db/schema.js';
import { ApiError } from './errors.js';
import { registerSetupRoutes } from './setup/routes.js';

/**
 * Content Security Policy for every response. Only the Larder origin may serve scripts,
 * styles, images, fonts and connections, so no third party is ever contacted (AC-64, RISK-09).
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Options for {@link buildApp}. */
export interface AppOptions {
  /** Validated server configuration. */
  config: Config;
  /** The open database, from `openDatabase`. The caller closes it. */
  db: Kysely<Database>;
  /** Directory of the built client (`apps/web/dist`); without it only the API is served. */
  clientDir?: string | undefined;
}

/**
 * Builds the Fastify app: the API under `/api/v1` and the built client, from one origin (D-14).
 * Every response carries the security headers; every error body is `{ code, message }`.
 * @param options Configuration, database and the client directory.
 * @returns The app, ready to `listen` or to answer `inject` calls in tests.
 */
export async function buildApp(options: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: options.config.logLevel },
  }).withTypeProvider<TypeBoxTypeProvider>();

  app.addHook('onSend', async (_request, reply) => {
    reply.header('content-security-policy', CONTENT_SECURITY_POLICY);
    reply.header('x-content-type-options', 'nosniff');
    reply.header('referrer-policy', 'no-referrer');
    reply.header('cross-origin-opener-policy', 'same-origin');
  });

  app.setErrorHandler(async (error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.statusCode).send({ code: error.code, message: error.message });
    }
    // Schema validation failures from Fastify carry a `validation` list.
    if (error instanceof Error && 'validation' in error) {
      return reply.status(400).send({ code: 'invalid_request', message: error.message });
    }
    request.log.error({ err: error }, 'unhandled error');
    return reply
      .status(500)
      .send({ code: 'internal_error', message: 'Something went wrong on the server.' });
  });

  await app.register(fastifyCookie);

  app.get(
    '/api/v1/health',
    {
      schema: {
        response: { 200: Type.Object({ status: Type.Literal('ok'), protocol: Type.Integer() }) },
      },
    },
    () => Promise.resolve({ status: 'ok' as const, protocol: PROTOCOL_VERSION }),
  );

  registerSetupRoutes(app, options.db, options.config);

  if (options.clientDir !== undefined) {
    await app.register(fastifyStatic, { root: options.clientDir, wildcard: false });
  }

  // Unknown API paths are errors; any other GET is a client route, answered with the app shell.
  app.setNotFoundHandler(async (request, reply) => {
    const path = request.url.split('?')[0] ?? '';
    if (request.method === 'GET' && options.clientDir !== undefined && !path.startsWith('/api/')) {
      return reply.type('text/html').sendFile('index.html');
    }
    return reply
      .status(404)
      .send({ code: 'not_found', message: `No route for ${request.method} ${path}.` });
  });

  return app;
}
