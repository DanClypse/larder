import { describe, expect, test } from 'vitest';
import { ConfigError, loadConfig } from '../src/config.ts';

describe('loadConfig', () => {
  test('D-14: defaults apply when no LARDER_ variable is set', () => {
    expect(loadConfig({})).toEqual({
      dataDir: '/data',
      port: 8080,
      publicUrl: undefined,
      logLevel: 'info',
    });
  });

  test('D-14: set variables are read and the public URL is parsed', () => {
    const config = loadConfig({
      LARDER_DATA_DIR: '/srv/larder',
      LARDER_PORT: '3000',
      LARDER_PUBLIC_URL: 'https://larder.example.org',
      LARDER_LOG_LEVEL: 'warn',
    });
    expect(config.dataDir).toBe('/srv/larder');
    expect(config.port).toBe(3000);
    expect(config.publicUrl?.origin).toBe('https://larder.example.org');
    expect(config.logLevel).toBe('warn');
  });

  test.each(['0', '70000', '80.5', 'http'])('D-14: LARDER_PORT=%s is refused', (port) => {
    expect(() => loadConfig({ LARDER_PORT: port })).toThrow(ConfigError);
  });

  test('D-14: an unknown log level and a relative public URL are refused', () => {
    expect(() => loadConfig({ LARDER_LOG_LEVEL: 'loud' })).toThrow(ConfigError);
    expect(() => loadConfig({ LARDER_PUBLIC_URL: 'larder.local' })).toThrow(ConfigError);
  });
});
