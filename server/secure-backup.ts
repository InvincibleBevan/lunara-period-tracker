import type { Express, Request, Response } from "express";
import { deleteSecureBackup, getSecureBackup, saveSecureBackup } from "./db";
import type { SecureBackupRecord } from "./db";
import { sdk } from "./_core/sdk";

const FORMAT_VERSION = 1;
const MAX_CIPHERTEXT_CHARS = Math.ceil((4 * 1024 * 1024 + 16) * 4 / 3) + 8;

type BackupPayload = {
  formatVersion: number;
  salt: string;
  nonce: string;
  ciphertext: string;
};

function toClientBackup(record: SecureBackupRecord | null) {
  if (!record) return null;
  return {
    formatVersion: record.formatVersion,
    salt: record.salt,
    nonce: record.nonce,
    ciphertext: record.ciphertext,
    revision: record.revision,
    updatedAt: record.updatedAt.toISOString(),
  };
}

function isCanonicalBase64(value: unknown, expectedBytes?: number): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length % 4 !== 0 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) return false;
  const decoded = Buffer.from(value, "base64");
  return decoded.toString("base64") === value && (expectedBytes === undefined || decoded.length === expectedBytes);
}

function validatePayload(value: unknown): value is BackupPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const input = value as Record<string, unknown>;
  return input.formatVersion === FORMAT_VERSION &&
    isCanonicalBase64(input.salt, 16) &&
    isCanonicalBase64(input.nonce, 12) &&
    isCanonicalBase64(input.ciphertext) &&
    Buffer.from(input.ciphertext, "base64").length >= 16 &&
    input.ciphertext.length <= MAX_CIPHERTEXT_CHARS;
}

function validRevision(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) < 2_147_483_647;
}

async function requireAccount(req: Request, res: Response): Promise<number | null> {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!Number.isSafeInteger(user.id) || user.id <= 0 || user.isCron) {
      res.status(403).json({ error: "A signed-in Lunara account is required." });
      return null;
    }
    return user.id;
  } catch {
    res.status(401).json({ error: "Sign in to access secure backup." });
    return null;
  }
}

export function registerSecureBackupRoutes(app: Express) {
  app.get("/api/secure-backup", async (req, res) => {
    const userId = await requireAccount(req, res);
    if (!userId) return;
    try {
      res.json({ backup: toClientBackup(await getSecureBackup(userId)) });
    } catch {
      res.status(503).json({ error: "Secure backup storage is temporarily unavailable." });
    }
  });

  app.put("/api/secure-backup", async (req, res) => {
    const userId = await requireAccount(req, res);
    if (!userId) return;
    const input = req.body as Record<string, unknown> | null;
    const expectedRevision = input?.expectedRevision;
    if (!input || !validRevision(expectedRevision) || !validatePayload(input)) {
      res.status(400).json({ error: "The encrypted backup format or revision is invalid." });
      return;
    }
    try {
      const result = await saveSecureBackup(userId, expectedRevision, {
        formatVersion: input.formatVersion,
        salt: input.salt,
        nonce: input.nonce,
        ciphertext: input.ciphertext,
      });
      if ("conflict" in result) {
        res.status(409).json({ conflict: true, backup: toClientBackup(result.backup) });
        return;
      }
      res.json({ backup: toClientBackup(result.backup) });
    } catch {
      res.status(503).json({ error: "Secure backup storage is temporarily unavailable." });
    }
  });

  app.delete("/api/secure-backup", async (req, res) => {
    const userId = await requireAccount(req, res);
    if (!userId) return;
    const expectedRevision = (req.body as Record<string, unknown> | null)?.expectedRevision;
    if (!validRevision(expectedRevision)) {
      res.status(400).json({ error: "A valid backup revision is required." });
      return;
    }
    try {
      const result = await deleteSecureBackup(userId, expectedRevision);
      if ("conflict" in result) {
        res.status(409).json({ conflict: true, backup: toClientBackup(result.backup) });
        return;
      }
      res.json({ deleted: true });
    } catch {
      res.status(503).json({ error: "Secure backup storage is temporarily unavailable." });
    }
  });
}
