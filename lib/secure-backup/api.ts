import { Platform } from "react-native";
import { getApiBaseUrl } from "@/constants/oauth";
import * as Auth from "@/lib/_core/auth";
import type { BackupCiphertext, RemoteBackup } from "./crypto";

type BackupResponse = { backup: RemoteBackup | null };
type SaveResponse = { backup: RemoteBackup } | { conflict: true; backup: RemoteBackup | null };
type DeleteResponse = { deleted: true } | { conflict: true; backup: RemoteBackup | null };

async function backupRequest<T>(method: "GET" | "PUT" | "DELETE", body?: unknown): Promise<T> {
  const baseUrl = getApiBaseUrl().replace(/\/$/, "");
  const headers: Record<string, string> = { Accept: "application/json" };
  let url = `${baseUrl}/api/secure-backup`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (Platform.OS !== "web") {
    const token = await Auth.getSessionToken();
    if (!token) throw new Error("Sign in to access your encrypted backup.");
    headers.Authorization = `Bearer ${token}`;
  }
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: "include",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Lunara could not reach the backup service. Your data is still available on this device.");
  }
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (response.status === 409) return payload as T;
  if (response.status === 401 || response.status === 403) throw new Error("Your Lunara sign-in expired. Sign in again to continue.");
  if (!response.ok) {
    const message = typeof payload.error === "string" ? payload.error : "The encrypted backup service is unavailable.";
    throw new Error(message);
  }
  return payload as T;
}

export async function fetchEncryptedBackup(): Promise<RemoteBackup | null> {
  const result = await backupRequest<BackupResponse>("GET");
  return result.backup;
}

export async function saveEncryptedBackup(
  expectedRevision: number,
  encrypted: BackupCiphertext,
): Promise<SaveResponse> {
  return backupRequest<SaveResponse>("PUT", { expectedRevision, ...encrypted });
}

export async function deleteEncryptedBackup(expectedRevision: number): Promise<DeleteResponse> {
  return backupRequest<DeleteResponse>("DELETE", { expectedRevision });
}
