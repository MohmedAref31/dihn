import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGoalRecurringSteps1700000000004 implements MigrationInterface {
  name = 'AddGoalRecurringSteps1700000000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "goal_recurring_steps" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "goal_id" uuid NOT NULL REFERENCES "goals"("id") ON DELETE CASCADE,
        "title" varchar(240) NOT NULL,
        "entry_step" text NOT NULL,
        "estimated_minutes" int NOT NULL DEFAULT 10,
        "cadence" varchar(16) NOT NULL DEFAULT 'DAILY',
        "is_active" boolean NOT NULL DEFAULT true,
        "last_spawned_logical_date" varchar(10) NULL,
        "last_completed_logical_date" varchar(10) NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_recurring_steps_workspace_active" ON "goal_recurring_steps" ("workspace_id", "is_active")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_recurring_steps_goal" ON "goal_recurring_steps" ("goal_id")`,
    );

    await queryRunner.query(`
      ALTER TABLE "tasks"
      ADD COLUMN IF NOT EXISTS "recurring_step_id" uuid NULL REFERENCES "goal_recurring_steps"("id") ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS "recurring_logical_date" varchar(10) NULL
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_tasks_recurring_step" ON "tasks" ("workspace_id", "recurring_step_id", "recurring_logical_date")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_tasks_recurring_step"`);
    await queryRunner.query(
      `ALTER TABLE "tasks" DROP COLUMN IF EXISTS "recurring_logical_date", DROP COLUMN IF EXISTS "recurring_step_id"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_recurring_steps_goal"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_recurring_steps_workspace_active"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "goal_recurring_steps"`);
  }
}
