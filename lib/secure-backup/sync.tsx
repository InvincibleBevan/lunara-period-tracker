import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import type { CycleData } from "@/lib/cycle-types";
import { useCycleData } from "@/lib/cycle-data";
import * as AuthApi from "@/lib/_core/api";
import {
  decryptCycleData,
  deriveBackupKey,
  digestCycleData,
  encryptCycleData,
  randomBackupSalt,
  validatePassphrase,
  type RemoteBackup,
} from "./crypto";
import { deleteEncryptedBackup, fetchEncryptedBackup, saveEncryptedBackup } from "./api";

const PREFERENCES_KEY = "lunara.secure-backup.preferences.v1";
const SYNC_MARK_KEY = "lunara.secure-backup.mark.v1";
const KEY_STORAGE_PREFIX = "lunara.secure-backup.key.v1.";

type Preferences = { accountOpenId: string; enabled: boolean; paused: boolean };
type LocalMark = { accountOpenId: string; revision: number; digest: string; salt: string };
type CachedKey = { encoded: string; salt: string };
export type BackupStatus = "loading" | "signed-out" | "disabled" | "no-backup" | "locked" | "remote-available" | "conflict" | "syncing" | "synced" | "paused" | "error";
type Account = NonNullable<Awaited<ReturnType<typeof AuthApi.getMe>>>;

type BackupSyncValue = {
  account: Account | null;
  enabled: boolean;
  paused: boolean;
  status: BackupStatus;
  message: string;
  remote: RemoteBackup | null;
  busy: boolean;
  canRememberKey: boolean;
  refresh: () => Promise<void>;
  enableBackup: (passphrase: string, confirmPassphrase: string, rememberKey: boolean) => Promise<void>;
  unlockBackup: (passphrase: string, rememberKey: boolean) => Promise<void>;
  syncNow: () => Promise<void>;
  keepLocalCopy: () => Promise<void>;
  restoreRemoteCopy: () => Promise<void>;
  setPaused: (paused: boolean) => Promise<void>;
  deleteCloudBackup: () => Promise<void>;
};

const BackupSyncContext = createContext<BackupSyncValue | null>(null);

function isBlankLocalData(data: CycleData): boolean {
  const { profile } = data;
  // Earlier releases persisted `period: true` as the untouched default; it is not customization on a blank profile.
  return !profile.onboarded && !profile.firstName && profile.cycleLength === 28 && profile.periodDuration === 5 &&
    profile.goals.length === 0 && !profile.discreetMode &&
    !profile.reminderPreferences.ovulation && !profile.reminderPreferences.lowerChance && !profile.reminderPreferences.daily &&
    data.cycles.length === 0 && Object.keys(data.logs).length === 0;
}

function keyStorageName(openId: string): string {
  return `${KEY_STORAGE_PREFIX}${encodeURIComponent(openId)}`;
}

async function readPreferences(): Promise<Preferences | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFERENCES_KEY);
    return raw ? JSON.parse(raw) as Preferences : null;
  } catch {
    return null;
  }
}

async function savePreferences(value: Preferences): Promise<void> {
  await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(value));
}

async function readLocalMark(): Promise<LocalMark | null> {
  try {
    const raw = Platform.OS === "web"
      ? (typeof window === "undefined" ? null : window.sessionStorage.getItem(SYNC_MARK_KEY))
      : await SecureStore.getItemAsync(SYNC_MARK_KEY);
    return raw ? JSON.parse(raw) as LocalMark : null;
  } catch {
    return null;
  }
}

async function saveLocalMark(value: LocalMark): Promise<void> {
  const raw = JSON.stringify(value);
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.sessionStorage.setItem(SYNC_MARK_KEY, raw);
  } else {
    await SecureStore.setItemAsync(SYNC_MARK_KEY, raw);
  }
}

async function clearLocalMark(): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.sessionStorage.removeItem(SYNC_MARK_KEY);
  } else {
    await SecureStore.deleteItemAsync(SYNC_MARK_KEY);
  }
}

async function readCachedKey(openId: string): Promise<CachedKey | null> {
  if (Platform.OS === "web") return null;
  try {
    const raw = await SecureStore.getItemAsync(keyStorageName(openId));
    return raw ? JSON.parse(raw) as CachedKey : null;
  } catch {
    return null;
  }
}

async function saveCachedKey(openId: string, key: CachedKey, remember: boolean): Promise<void> {
  if (Platform.OS === "web") return;
  if (remember) await SecureStore.setItemAsync(keyStorageName(openId), JSON.stringify(key));
  else await SecureStore.deleteItemAsync(keyStorageName(openId));
}

async function forgetCachedKey(openId: string): Promise<void> {
  if (Platform.OS !== "web") await SecureStore.deleteItemAsync(keyStorageName(openId));
}

export function BackupSyncProvider({ children }: { children: React.ReactNode }) {
  const cycle = useCycleData();
  const dataRef = useRef(cycle.data);
  dataRef.current = cycle.data;
  const accountRef = useRef<Account | null>(null);
  const preferencesRef = useRef<Preferences | null>(null);
  const remoteRef = useRef<RemoteBackup | null>(null);
  const keyRef = useRef<CachedKey | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [remote, setRemote] = useState<RemoteBackup | null>(null);
  const [status, setStatus] = useState<BackupStatus>("loading");
  const [message, setMessage] = useState("Checking your private backup settings…");
  const [busy, setBusy] = useState(false);
  const refreshLock = useRef(false);
  const refreshQueued = useRef(false);
  const refreshHandler = useRef<() => Promise<void>>(async () => {});
  const operationLock = useRef(false);

  const updateRemote = useCallback((value: RemoteBackup | null) => {
    remoteRef.current = value;
    setRemote(value);
  }, []);

  const updateKey = useCallback((value: CachedKey | null) => {
    keyRef.current = value;
  }, []);

  const updateAccount = useCallback((value: Account | null) => {
    accountRef.current = value;
    setAccount(value);
  }, []);

  const updatePreferences = useCallback(async (value: Preferences | null) => {
    preferencesRef.current = value;
    setPreferences(value);
    if (value) await savePreferences(value);
  }, []);

  const reconcile = useCallback(async (currentAccount: Account, currentRemote: RemoteBackup | null, currentKey: CachedKey | null, paused = false) => {
    const savedMark = await readLocalMark();
    const localData = dataRef.current;
    const blank = isBlankLocalData(localData);

    if (!currentRemote) {
      if (savedMark?.accountOpenId === currentAccount.openId && savedMark.revision > 0) {
        setStatus("conflict");
        setMessage("The cloud copy is missing or was removed elsewhere. Your local entries are safe; choose whether to create a new encrypted copy.");
      } else {
        setStatus("no-backup");
        setMessage("No cloud copy exists yet. Your data remains on this device until you create an encrypted backup.");
      }
      return;
    }

    if (!currentKey || currentKey.salt !== currentRemote.salt) {
      updateKey(null);
      setStatus("locked");
      setMessage("Enter your recovery passphrase to unlock the encrypted cloud copy.");
      return;
    }

    const markMatchesAccount = savedMark?.accountOpenId === currentAccount.openId;
    if (!markMatchesAccount) {
      setStatus(blank ? "remote-available" : "conflict");
      setMessage(blank
        ? "An encrypted cloud copy is available. Unlock it, then choose Restore to this device."
        : "This device also has local entries. Choose which copy to keep; Lunara will not overwrite either one automatically.");
      return;
    }
    if (savedMark.revision !== currentRemote.revision) {
      setStatus("conflict");
      setMessage("This account has a newer cloud revision than this device. Choose the copy you want to keep.");
      return;
    }

    const localDigest = await digestCycleData(localData);
    if (localDigest === savedMark.digest) {
      setStatus(paused ? "paused" : "synced");
      setMessage(paused
        ? `Sync is paused. The encrypted cloud copy is up to date${currentRemote.updatedAt ? ` · ${new Date(currentRemote.updatedAt).toLocaleString()}` : ""}.`
        : `Encrypted and up to date${currentRemote.updatedAt ? ` · ${new Date(currentRemote.updatedAt).toLocaleString()}` : ""}.`);
      return;
    }

    setStatus(paused ? "paused" : "synced");
    setMessage(paused ? "Sync is paused. Local changes stay on this device until you resume." : "Local changes are ready to sync securely.");
  }, [updateKey]);

  const loadAccountAndBackup = useCallback(async () => {
    if (!cycle.ready) return;
    if (refreshLock.current) {
      refreshQueued.current = true;
      return;
    }
    refreshLock.current = true;
    setStatus("loading");
    setMessage("Checking your private backup settings…");
    try {
      const currentAccount = await AuthApi.getMe();
      updateAccount(currentAccount);
      if (!currentAccount) {
        updateRemote(null);
        updateKey(null);
        setStatus("signed-out");
        setMessage("Secure cloud backup is unavailable while signed out. Your cycle data stays on this device.");
        return;
      }
      const storedPreferences = await readPreferences();
      if (!storedPreferences || storedPreferences.accountOpenId !== currentAccount.openId || !storedPreferences.enabled) {
        preferencesRef.current = storedPreferences?.accountOpenId === currentAccount.openId ? storedPreferences : null;
        setPreferences(preferencesRef.current);
        updateRemote(null);
        updateKey(null);
        setStatus("disabled");
        setMessage("Backup is off. Lunara keeps your cycle data on this device unless you opt in.");
        return;
      }
      preferencesRef.current = storedPreferences;
      setPreferences(storedPreferences);
      const currentRemote = await fetchEncryptedBackup();
      updateRemote(currentRemote);
      let cached = keyRef.current;
      if (!cached) cached = await readCachedKey(currentAccount.openId);
      updateKey(cached);
      await reconcile(currentAccount, currentRemote, cached, storedPreferences.paused);
      if (currentRemote && cached && cached.salt === currentRemote.salt) {
        const mark = await readLocalMark();
        if (!storedPreferences.paused && mark?.accountOpenId === currentAccount.openId && mark.revision === currentRemote.revision) {
          const localDigest = await digestCycleData(dataRef.current);
          if (localDigest !== mark.digest) await pushSnapshot(currentAccount, currentRemote, cached, dataRef.current);
        }
      }
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "The encrypted backup could not be checked. Your local data is safe.");
    } finally {
      refreshLock.current = false;
      if (refreshQueued.current) {
        refreshQueued.current = false;
        void refreshHandler.current();
      }
    }
  }, [cycle.ready, reconcile, updateAccount, updateKey, updateRemote]);
  refreshHandler.current = loadAccountAndBackup;

  const pushSnapshot = useCallback(async (currentAccount: Account, currentRemote: RemoteBackup | null, currentKey: CachedKey, localData: CycleData) => {
    setStatus("syncing");
    setMessage("Encrypting this device’s changes…");
    const salt = currentRemote?.salt ?? currentKey.salt;
    if (preferencesRef.current?.accountOpenId === currentAccount.openId && preferencesRef.current.paused) {
      setStatus("paused");
      setMessage("Sync is paused. Local changes stay on this device until you resume.");
      return;
    }
    const encrypted = await encryptCycleData(localData, currentKey.encoded, salt);
    if (preferencesRef.current?.accountOpenId === currentAccount.openId && preferencesRef.current.paused) {
      setStatus("paused");
      setMessage("Sync was paused before upload. Local changes stay on this device.");
      return;
    }
    const snapshotDigest = await digestCycleData(localData);
    const result = await saveEncryptedBackup(currentRemote?.revision ?? 0, encrypted);
    if ("conflict" in result) {
      updateRemote(result.backup);
      setStatus("conflict");
      if (result.backup && result.backup.salt !== currentKey.salt) updateKey(null);
      setMessage("A newer cloud copy appeared before this update finished. Review both copies before choosing again.");
      return;
    }
    updateRemote(result.backup);
    await saveLocalMark({
      accountOpenId: currentAccount.openId,
      revision: result.backup.revision,
      digest: snapshotDigest,
      salt: result.backup.salt,
    });
    const localChanged = (await digestCycleData(dataRef.current)) !== snapshotDigest;
    const wasPaused = preferencesRef.current?.accountOpenId === currentAccount.openId && preferencesRef.current.paused;
    setStatus(wasPaused ? "paused" : "synced");
    setMessage(wasPaused
      ? "Sync paused after the current encrypted upload. Newer local edits, if any, stay on this device."
      : localChanged ? "Encrypted copy updated. New local edits are ready to sync." : `Encrypted and up to date · ${new Date(result.backup.updatedAt).toLocaleString()}.`);
  }, [updateKey, updateRemote]);

  useEffect(() => {
    if (cycle.ready) void loadAccountAndBackup();
  }, [cycle.ready, loadAccountAndBackup]);

  const refresh = useCallback(async () => {
    await loadAccountAndBackup();
  }, [loadAccountAndBackup]);

  const enableBackup = useCallback(async (passphrase: string, confirmPassphrase: string, rememberKey: boolean) => {
    const currentAccount = accountRef.current;
    if (!currentAccount) throw new Error("An authenticated account is required to enable secure backup.");
    validatePassphrase(passphrase);
    if (passphrase !== confirmPassphrase) throw new Error("The two recovery passphrases do not match.");
    if (operationLock.current) return;
    operationLock.current = true;
    setBusy(true);
    try {
      const setupLocalData = dataRef.current;
      const setupLocalDigest = await digestCycleData(setupLocalData);
      const currentRemote = await fetchEncryptedBackup();
      updateRemote(currentRemote);
      if (!currentRemote) {
        const salt = await randomBackupSalt();
        const encodedKey = await deriveBackupKey(passphrase, salt);
        const currentKey = { encoded: encodedKey, salt };
        const encrypted = await encryptCycleData(setupLocalData, encodedKey, salt);
        const result = await saveEncryptedBackup(0, encrypted);
        if ("conflict" in result) {
          updateRemote(result.backup);
          updateKey(null);
          setStatus("locked");
          setMessage("A cloud copy was created on another device at the same time. Unlock it and choose which copy to keep.");
          await updatePreferences({ accountOpenId: currentAccount.openId, enabled: true, paused: false });
          return;
        }
        updateRemote(result.backup);
        updateKey(currentKey);
        await saveCachedKey(currentAccount.openId, currentKey, rememberKey);
        await updatePreferences({ accountOpenId: currentAccount.openId, enabled: true, paused: false });
        await saveLocalMark({ accountOpenId: currentAccount.openId, revision: result.backup.revision, digest: setupLocalDigest, salt });
        const hasNewerLocalEdits = (await digestCycleData(dataRef.current)) !== setupLocalDigest;
        setStatus("synced");
        setMessage(hasNewerLocalEdits ? "Encrypted copy created. Newer local edits are waiting to sync." : `Encrypted and up to date · ${new Date(result.backup.updatedAt).toLocaleString()}.`);
        return;
      }

      const encodedKey = await deriveBackupKey(passphrase, currentRemote.salt);
      const currentKey = { encoded: encodedKey, salt: currentRemote.salt };
      const decryptedRemote = await decryptCycleData(currentRemote, encodedKey);
      updateKey(currentKey);
      await saveCachedKey(currentAccount.openId, currentKey, rememberKey);
      await updatePreferences({ accountOpenId: currentAccount.openId, enabled: true, paused: false });
      if (isBlankLocalData(setupLocalData)) {
        const localChanged = (await digestCycleData(dataRef.current)) !== setupLocalDigest;
        const latestRemote = await fetchEncryptedBackup();
        if (localChanged || !latestRemote || latestRemote.revision !== currentRemote.revision || latestRemote.salt !== currentRemote.salt) {
          updateRemote(latestRemote);
          setStatus("conflict");
          setMessage("The device or cloud copy changed during setup. Neither copy was replaced; review the latest copies before choosing.");
          return;
        }
        cycle.replaceData(decryptedRemote);
        await saveLocalMark({ accountOpenId: currentAccount.openId, revision: currentRemote.revision, digest: await digestCycleData(decryptedRemote), salt: currentRemote.salt });
        setStatus("synced");
        setMessage(`Restored and encrypted · ${new Date(currentRemote.updatedAt).toLocaleString()}.`);
      } else {
        setStatus("conflict");
        setMessage("Both this device and the cloud have data. Choose the copy you want to keep.");
      }
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Secure backup could not be enabled. Your local data is safe.");
      throw error;
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }, [cycle.replaceData, updateKey, updatePreferences, updateRemote]);

  const unlockBackup = useCallback(async (passphrase: string, rememberKey: boolean) => {
    const currentAccount = accountRef.current;
    if (!currentAccount) throw new Error("An authenticated account is required to unlock secure backup.");
    validatePassphrase(passphrase);
    if (operationLock.current) return;
    operationLock.current = true;
    setBusy(true);
    try {
      const currentRemote = await fetchEncryptedBackup();
      updateRemote(currentRemote);
      if (!currentRemote) {
        setStatus("no-backup");
        setMessage("No cloud copy exists to unlock. Create a new encrypted backup from this device.");
        return;
      }
      const encodedKey = await deriveBackupKey(passphrase, currentRemote.salt);
      const currentKey = { encoded: encodedKey, salt: currentRemote.salt };
      await decryptCycleData(currentRemote, encodedKey);
      updateKey(currentKey);
      await saveCachedKey(currentAccount.openId, currentKey, rememberKey);
      const currentPreferences = preferencesRef.current;
      if (!currentPreferences?.enabled || currentPreferences.accountOpenId !== currentAccount.openId) {
        await updatePreferences({ accountOpenId: currentAccount.openId, enabled: true, paused: false });
      }
      const mark = await readLocalMark();
      if (mark?.accountOpenId === currentAccount.openId && mark.revision === currentRemote.revision) {
        setStatus("synced");
        setMessage("Backup unlocked. Checking this device for changes…");
        await reconcile(currentAccount, currentRemote, currentKey, currentPreferences?.paused ?? false);
      } else if (isBlankLocalData(dataRef.current)) {
        setStatus("remote-available");
        setMessage("Backup unlocked. Choose Restore to load it onto this device.");
      } else {
        setStatus("conflict");
        setMessage("Backup unlocked. Choose which copy you want to keep.");
      }
    } catch (error) {
      setStatus("locked");
      setMessage(error instanceof Error ? error.message : "The backup could not be unlocked.");
      throw error;
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }, [reconcile, updateKey, updatePreferences, updateRemote]);

  const syncNow = useCallback(async () => {
    const currentAccount = accountRef.current;
    const currentPreferences = preferencesRef.current;
    const currentKey = keyRef.current;
    if (!currentAccount || !currentPreferences?.enabled || currentPreferences.paused) return;
    if (!currentKey) {
      setStatus("locked");
      setMessage("Unlock the encrypted backup before syncing.");
      return;
    }
    if (operationLock.current) return;
    operationLock.current = true;
    setBusy(true);
    try {
      const currentRemote = await fetchEncryptedBackup();
      updateRemote(currentRemote);
      const mark = await readLocalMark();
      if (!currentRemote) {
        setStatus("conflict");
        setMessage("The cloud copy is missing. Create a new encrypted copy only if you want to keep this device’s data.");
        return;
      }
      if (currentRemote.salt !== currentKey.salt) {
        updateKey(null);
        setStatus("locked");
        setMessage("The cloud copy changed its recovery salt. Enter your recovery passphrase again.");
        return;
      }
      if (!mark || mark.accountOpenId !== currentAccount.openId || mark.revision !== currentRemote.revision) {
        setStatus("conflict");
        setMessage("This device and the cloud have different revisions. Choose the copy you want to keep.");
        return;
      }
      const digest = await digestCycleData(dataRef.current);
      if (digest === mark.digest) {
        setStatus("synced");
        setMessage(`Encrypted and up to date · ${new Date(currentRemote.updatedAt).toLocaleString()}.`);
        return;
      }
      await pushSnapshot(currentAccount, currentRemote, currentKey, dataRef.current);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Sync could not finish. Your local data is safe.");
      throw error;
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }, [pushSnapshot, updateKey, updateRemote]);

  useEffect(() => {
    if (!cycle.ready || status !== "synced" || !preferences?.enabled || preferences.paused || !account || !keyRef.current) return;
    const timer = setTimeout(() => {
      void syncNow().catch(() => undefined);
    }, 1200);
    return () => clearTimeout(timer);
  }, [account, cycle.data, cycle.ready, preferences, remote, status, syncNow]);

  const keepLocalCopy = useCallback(async () => {
    const currentAccount = accountRef.current;
    const currentKey = keyRef.current;
    if (!currentAccount) throw new Error("An authenticated account is required to sync the encrypted backup.");
    if (!currentKey) {
      setStatus("locked");
      setMessage("Unlock the latest cloud copy first, or create a new encrypted backup from this device.");
      return;
    }
    if (operationLock.current) return;
    operationLock.current = true;
    setBusy(true);
    try {
      const currentRemote = await fetchEncryptedBackup();
      const shownRemote = remoteRef.current;
      if (currentRemote && shownRemote && currentRemote.revision !== shownRemote.revision) {
        updateRemote(currentRemote);
        setStatus("conflict");
        setMessage("A newer cloud revision appeared. Review the updated timestamp and choose again.");
        return;
      }
      if (currentRemote && currentRemote.salt !== currentKey.salt) {
        updateRemote(currentRemote);
        updateKey(null);
        setStatus("locked");
        setMessage("The cloud copy uses a different recovery salt. Unlock it before choosing this device’s copy.");
        return;
      }
      await pushSnapshot(currentAccount, currentRemote, currentKey, dataRef.current);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Your local copy could not be synced.");
      throw error;
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }, [pushSnapshot, updateKey, updateRemote]);

  const restoreRemoteCopy = useCallback(async () => {
    const currentAccount = accountRef.current;
    const currentKey = keyRef.current;
    if (!currentAccount) throw new Error("An authenticated account is required to restore the encrypted backup.");
    if (operationLock.current) return;
    operationLock.current = true;
    setBusy(true);
    try {
      const startingLocalDigest = await digestCycleData(dataRef.current);
      const currentRemote = await fetchEncryptedBackup();
      if (!currentRemote) {
        updateRemote(null);
        setStatus("no-backup");
        setMessage("No cloud copy was found. Your local entries are unchanged.");
        return;
      }
      if (!currentKey || currentKey.salt !== currentRemote.salt) {
        updateRemote(currentRemote);
        updateKey(null);
        setStatus("locked");
        setMessage("Enter the recovery passphrase for the latest cloud copy.");
        return;
      }
      const restored = await decryptCycleData(currentRemote, currentKey.encoded);
      const localChanged = (await digestCycleData(dataRef.current)) !== startingLocalDigest;
      const latestRemote = await fetchEncryptedBackup();
      if (localChanged || !latestRemote || latestRemote.revision !== currentRemote.revision || latestRemote.salt !== currentRemote.salt) {
        updateRemote(latestRemote);
        setStatus("conflict");
        setMessage("The device or cloud copy changed during restore. Nothing was replaced; review the latest copies before choosing again.");
        return;
      }
      cycle.replaceData(restored);
      updateRemote(currentRemote);
      await saveLocalMark({ accountOpenId: currentAccount.openId, revision: currentRemote.revision, digest: await digestCycleData(restored), salt: currentRemote.salt });
      const stillPaused = preferencesRef.current?.accountOpenId === currentAccount.openId && preferencesRef.current.paused;
      setStatus(stillPaused ? "paused" : "synced");
      setMessage(stillPaused ? "Cloud copy restored. Sync is still paused." : `Restored and encrypted · ${new Date(currentRemote.updatedAt).toLocaleString()}.`);
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Restore could not finish. Your local data is unchanged.");
      throw error;
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }, [cycle.replaceData, updateKey, updateRemote]);

  const setPaused = useCallback(async (paused: boolean) => {
    const currentAccount = accountRef.current;
    if (!currentAccount) return;
    const current = preferencesRef.current;
    if (!current?.enabled || current.accountOpenId !== currentAccount.openId) return;
    await updatePreferences({ ...current, paused });
    setMessage(paused ? "Sync is paused. Your encrypted cloud copy is still retained." : "Sync resumed. Checking for changes…");
    if (paused) setStatus("paused");
    else await loadAccountAndBackup();
  }, [loadAccountAndBackup, updatePreferences]);

  const deleteCloudBackup = useCallback(async () => {
    const currentAccount = accountRef.current;
    if (!currentAccount) throw new Error("An authenticated account is required to manage the encrypted cloud backup.");
    if (operationLock.current) return;
    operationLock.current = true;
    setBusy(true);
    try {
      const currentRemote = await fetchEncryptedBackup();
      if (!currentRemote) {
        updateRemote(null);
      } else {
        const result = await deleteEncryptedBackup(currentRemote.revision);
        if ("conflict" in result) {
          updateRemote(result.backup);
          setStatus("conflict");
          setMessage("The cloud copy changed before it could be deleted. Review the latest backup and try again.");
          return;
        }
        updateRemote(null);
      }
      await updatePreferences({ accountOpenId: currentAccount.openId, enabled: false, paused: true });
      await forgetCachedKey(currentAccount.openId);
      await clearLocalMark();
      updateKey(null);
      setStatus("disabled");
      setMessage("The encrypted cloud copy was deleted. Your entries on this device were not changed.");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "The cloud copy could not be deleted.");
      throw error;
    } finally {
      operationLock.current = false;
      setBusy(false);
    }
  }, [updateKey, updatePreferences, updateRemote]);

  const value = useMemo<BackupSyncValue>(() => ({
    account,
    enabled: Boolean(preferences && preferences.accountOpenId === account?.openId && preferences.enabled),
    paused: Boolean(preferences && preferences.accountOpenId === account?.openId && preferences.paused),
    status,
    message,
    remote,
    busy,
    canRememberKey: Platform.OS !== "web",
    refresh,
    enableBackup,
    unlockBackup,
    syncNow,
    keepLocalCopy,
    restoreRemoteCopy,
    setPaused,
    deleteCloudBackup,
  }), [account, busy, deleteCloudBackup, enableBackup, keepLocalCopy, message, preferences, refresh, remote, restoreRemoteCopy, setPaused, status, syncNow, unlockBackup]);

  return <BackupSyncContext.Provider value={value}>{children}</BackupSyncContext.Provider>;
}

export function useBackupSync() {
  const context = useContext(BackupSyncContext);
  if (!context) throw new Error("useBackupSync must be used inside BackupSyncProvider");
  return context;
}
