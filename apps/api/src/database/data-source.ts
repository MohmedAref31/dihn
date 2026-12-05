import * as fs from 'node:fs';
import * as path from 'node:path';
import { DataSource, DataSourceOptions } from 'typeorm';
import {
  BrainDumpEntity,
  GoalEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
  TaskMicroStepEntity,
  WorkspaceEntity,
} from './entities/index';
import { InitialSchema1700000000001 } from './migrations/1700000000001-InitialSchema';
import { AddWorkspaceIdToMicroSteps1700000000002 } from './migrations/1700000000002-AddWorkspaceIdToMicroSteps';

function loadRootEnv(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(__dirname, '../../../../.env'),
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim();
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
    break;
  }
}

loadRootEnv();

export const DATABASE_ENTITIES = [
  WorkspaceEntity,
  GoalEntity,
  BrainDumpEntity,
  TaskEntity,
  TaskMicroStepEntity,
  ParkedCaptureEntity,
  SavePointEntity,
];

export const DATABASE_MIGRATIONS = [
  InitialSchema1700000000001,
  AddWorkspaceIdToMicroSteps1700000000002,
];

export function buildDataSourceOptions(databaseUrl?: string): DataSourceOptions {
  return {
    type: 'postgres',
    url:
      databaseUrl ??
      process.env.DATABASE_URL ??
      'postgresql://dihn:dihn_dev_password@127.0.0.1:5435/dihn',
    entities: DATABASE_ENTITIES,
    migrations: DATABASE_MIGRATIONS,
    synchronize: false,
    logging: false,
  };
}

export const AppDataSource = new DataSource(buildDataSourceOptions());
