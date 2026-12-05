import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUsersAndAiKeys1700000000005 implements MigrationInterface {
  name = 'AddUsersAndAiKeys1700000000005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "email" varchar(240) NOT NULL UNIQUE,
        "name" varchar(120) NOT NULL,
        "password_hash" text NOT NULL,
        "workspace_id" uuid NOT NULL UNIQUE REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "idx_users_email" ON "users" ("email")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "idx_users_workspace" ON "users" ("workspace_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "workspace_ai_keys" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "workspace_id" uuid NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
        "provider" varchar(32) NOT NULL,
        "encrypted_key" text NOT NULL,
        "key_hint" varchar(32) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "idx_workspace_ai_keys_unique" ON "workspace_ai_keys" ("workspace_id", "provider")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_workspace_ai_keys_unique"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "workspace_ai_keys"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_users_workspace"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_users_email"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
