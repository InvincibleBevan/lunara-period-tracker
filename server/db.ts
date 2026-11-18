import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, secureBackups, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch {
      console.warn("[Database] Failed to connect");
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user");
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export type SecureBackupPayload = {
  formatVersion: number;
  salt: string;
  nonce: string;
  ciphertext: string;
};

export type SecureBackupRecord = typeof secureBackups.$inferSelect;

export async function getSecureBackup(userId: number): Promise<SecureBackupRecord | null> {
  const db = await getDb();
  if (!db) throw new Error("Backup storage is unavailable.");
  const [record] = await db.select().from(secureBackups).where(eq(secureBackups.userId, userId)).limit(1);
  return record ?? null;
}

export async function saveSecureBackup(
  userId: number,
  expectedRevision: number,
  payload: SecureBackupPayload,
): Promise<{ saved: true; backup: SecureBackupRecord } | { conflict: true; backup: SecureBackupRecord | null }> {
  const db = await getDb();
  if (!db) throw new Error("Backup storage is unavailable.");

  try {
    return await db.transaction(async (tx) => {
      const [current] = await tx.select().from(secureBackups)
        .where(eq(secureBackups.userId, userId)).limit(1).for("update");
      const currentRevision = current?.revision ?? 0;
      if (currentRevision !== expectedRevision) return { conflict: true as const, backup: current ?? null };

      const revision = currentRevision + 1;
      if (current) {
        await tx.update(secureBackups).set({ ...payload, revision, updatedAt: new Date() })
          .where(and(eq(secureBackups.userId, userId), eq(secureBackups.revision, expectedRevision)));
      } else {
        await tx.insert(secureBackups).values({ userId, ...payload, revision });
      }
      const [saved] = await tx.select().from(secureBackups).where(eq(secureBackups.userId, userId)).limit(1);
      if (!saved) throw new Error("Backup could not be saved.");
      return { saved: true as const, backup: saved };
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "ER_DUP_ENTRY" || code === "1062") {
      return { conflict: true, backup: await getSecureBackup(userId) };
    }
    throw error;
  }
}

export async function deleteSecureBackup(
  userId: number,
  expectedRevision: number,
): Promise<{ deleted: true } | { conflict: true; backup: SecureBackupRecord | null }> {
  const db = await getDb();
  if (!db) throw new Error("Backup storage is unavailable.");
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(secureBackups)
      .where(eq(secureBackups.userId, userId)).limit(1).for("update");
    if (!current) return { deleted: true as const };
    if (current.revision !== expectedRevision) return { conflict: true as const, backup: current };
    await tx.delete(secureBackups).where(and(
      eq(secureBackups.userId, userId),
      eq(secureBackups.revision, expectedRevision),
    ));
    return { deleted: true as const };
  });
}
