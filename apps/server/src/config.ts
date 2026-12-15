/** Log levels the server accepts in `LARDER_LOG_LEVEL`, from most to least verbose. */
export const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent'] as const;

/** One of {@link LOG_LEVELS}. */
export type LogLevel = (typeof LOG_LEVELS)[number];

/** Server settings read from `LARDER_*` environment variables (see "Configuration" in docs/DESIGN.md). */
export interface Config {
  /** Directory for the database, VAPID keys and other state (`LARDER_DATA_DIR`, default `/data`). */
  dataDir: string;
  /** TCP port the server listens on (`LARDER_PORT`, default 8080). */
  port: number;
  /** Public origin people use to reach the server, needed for cookies, invites and push (`LARDER_PUBLIC_URL`). */
  publicUrl: URL | undefined;
  /** Log level (`LARDER_LOG_LEVEL`, default `info`). */
  logLevel: LogLevel;
}

/** Raised when an environment variable holds a value the server cannot use. */
export class ConfigError extends Error {
  override name = 'ConfigError';
}

/**
 * Reads and validates the server configuration.
 * @param env Environment variables, usually `process.env`.
 * @returns The validated configuration, with defaults for unset variables.
 * @throws {@link ConfigError} When a variable is set to a value the server cannot use.
 */
export function loadConfig(env: Readonly<Record<string, string | undefined>>): Config {
  const port = Number(env.LARDER_PORT ?? '8080');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigError('LARDER_PORT must be a whole number from 1 to 65535.');
  }

  const level = env.LARDER_LOG_LEVEL ?? 'info';
  if (!isLogLevel(level)) {
    throw new ConfigError(`LARDER_LOG_LEVEL must be one of: ${LOG_LEVELS.join(', ')}.`);
  }

  const rawUrl = env.LARDER_PUBLIC_URL;
  let publicUrl: URL | undefined;
  if (rawUrl !== undefined && rawUrl !== '') {
    if (!URL.canParse(rawUrl)) {
      throw new ConfigError(
        'LARDER_PUBLIC_URL must be an absolute URL, such as https://larder.example.org.',
      );
    }
    publicUrl = new URL(rawUrl);
  }

  return { dataDir: env.LARDER_DATA_DIR ?? '/data', port, publicUrl, logLevel: level };
}

function isLogLevel(value: string): value is LogLevel {
  return (LOG_LEVELS as readonly string[]).includes(value);
}
