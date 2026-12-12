import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFocusProfileMemoryVaultAndTaskEnergy1700000000007
  implements MigrationInterface
{
  name = 'AddFocusProfileMemoryVaultAndTaskEnergy1700000000007';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "workspaces"
        ADD COLUMN IF NOT EXISTS "coaching_tone" varchar(16) NOT NULL DEFAULT 'WARM',
        ADD COLUMN IF NOT EXISTS "sensory_theme" varchar(16) NOT NULL DEFAULT 'OBSIDIAN',
        ADD COLUMN IF NOT EXISTS "timer_style" varchar(16) NOT NULL DEFAULT 'DISK',
        ADD COLUMN IF NOT EXISTS "soundscape" varchar(16) NOT NULL DEFAULT 'BROWN',
        ADD COLUMN IF NOT EXISTS "auto_play_audio_on_focus" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "default_focus_minutes" int NOT NULL DEFAULT 2,
        ADD COLUMN IF NOT EXISTS "hyperfocus_check_minutes" int DEFAULT 45,
        ADD COLUMN IF NOT EXISTS "evening_wind_down_hour" int NOT NULL DEFAULT 20,
        ADD COLUMN IF NOT EXISTS "logical_day_start_hour" int NOT NULL DEFAULT 4,
        ADD COLUMN IF NOT EXISTS "workweek_preset" varchar(16) NOT NULL DEFAULT 'SUN_THU',
        ADD COLUMN IF NOT EXISTS "current_energy" varchar(16) NOT NULL DEFAULT 'STEADY',
        ADD COLUMN IF NOT EXISTS "current_energy_logical_date" varchar(10),
        ADD COLUMN IF NOT EXISTS "current_energy_updated_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "dopamine_menu" jsonb NOT NULL DEFAULT '["اشرب كوب ماء بارد","تمدد دقيقتين بعيداً عن الشاشة","امشِ في الغرفة لـ ٣ دقائق","تنفس هادئ ٤-٤-٤ لـ ٥ مرات","افتح النافذة واستنشق هواءً نقياً"]'::jsonb,
        ADD COLUMN IF NOT EXISTS "notifications_enabled" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "onboarding_completed" boolean NOT NULL DEFAULT false
    `);

    await queryRunner.query(`
      ALTER TABLE "tasks"
        ADD COLUMN IF NOT EXISTS "energy_cost" varchar(16) NOT NULL DEFAULT 'MEDIUM'
    `);

    await queryRunner.query(`
      ALTER TABLE "parked_captures"
        ADD COLUMN IF NOT EXISTS "body" text,
        ADD COLUMN IF NOT EXISTS "kind" varchar(16) NOT NULL DEFAULT 'IDEA',
        ADD COLUMN IF NOT EXISTS "tags" jsonb NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS "goal_id" uuid REFERENCES "goals"("id") ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS "linked_task_id" uuid REFERENCES "tasks"("id") ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS "is_pinned" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "archived_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now()
    `);

    await queryRunner.query(`
      UPDATE "parked_captures"
      SET "linked_task_id" = "promoted_task_id"
      WHERE "promoted_task_id" IS NOT NULL
        AND "linked_task_id" IS NULL
        AND EXISTS (SELECT 1 FROM "tasks" t WHERE t."id" = "parked_captures"."promoted_task_id")
    `);

    await queryRunner.query(`
      UPDATE "parked_captures"
      SET "kind" = 'LINK'
      WHERE "url" IS NOT NULL AND "kind" = 'IDEA'
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_parked_captures_workspace_goal" ON "parked_captures" ("workspace_id", "goal_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_parked_captures_workspace_task" ON "parked_captures" ("workspace_id", "linked_task_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_parked_captures_workspace_task"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_parked_captures_workspace_goal"`);

    await queryRunner.query(`
      ALTER TABLE "parked_captures"
        DROP COLUMN IF EXISTS "updated_at",
        DROP COLUMN IF EXISTS "archived_at",
        DROP COLUMN IF EXISTS "is_pinned",
        DROP COLUMN IF EXISTS "linked_task_id",
        DROP COLUMN IF EXISTS "goal_id",
        DROP COLUMN IF EXISTS "tags",
        DROP COLUMN IF EXISTS "kind",
        DROP COLUMN IF EXISTS "body"
    `);

    await queryRunner.query(`
      ALTER TABLE "tasks"
        DROP COLUMN IF EXISTS "energy_cost"
    `);

    await queryRunner.query(`
      ALTER TABLE "workspaces"
        DROP COLUMN IF EXISTS "onboarding_completed",
        DROP COLUMN IF EXISTS "notifications_enabled",
        DROP COLUMN IF EXISTS "dopamine_menu",
        DROP COLUMN IF EXISTS "current_energy_updated_at",
        DROP COLUMN IF EXISTS "current_energy_logical_date",
        DROP COLUMN IF EXISTS "current_energy",
        DROP COLUMN IF EXISTS "workweek_preset",
        DROP COLUMN IF EXISTS "logical_day_start_hour",
        DROP COLUMN IF EXISTS "evening_wind_down_hour",
        DROP COLUMN IF EXISTS "hyperfocus_check_minutes",
        DROP COLUMN IF EXISTS "default_focus_minutes",
        DROP COLUMN IF EXISTS "auto_play_audio_on_focus",
        DROP COLUMN IF EXISTS "soundscape",
        DROP COLUMN IF EXISTS "timer_style",
        DROP COLUMN IF EXISTS "sensory_theme",
        DROP COLUMN IF EXISTS "coaching_tone"
    `);
  }
}
