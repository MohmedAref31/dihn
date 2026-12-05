import { DEFAULT_WORKSPACE_ID } from '@adhd-sec-brain/shared';
import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWorkspaceIdToMicroSteps1700000000002 implements MigrationInterface {
  name = 'AddWorkspaceIdToMicroSteps1700000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "task_micro_steps"
      ADD COLUMN IF NOT EXISTS "workspace_id" uuid NULL REFERENCES "workspaces"("id") ON DELETE CASCADE
    `);

    await queryRunner.query(
      `
        UPDATE "task_micro_steps" ms
        SET "workspace_id" = COALESCE(t."workspace_id", $1::uuid)
        FROM "tasks" t
        WHERE ms."task_id" = t."id" AND ms."workspace_id" IS NULL
      `,
      [DEFAULT_WORKSPACE_ID],
    );

    await queryRunner.query(`
      ALTER TABLE "task_micro_steps"
      ALTER COLUMN "workspace_id" SET NOT NULL
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_micro_steps_workspace_task_kind" ON "task_micro_steps" ("workspace_id", "task_id", "kind", "position")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_micro_steps_workspace_task_kind"`);
    await queryRunner.query(`ALTER TABLE "task_micro_steps" DROP COLUMN IF EXISTS "workspace_id"`);
  }
}
