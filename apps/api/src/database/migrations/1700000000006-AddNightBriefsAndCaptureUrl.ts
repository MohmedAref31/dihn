import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNightBriefsAndCaptureUrl1700000000006
  implements MigrationInterface
{
  name = 'AddNightBriefsAndCaptureUrl1700000000006';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "parked_captures" ADD COLUMN IF NOT EXISTS "url" varchar(1000)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "night_briefs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "target_logical_date" varchar(10) NOT NULL,
        "task_id" uuid REFERENCES "tasks"("id") ON DELETE SET NULL,
        "first_move_title" varchar(240) NOT NULL,
        "morning_energy" varchar(16) NOT NULL DEFAULT 'OK',
        "applied_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "uq_night_briefs_workspace_date" ON "night_briefs" ("workspace_id", "target_logical_date")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_night_briefs_workspace_date"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "night_briefs"`);
    await queryRunner.query(`ALTER TABLE "parked_captures" DROP COLUMN IF EXISTS "url"`);
  }
}
