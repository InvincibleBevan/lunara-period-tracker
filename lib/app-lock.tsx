import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Modal, Platform, StyleSheet, Text, View } from "react-native";

import { PrimaryButton } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";

const APP_LOCK_KEY = "lunara.security.app-lock.enabled.v1";

type LockActionResult = { ok: boolean; message: string };
type AppLockContextValue = {
  enabled: boolean;
  available: boolean;
  busy: boolean;
  enable: () => Promise<LockActionResult>;
  disable: () => Promise<LockActionResult>;
};

const AppLockContext = createContext<AppLockContextValue | null>(null);

function messageForAuthenticationError(error?: LocalAuthentication.LocalAuthenticationError) {
  if (!error || error === "user_cancel" || error === "app_cancel" || error === "system_cancel") return "";
  if (error === "not_enrolled" || error === "passcode_not_set" || error === "not_available") {
    return "Set up a biometric or screen-lock PIN in your device settings, then try again.";
  }
  if (error === "lockout") return "Too many attempts. Use your device credential or try again later.";
  return "Lunara could not verify your device. Try again.";
}

export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const enabledRef = useRef(false);
  const lockedRef = useRef(false);
  const authenticationInProgress = useRef(false);

  const setEnabledState = useCallback((value: boolean) => {
    enabledRef.current = value;
    setEnabled(value);
  }, []);
  const setLockedState = useCallback((value: boolean) => {
    lockedRef.current = value;
    setLocked(value);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      let storedEnabled = false;
      if (Platform.OS !== "web") {
        try {
          storedEnabled = (await SecureStore.getItemAsync(APP_LOCK_KEY)) === "true";
        } catch {
          // A read failure must never be interpreted as consent to show private data unlocked.
          storedEnabled = true;
          setErrorMessage("The saved app-lock setting could not be read. Verify your device to continue.");
        }
      }
      if (!active) return;
      setEnabledState(storedEnabled);
      setLockedState(storedEnabled);
      setInitialized(true);
    };
    void load();
    return () => { active = false; };
  }, [setEnabledState, setLockedState]);

  const authenticate = useCallback(async (promptMessage: string) => {
    if (Platform.OS === "web" || authenticationInProgress.current) return false;
    authenticationInProgress.current = true;
    setBusy(true);
    setErrorMessage("");
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        promptSubtitle: "Your cycle details stay on this device.",
        promptDescription: "Unlock your private Lunara profile.",
        cancelLabel: "Cancel",
        fallbackLabel: "Use device passcode",
        disableDeviceFallback: false,
      });
      if (!result.success) {
        setErrorMessage(messageForAuthenticationError(result.error));
        return false;
      }
      setLockedState(false);
      setErrorMessage("");
      return true;
    } catch {
      setErrorMessage("Device authentication is unavailable. Your local data remains on this device.");
      return false;
    } finally {
      authenticationInProgress.current = false;
      setBusy(false);
    }
  }, [setLockedState]);

  const enable = useCallback(async (): Promise<LockActionResult> => {
    if (Platform.OS === "web") {
      return { ok: false, message: "App lock is available in the installed iOS or Android app." };
    }
    try {
      const securityLevel = await LocalAuthentication.getEnrolledLevelAsync();
      if (securityLevel === LocalAuthentication.SecurityLevel.NONE) {
        return { ok: false, message: "Set up a biometric or screen-lock PIN in your device settings first." };
      }
      const verified = await authenticate("Enable Lunara app lock");
      if (!verified) return { ok: false, message: "App lock was not enabled." };
      await SecureStore.setItemAsync(APP_LOCK_KEY, "true");
      setEnabledState(true);
      setLockedState(false);
      return { ok: true, message: "App lock is on. Lunara stores no biometric data or device PIN." };
    } catch {
      return { ok: false, message: "Could not save the app-lock preference on this device." };
    }
  }, [authenticate, setEnabledState, setLockedState]);

  const disable = useCallback(async (): Promise<LockActionResult> => {
    if (!enabledRef.current) return { ok: true, message: "App lock is already off." };
    const verified = await authenticate("Turn off Lunara app lock");
    if (!verified) return { ok: false, message: "App lock remains on." };
    try {
      await SecureStore.deleteItemAsync(APP_LOCK_KEY);
      setEnabledState(false);
      setLockedState(false);
      return { ok: true, message: "App lock is off." };
    } catch {
      return { ok: false, message: "Could not update the app-lock preference. App lock remains on." };
    }
  }, [authenticate, setEnabledState, setLockedState]);

  useEffect(() => {
    if (!initialized || !enabled || !locked || Platform.OS === "web" || AppState.currentState !== "active") return;
    const timer = setTimeout(() => { void authenticate("Unlock Lunara"); }, 250);
    return () => clearTimeout(timer);
  }, [initialized, enabled, locked, authenticate]);

  useEffect(() => {
    if (!initialized || Platform.OS === "web") return;
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener("change", (nextState) => {
      const wasActive = previousState === "active";
      previousState = nextState;
      if (wasActive && nextState !== "active" && enabledRef.current && !authenticationInProgress.current) {
        setLockedState(true);
      }
      if (nextState === "active" && enabledRef.current && lockedRef.current && !authenticationInProgress.current) {
        void authenticate("Unlock Lunara");
      }
    });
    return () => subscription.remove();
  }, [initialized, authenticate, setLockedState]);

  const value: AppLockContextValue = {
    enabled,
    available: Platform.OS !== "web",
    busy,
    enable,
    disable,
  };

  return (
    <AppLockContext.Provider value={value}>
      {initialized ? children : <View style={styles.shell} />}
      <Modal visible={initialized && locked} animationType="fade" onRequestClose={() => undefined}>
        <View style={styles.lockScreen}>
          <View style={styles.lockMark}><Text style={styles.lockMarkText}>L</Text></View>
          <Text style={styles.wordmark}>LUNARA</Text>
          <Text style={styles.title}>Your privacy, protected.</Text>
          <Text style={styles.body}>Unlock with your device biometrics or screen-lock PIN. Lunara never stores either.</Text>
          {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
          <View style={styles.action}>
            <PrimaryButton label={busy ? "Checking…" : "Unlock Lunara"} icon="lock-open-outline" disabled={busy} onPress={() => { void authenticate("Unlock Lunara"); }} />
          </View>
        </View>
      </Modal>
    </AppLockContext.Provider>
  );
}

export function useAppLock() {
  const context = useContext(AppLockContext);
  if (!context) throw new Error("useAppLock must be used inside AppLockProvider");
  return context;
}

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: lunara.canvas },
  lockScreen: { flex: 1, justifyContent: "center", alignItems: "center", padding: 30, backgroundColor: lunara.canvas },
  lockMark: { width: 58, height: 58, borderRadius: 29, backgroundColor: lunara.plum, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  lockMarkText: { color: "white", fontFamily: lunara.serif, fontWeight: "700", fontSize: 28 },
  wordmark: { color: lunara.plumDark, fontFamily: lunara.serif, fontWeight: "700", letterSpacing: 3, fontSize: 14 },
  title: { marginTop: 32, color: lunara.ink, fontFamily: lunara.serif, fontSize: 26, textAlign: "center" },
  body: { color: lunara.muted, fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 9, maxWidth: 300 },
  error: { color: lunara.plumDark, fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 15, maxWidth: 300 },
  action: { width: "100%", maxWidth: 330, marginTop: 24 },
});
