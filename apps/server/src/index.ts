import { PROTOCOL_VERSION } from '@larder/domain';

export { buildApp, CONTENT_SECURITY_POLICY, type AppOptions } from './app.js';
export { ConfigError, loadConfig, LOG_LEVELS, type Config, type LogLevel } from './config.js';
export { DatabaseTooNewError, openDatabase, type DatabaseOptions } from './db/database.js';
export type { Database } from './db/schema.js';
export { ApiError, ErrorBody } from './errors.js';

/** Sync protocol version this server accepts; requests with another version get HTTP 426. */
export const ACCEPTED_PROTOCOL_VERSION: number = PROTOCOL_VERSION;
