import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPrayerProfileAndSessionAnchor1700000000008
  implements MigrationInterface
{
  name = 'AddPrayerProfileAndSessionAnchor1700000000008';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "workspaces"
        ADD COLUMN IF NOT EXISTS "prayer_preset_enabled" boolean NOT NULL DEFAULT true,
        ADD COLUMN IF NOT EXISTS "prayer_city_key" varchar(64),
        ADD COLUMN IF NOT EXISTS "prayer_lat" double precision,
        ADD COLUMN IF NOT EXISTS "prayer_lng" double precision,
        ADD COLUMN IF NOT EXISTS "prayer_calc_method" varchar(32),
        ADD COLUMN IF NOT EXISTS "prayer_buffer_minutes" int NOT NULL DEFAULT 5
    `);

    await queryRunner.query(`
      ALTER TABLE "focus_sessions"
        ADD COLUMN IF NOT EXISTS "target_end_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "anchor_label" varchar(64)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "focus_sessions"
        DROP COLUMN IF EXISTS "anchor_label",
        DROP COLUMN IF EXISTS "target_end_at"
    `);

    await queryRunner.query(`
      ALTER TABLE "workspaces"
        DROP COLUMN IF EXISTS "prayer_buffer_minutes",
        DROP COLUMN IF EXISTS "prayer_calc_method",
        DROP COLUMN IF EXISTS "prayer_lng",
        DROP COLUMN IF EXISTS "prayer_lat",
        DROP COLUMN IF EXISTS "prayer_city_key",
        DROP COLUMN IF EXISTS "prayer_preset_enabled"
    `);
  }
}
