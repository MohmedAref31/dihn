import * as fs from 'node:fs';
import * as path from 'node:path';
import { DataSource, DataSourceOptions } from 'typeorm';
import {
  BrainDumpEntity,
  FocusSessionEntity,
  GoalEntity,
  GoalRecurringStepEntity,
  NightBriefEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  TaskEntity,
  TaskMicroStepEntity,
  UserEntity,
  WorkspaceAiKeyEntity,
  WorkspaceEntity,
} from './entities/index';
import { InitialSchema1700000000001 } from './migrations/1700000000001-InitialSchema';
import { AddWorkspaceIdToMicroSteps1700000000002 } from './migrations/1700000000002-AddWorkspaceIdToMicroSteps';
import { AddFocusSessions1700000000003 } from './migrations/1700000000003-AddFocusSessions';
import { AddGoalRecurringSteps1700000000004 } from './migrations/1700000000004-AddGoalRecurringSteps';
import { AddUsersAndAiKeys1700000000005 } from './migrations/1700000000005-AddUsersAndAiKeys';
import { AddNightBriefsAndCaptureUrl1700000000006 } from './migrations/1700000000006-AddNightBriefsAndCaptureUrl';
import { AddFocusProfileMemoryVaultAndTaskEnergy1700000000007 } from './migrations/1700000000007-AddFocusProfileMemoryVaultAndTaskEnergy';
import { AddPrayerProfileAndSessionAnchor1700000000008 } from './migrations/1700000000008-AddPrayerProfileAndSessionAnchor';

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
  GoalRecurringStepEntity,
  NightBriefEntity,
  BrainDumpEntity,
  TaskEntity,
  TaskMicroStepEntity,
  ParkedCaptureEntity,
  SavePointEntity,
  FocusSessionEntity,
  UserEntity,
  WorkspaceAiKeyEntity,
];

export const DATABASE_MIGRATIONS = [
  InitialSchema1700000000001,
  AddWorkspaceIdToMicroSteps1700000000002,
  AddFocusSessions1700000000003,
  AddGoalRecurringSteps1700000000004,
  AddUsersAndAiKeys1700000000005,
  AddNightBriefsAndCaptureUrl1700000000006,
  AddFocusProfileMemoryVaultAndTaskEnergy1700000000007,
  AddPrayerProfileAndSessionAnchor1700000000008,
];

export function buildDataSourceOptions(databaseUrl?: string): DataSourceOptions {
  const url =
    databaseUrl ??
    process.env.DATABASE_URL ??
    'postgresql://dihn:dihn_dev_password@127.0.0.1:5435/dihn';
  const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
  const useSsl =
    process.env.DATABASE_SSL === 'true' ||
    url.includes('sslmode=require') ||
    (process.env.NODE_ENV === 'production' && !isLocal);

  return {
    type: 'postgres',
    url,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    entities: DATABASE_ENTITIES,
    migrations: DATABASE_MIGRATIONS,
    migrationsRun: process.env.RUN_MIGRATIONS === 'true',
    synchronize: false,
    logging: false,
    extra: {
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    },
  };
}

export const AppDataSource = new DataSource(buildDataSourceOptions());
