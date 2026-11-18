import * as Crypto from "expo-crypto";
import { AESSealedData, AESEncryptionKey, aesDecryptAsync, aesEncryptAsync } from "expo-crypto";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import type { CycleData, DailyLog, PeriodCycle } from "@/lib/cycle-types";

export const BACKUP_FORMAT_VERSION = 1 as const;
export const BACKUP_PBKDF2_ITERATIONS = 600_000;
export const MAX_BACKUP_BYTES = 4 * 1024 * 1024;
const KEY_BYTES = 32;
const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const AAD_PREFIX = "lunara.secure-backup:v1:";

export type BackupCiphertext = {
  formatVersion: typeof BACKUP_FORMAT_VERSION;
  salt: string;
  nonce: string;
  ciphertext: string;
};

export type RemoteBackup = BackupCiphertext & {
  revision: number;
  updatedAt: string;
};

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

export function bytesToBase64(bytes: Uint8Array): string {
  const BufferImpl = (globalThis as typeof globalThis & { Buffer?: { from: (value: Uint8Array) => { toString: (encoding: string) => string } } }).Buffer;
  if (BufferImpl) return BufferImpl.from(bytes).toString("base64");
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error("Encrypted backup data has an invalid encoding.");
  }
  const BufferImpl = (globalThis as typeof globalThis & { Buffer?: { from: (value: string, encoding: string) => Uint8Array } }).Buffer;
  if (BufferImpl) return new Uint8Array(BufferImpl.from(value, "base64"));
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function snapshotAad(salt: string): Uint8Array {
  return textEncoder.encode(`${AAD_PREFIX}${salt}`);
}

export function validateCycleData(value: unknown): CycleData {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("The backup does not contain a valid Lunara profile.");
  const candidate = value as Record<string, unknown>;
  const profile = candidate.profile as Record<string, unknown> | undefined;
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new Error("The backup profile is incomplete.");
  const reminders = profile.reminderPreferences as Record<string, unknown> | undefined;
  if (
    typeof profile.firstName !== "string" || profile.firstName.length > 80 ||
    !Number.isInteger(profile.cycleLength) || (profile.cycleLength as number) < 21 || (profile.cycleLength as number) > 45 ||
    !Number.isInteger(profile.periodDuration) || (profile.periodDuration as number) < 2 || (profile.periodDuration as number) > 10 ||
    !Array.isArray(profile.goals) || profile.goals.length > 32 || !profile.goals.every((goal) => typeof goal === "string" && goal.length <= 100) ||
    typeof profile.discreetMode !== "boolean" || typeof profile.onboarded !== "boolean" ||
    !reminders || typeof reminders.period !== "boolean" || typeof reminders.fertile !== "boolean" || typeof reminders.daily !== "boolean"
  ) throw new Error("The backup profile contains unsupported values.");

  if (!Array.isArray(candidate.cycles) || candidate.cycles.length > 10_000) throw new Error("The backup cycle history is invalid or too large.");
  const cycles = candidate.cycles as PeriodCycle[];
  if (!cycles.every((cycle) => cycle && typeof cycle.id === "string" && cycle.id.length <= 120 && isIsoDate(cycle.startDate) && isIsoDate(cycle.endDate))) {
    throw new Error("The backup cycle history contains an invalid date.");
  }

  const logs = candidate.logs as Record<string, DailyLog> | undefined;
  if (!logs || typeof logs !== "object" || Array.isArray(logs) || Object.keys(logs).length > 50_000) throw new Error("The backup daily log is invalid or too large.");
  const flows = new Set(["None", "Spotting", "Light", "Medium", "Heavy"]);
  for (const [date, rawLog] of Object.entries(logs)) {
    const log = rawLog as DailyLog;
    if (
      !isIsoDate(date) || !log || typeof log !== "object" || log.date !== date || !flows.has(log.flow) ||
      !Array.isArray(log.symptoms) || log.symptoms.length > 100 || !log.symptoms.every((item) => typeof item === "string" && item.length <= 100) ||
      ![log.mood, log.pain, log.energy, log.sleep].every((item) => typeof item === "number" && Number.isFinite(item)) ||
      typeof log.sexualActivity !== "boolean" || typeof log.note !== "string" || log.note.length > 20_000
    ) throw new Error("The backup contains an invalid daily entry.");
  }
  return value as CycleData;
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function serializeCycleData(data: CycleData): string {
  const serialized = JSON.stringify(data);
  if (textEncoder.encode(serialized).length > MAX_BACKUP_BYTES) {
    throw new Error("This backup is larger than Lunara can securely sync right now.");
  }
  return serialized;
}

export async function digestCycleData(data: CycleData): Promise<string> {
  const bytes = textEncoder.encode(serializeCycleData(data));
  return bytesToHex(sha256(bytes));
}

export async function randomBackupSalt(): Promise<string> {
  return bytesToBase64(await Crypto.getRandomBytesAsync(SALT_BYTES));
}

export function validatePassphrase(passphrase: string): void {
  if ([...passphrase.normalize("NFKC")].length < 12) {
    throw new Error("Use a recovery passphrase with at least 12 characters.");
  }
}

export async function deriveBackupKey(passphrase: string, salt: string): Promise<string> {
  validatePassphrase(passphrase);
  const saltBytes = base64ToBytes(salt);
  if (saltBytes.length !== SALT_BYTES) throw new Error("This backup has an invalid recovery salt.");
  const key = await pbkdf2Async(sha256, passphrase.normalize("NFKC"), saltBytes, {
    dkLen: KEY_BYTES,
    c: BACKUP_PBKDF2_ITERATIONS,
  });
  return bytesToBase64(key);
}

function importKey(encodedKey: string): Promise<AESEncryptionKey> {
  const key = base64ToBytes(encodedKey);
  if (key.length !== KEY_BYTES) throw new Error("The saved recovery key is invalid. Enter your recovery passphrase again.");
  return AESEncryptionKey.import(key);
}

export async function encryptCycleData(data: CycleData, encodedKey: string, salt: string): Promise<BackupCiphertext> {
  const saltBytes = base64ToBytes(salt);
  if (saltBytes.length !== SALT_BYTES) throw new Error("The backup recovery salt is invalid.");
  const nonce = await Crypto.getRandomBytesAsync(NONCE_BYTES);
  const key = await importKey(encodedKey);
  const plaintext = textEncoder.encode(serializeCycleData(data));
  const sealed = await aesEncryptAsync(plaintext, key, {
    nonce: { bytes: nonce },
    tagLength: TAG_BYTES,
    additionalData: snapshotAad(salt),
  });
  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    salt,
    nonce: bytesToBase64(nonce),
    ciphertext: await sealed.ciphertext({ includeTag: true, encoding: "base64" }),
  };
}

export async function decryptCycleData(backup: BackupCiphertext, encodedKey: string): Promise<CycleData> {
  if (backup.formatVersion !== BACKUP_FORMAT_VERSION) throw new Error("This backup format is not supported by this version of Lunara.");
  const salt = base64ToBytes(backup.salt);
  const nonce = base64ToBytes(backup.nonce);
  const ciphertext = base64ToBytes(backup.ciphertext);
  if (salt.length !== SALT_BYTES || nonce.length !== NONCE_BYTES || ciphertext.length < TAG_BYTES || ciphertext.length > MAX_BACKUP_BYTES + TAG_BYTES) {
    throw new Error("The encrypted backup is incomplete or has an unsupported size.");
  }
  const key = await importKey(encodedKey);
  const sealed = AESSealedData.fromParts(nonce, ciphertext, TAG_BYTES);
  let plaintext: Uint8Array;
  try {
    plaintext = await aesDecryptAsync(sealed, key, { additionalData: snapshotAad(backup.salt) }) as Uint8Array;
  } catch {
    throw new Error("That recovery passphrase did not unlock this backup. Check it and try again.");
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(textDecoder.decode(plaintext));
  } catch {
    throw new Error("The encrypted backup could not be read. Your local data has not changed.");
  }
  return validateCycleData(decoded);
}
