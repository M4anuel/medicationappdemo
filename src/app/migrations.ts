import type { Migration } from "./types";

// Local key for recording applied migrations when using localStorage
const MIGRATIONS_KEY = "digimed-demo:migrations";

export type MigrationDef = { id: string; name: string; up: (ctx: { sqliteConn: any; localStorage: Storage }) => Promise<void> };

export const migrations: MigrationDef[] = [
  {
    id: "001-create-migrations-and-mediplans",
    name: "Create migrations and mediplans tables",
    up: async ({ sqliteConn, localStorage }) => {
      if (sqliteConn) {
        await sqliteConn.execute(`CREATE TABLE IF NOT EXISTS migrations (id TEXT PRIMARY KEY, name TEXT, applied_at TEXT)`);
        await sqliteConn.execute(`CREATE TABLE IF NOT EXISTS mediplans (id TEXT PRIMARY KEY, name TEXT, importedAt TEXT, isActive INTEGER, activationType TEXT, medications TEXT)`);
      } else {
        // for localStorage fallback, ensure migrations key exists (no-op)
        const raw = localStorage.getItem(MIGRATIONS_KEY);
        if (!raw) localStorage.setItem(MIGRATIONS_KEY, JSON.stringify([]));
        // mediplans will be handled by seeding logic
      }
    },
  },
  {
    id: "002-create-notifications",
    name: "Create notifications table",
    up: async ({ sqliteConn, localStorage }) => {
      if (sqliteConn) {
        await sqliteConn.execute(`CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, mediplanId TEXT, title TEXT, body TEXT, scheduledAt TEXT)`);
      } else {
        const raw = localStorage.getItem("digimed-demo:notifications");
        if (!raw) localStorage.setItem("digimed-demo:notifications", JSON.stringify([]));
      }
    },
  },
  {
    id: "003-add-notif-repeat",
    name: "Add repeat column to notifications",
    up: async ({ sqliteConn, localStorage }) => {
      if (sqliteConn) {
        // Attempt to add column if not exists
        try {
          await sqliteConn.execute(`ALTER TABLE notifications ADD COLUMN repeat TEXT`);
        } catch (e) {
          // ignore if column exists or ALTER unsupported
        }
      } else {
        const raw = localStorage.getItem("digimed-demo:notifications");
        if (raw) {
          try {
            const arr = JSON.parse(raw) as any[];
            const mapped = arr.map((r) => ({ ...r, repeat: r.repeat || null }));
            localStorage.setItem("digimed-demo:notifications", JSON.stringify(mapped));
          } catch (_e) {
            // ignore
          }
        }
      }
    },
  },
  {
    id: "004-add-mediplan-validity",
    name: "Add Mediplan validity windows and plan kind",
    up: async ({ sqliteConn }) => {
      if (!sqliteConn) return;
      for (const definition of [
        "activeFrom TEXT",
        "activeUntil TEXT",
        "activationPeriods TEXT",
        "planKind TEXT",
      ]) {
        try {
          await sqliteConn.execute(`ALTER TABLE mediplans ADD COLUMN ${definition}`);
        } catch (_e) {
          // The column already exists.
        }
      }
    },
  },
  {
    id: "005-add-chmed23a-document-data",
    name: "Add CHMED23A document metadata",
    up: async ({ sqliteConn }) => {
      if (!sqliteConn) return;
      try {
        await sqliteConn.execute(`ALTER TABLE mediplans ADD COLUMN chmed TEXT`);
      } catch (_e) {
        // The column already exists on newly created databases.
      }
    },
  },
  {
    id: "006-create-app-kv",
    name: "Create key-value store table for app state",
    up: async ({ sqliteConn }) => {
      if (!sqliteConn) return;
      await sqliteConn.execute(`CREATE TABLE IF NOT EXISTS app_kv (k TEXT PRIMARY KEY, v TEXT)`);
    },
  },
];

export default migrations;
