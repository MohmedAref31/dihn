import { buildDataSourceOptions } from './data-source';

describe('buildDataSourceOptions', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('disables runtime migrationsRun in production unless RUN_MIGRATIONS is true', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.RUN_MIGRATIONS;

    const withoutFlag = buildDataSourceOptions('postgresql://user:pass@db.neon.tech/dihn');
    expect(withoutFlag.migrationsRun).toBe(false);

    process.env.RUN_MIGRATIONS = 'false';
    const withFalse = buildDataSourceOptions('postgresql://user:pass@db.neon.tech/dihn');
    expect(withFalse.migrationsRun).toBe(false);
  });

  it('enables migrationsRun only when RUN_MIGRATIONS is true', () => {
    process.env.NODE_ENV = 'development';
    process.env.RUN_MIGRATIONS = 'true';

    const opts = buildDataSourceOptions('postgresql://user:pass@127.0.0.1:5435/dihn');
    expect(opts.migrationsRun).toBe(true);
  });

  it('sets serverless-friendly pg pool limits in extra', () => {
    const opts = buildDataSourceOptions('postgresql://user:pass@db.neon.tech/dihn');
    expect(opts.extra).toEqual({
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
  });

  it('enables SSL for remote production URLs and disables it for local 127.0.0.1 URLs', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.DATABASE_SSL;

    const remoteOpts = buildDataSourceOptions('postgresql://user:pass@ep-cool-pooler.neon.tech/dihn');
    expect(remoteOpts.type).toBe('postgres');
    if (remoteOpts.type === 'postgres') {
      expect(remoteOpts.ssl).toEqual({ rejectUnauthorized: false });
    }

    const localOpts = buildDataSourceOptions('postgresql://dihn:pw@127.0.0.1:5435/dihn');
    expect(localOpts.type).toBe('postgres');
    if (localOpts.type === 'postgres') {
      expect(localOpts.ssl).toBe(false);
    }
  });
});
