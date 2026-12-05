import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFocusSessions1700000000003 implements MigrationInterface {
  name = 'AddFocusSessions1700000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "focus_sessions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "task_id" uuid NULL REFERENCES "tasks"("id") ON DELETE SET NULL,
        "goal_id" uuid NULL REFERENCES "goals"("id") ON DELETE SET NULL,
        "mode" varchar(16) NOT NULL,
        "status" varchar(16) NOT NULL,
        "planned_seconds" int NULL,
        "actual_seconds" int NOT NULL DEFAULT 0,
        "total_paused_seconds" int NOT NULL DEFAULT 0,
        "started_at" timestamptz NOT NULL,
        "paused_at" timestamptz NULL,
        "ended_at" timestamptz NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_focus_sessions_workspace_status" ON "focus_sessions" ("workspace_id", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_focus_sessions_workspace_started" ON "focus_sessions" ("workspace_id", "started_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_focus_sessions_workspace_started"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_focus_sessions_workspace_status"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "focus_sessions"`);
  }
}
