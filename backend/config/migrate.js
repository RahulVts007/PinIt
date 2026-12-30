import sequelize from './sequelize.js';
import '../models/index.js';

// Explicit, repeatable upgrade from the original schema. Never sync with alter/force.
export async function migrate() {
  const qi = sequelize.getQueryInterface();
  const tables = await qi.showAllTables();
  if (tables.includes('Users')) {
    for (const role of ['owner', 'publisher']) {
      await sequelize.query(`ALTER TYPE "enum_OrganizationMembers_role" ADD VALUE IF NOT EXISTS '${role}'`);
    }
    for (const type of [
      'general',
      'announcement',
      'exam',
      'placement',
      'event',
      'assignment',
      'scholarship',
    ]) {
      await sequelize.query(`ALTER TYPE "enum_Posts_type" ADD VALUE IF NOT EXISTS '${type}'`);
    }
    const additions = {
      Organizations: { inviteExpiresAt: 'TIMESTAMPTZ' },
      Users: { tokenVersion: 'INTEGER NOT NULL DEFAULT 0' },
      Posts: {
        pinned: 'BOOLEAN NOT NULL DEFAULT false',
        priority: "VARCHAR(255) NOT NULL DEFAULT 'normal'",
        dueDate: 'TIMESTAMPTZ',
        publishAt: 'TIMESTAMPTZ',
        expiresAt: 'TIMESTAMPTZ',
        link: 'VARCHAR(2000)',
        published: 'BOOLEAN NOT NULL DEFAULT true',
      },
      Reminders: { notified: 'BOOLEAN NOT NULL DEFAULT false' },
    };
    for (const [table, columns] of Object.entries(additions)) {
      for (const [column, type] of Object.entries(columns)) {
        await sequelize.query(`ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "${column}" ${type}`);
      }
    }
    await sequelize.query(`DELETE FROM "OrganizationMembers" a USING "OrganizationMembers" b
      WHERE a."organizationId" = b."organizationId" AND a."userId" = b."userId"
      AND (CASE a.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'publisher' THEN 2 ELSE 3 END, a.id)
        > (CASE b.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'publisher' THEN 2 ELSE 3 END, b.id)`);
    await sequelize.query(`UPDATE "OrganizationMembers" m SET role='owner' FROM "Organizations" o
      WHERE m."organizationId"=o.id AND m."userId"=o."createdBy"`);
  }
  await sequelize.sync();
  await sequelize.query(
    'CREATE INDEX IF NOT EXISTS posts_org_created_idx ON "Posts" ("organizationId", "createdAt")'
  );
  await sequelize.query(
    'CREATE INDEX IF NOT EXISTS notification_user_idx ON "Notifications" ("userId", "createdAt")'
  );
  await sequelize.query('CREATE INDEX IF NOT EXISTS reminders_due_idx ON "Reminders" ("dueDate")');
  await sequelize.query('CREATE INDEX IF NOT EXISTS membership_user_idx ON "OrganizationMembers" ("userId")');
}
