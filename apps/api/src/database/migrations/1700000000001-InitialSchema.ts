import { DEFAULT_LOCALE, DEFAULT_TIMEZONE, DEFAULT_WORKSPACE_ID } from '@adhd-sec-brain/shared';
import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000001 implements MigrationInterface {
  name = 'InitialSchema1700000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "workspaces" (
        "id" uuid PRIMARY KEY,
        "name" varchar(120) NOT NULL,
        "default_locale" varchar(8) NOT NULL DEFAULT 'ar',
        "timezone" varchar(64) NOT NULL DEFAULT 'Africa/Cairo',
        "max_today_cap" int NOT NULL DEFAULT 3,
        "max_spotlight_goals" int NOT NULL DEFAULT 3,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "goals" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "title" varchar(180) NOT NULL,
        "horizon" varchar(16) NOT NULL,
        "status" varchar(16) NOT NULL DEFAULT 'SPOTLIGHT',
        "target_at" timestamptz NULL,
        "checkpoint_at" timestamptz NULL,
        "completed_steps_count" int NOT NULL DEFAULT 0,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_goals_workspace_status" ON "goals" ("workspace_id", "status")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "brain_dumps" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "raw_text" text NOT NULL,
        "source" varchar(16) NOT NULL DEFAULT 'TEXT',
        "ai_summary" text NOT NULL,
        "provider_used" varchar(40) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_brain_dumps_workspace_created" ON "brain_dumps" ("workspace_id", "created_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tasks" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "goal_id" uuid NULL REFERENCES "goals"("id") ON DELETE SET NULL,
        "brain_dump_id" uuid NULL REFERENCES "brain_dumps"("id") ON DELETE SET NULL,
        "title" varchar(240) NOT NULL,
        "bucket" varchar(16) NOT NULL,
        "entry_step" text NOT NULL,
        "estimated_minutes" int NOT NULL DEFAULT 5,
        "due_at" timestamptz NULL,
        "checkpoint_at" timestamptz NULL,
        "sort_order" int NOT NULL DEFAULT 0,
        "last_touched_at" timestamptz NOT NULL DEFAULT now(),
        "completed_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tasks_workspace_bucket_order" ON "tasks" ("workspace_id", "bucket", "sort_order")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tasks_workspace_checkpoint" ON "tasks" ("workspace_id", "checkpoint_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "task_micro_steps" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "task_id" uuid NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
        "kind" varchar(16) NOT NULL,
        "label" varchar(280) NOT NULL,
        "is_done" boolean NOT NULL DEFAULT false,
        "position" int NOT NULL DEFAULT 0
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_micro_steps_task_kind" ON "task_micro_steps" ("task_id", "kind", "position")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "parked_captures" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "brain_dump_id" uuid NULL REFERENCES "brain_dumps"("id") ON DELETE SET NULL,
        "title" varchar(240) NOT NULL,
        "promoted_task_id" uuid NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_parked_captures_workspace" ON "parked_captures" ("workspace_id", "created_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "save_points" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "task_id" uuid NOT NULL REFERENCES "tasks"("id") ON DELETE CASCADE,
        "recap_text" text NOT NULL,
        "next_two_min_step" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_save_points_workspace_created" ON "save_points" ("workspace_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_save_points_task_created" ON "save_points" ("task_id", "created_at")`,
    );

    await queryRunner.query(
      `
        INSERT INTO "workspaces" ("id", "name", "default_locale", "timezone")
        VALUES ($1, $2, $3, $4)
        ON CONFLICT ("id") DO NOTHING
      `,
      [DEFAULT_WORKSPACE_ID, 'مساحتي الشخصية', DEFAULT_LOCALE, DEFAULT_TIMEZONE],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "save_points"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "parked_captures"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "task_micro_steps"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tasks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "brain_dumps"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "goals"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "workspaces"`);
  }
}
