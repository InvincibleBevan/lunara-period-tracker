import { Ionicons } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card, SectionHeading } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";
import { useBackupSync } from "@/lib/secure-backup/sync";
import { validatePassphrase } from "@/lib/secure-backup/crypto";

type PassphraseMode = "setup" | "unlock";

const STATUS_LABELS: Record<string, string> = {
  loading: "Checking",
  "signed-out": "Local only",
  disabled: "Off",
  "no-backup": "No cloud copy",
  locked: "Locked",
  "remote-available": "Ready to restore",
  conflict: "Needs your choice",
  syncing: "Encrypting",
  synced: "Up to date",
  paused: "Paused",
  error: "Needs attention",
};

export function SecureBackupCard() {
  const backup = useBackupSync();
  const refreshBackup = backup.refresh;
  const [passphraseOpen, setPassphraseOpen] = useState(false);
  const [passphraseMode, setPassphraseMode] = useState<PassphraseMode>("setup");
  const [passphrase, setPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [consent, setConsent] = useState(false);
  const [rememberKey, setRememberKey] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [formError, setFormError] = useState("");

  useFocusEffect(useCallback(() => {
    void refreshBackup();
  }, [refreshBackup]));

  const openPassphrase = (mode: PassphraseMode) => {
    setPassphraseMode(mode);
    setPassphrase("");
    setConfirmation("");
    setConsent(false);
    setRememberKey(false);
    setFormError("");
    setPassphraseOpen(true);
  };

  const submitPassphrase = async () => {
    setFormError("");
    try {
      if (passphraseMode === "setup") {
        if (!consent) throw new Error("Confirm that you understand the cloud backup is encrypted and opt in to continue.");
        await backup.enableBackup(passphrase, confirmation, rememberKey);
      } else {
        await backup.unlockBackup(passphrase, rememberKey);
      }
      setPassphraseOpen(false);
      setPassphrase("");
      setConfirmation("");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "The backup action could not be completed.");
    }
  };

  const confirmDelete = async () => {
    try {
      await backup.deleteCloudBackup();
      setDeleteOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "The cloud copy could not be deleted.");
      setDeleteOpen(false);
    }
  };

  const statusLabel = STATUS_LABELS[backup.status] ?? "Local only";

  return (
    <>
      <SectionHeading eyebrow="Private by choice" title="Secure backup" />
      <Card style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.icon}><Ionicons name="shield-checkmark-outline" size={18} color={lunara.plum} /></View>
          <View style={styles.topCopy}>
            <Text style={styles.title}>{backup.enabled ? "Encrypted sync" : "Keep a private copy"}</Text>
            <Text style={styles.status}>{statusLabel}</Text>
          </View>
          {backup.status === "syncing" ? <Ionicons name="sync-outline" size={17} color={lunara.plum} /> : null}
        </View>
        <Text style={styles.description}>{backup.message}</Text>
        <Text style={styles.privacy}>Cycle details are encrypted on this device before upload. Lunara and Manus cannot read the cloud copy or recover a lost passphrase.</Text>

        {!backup.account ? (
          <ActionButton label={backup.busy ? "Opening sign-in…" : "Sign in with Manus"} icon="log-in-outline" onPress={() => void backup.signIn().catch((error) => setFormError(error instanceof Error ? error.message : "Sign-in could not start."))} disabled={backup.busy || backup.status === "loading"} />
        ) : null}
        {backup.account && !backup.enabled ? (
          <ActionButton label="Set up encrypted backup" icon="lock-closed-outline" onPress={() => openPassphrase("setup")} disabled={backup.busy || backup.status === "loading"} />
        ) : null}
        {backup.enabled && backup.status === "locked" ? (
          <ActionButton label="Enter recovery passphrase" icon="key-outline" onPress={() => openPassphrase("unlock")} disabled={backup.busy} />
        ) : null}
        {backup.enabled && backup.status === "no-backup" ? (
          <ActionButton label="Create a new cloud copy" icon="cloud-upload-outline" onPress={() => openPassphrase("setup")} disabled={backup.busy} />
        ) : null}
        {backup.enabled && backup.status === "remote-available" ? (
          <ActionButton label="Restore cloud copy to this device" icon="cloud-download-outline" onPress={() => void backup.restoreRemoteCopy().catch(() => undefined)} disabled={backup.busy} />
        ) : null}
        {backup.enabled && backup.status === "conflict" ? (
          <View style={styles.choiceGroup}>
            <Text style={styles.choiceHeading}>Choose one copy</Text>
            <Text style={styles.choiceText}>Keeping this device replaces the cloud copy. Restoring replaces this device’s current entries.</Text>
            <View style={styles.choiceButtons}>
              <ActionButton compact label="Keep this device" icon="phone-portrait-outline" onPress={() => void backup.keepLocalCopy().catch(() => undefined)} disabled={backup.busy} />
              <ActionButton compact secondary label="Restore cloud" icon="cloud-download-outline" onPress={() => void backup.restoreRemoteCopy().catch(() => undefined)} disabled={backup.busy} />
            </View>
          </View>
        ) : null}
        {backup.enabled && backup.status === "synced" ? (
          <ActionButton label={backup.busy ? "Syncing securely…" : "Sync now"} icon="sync-outline" onPress={() => void backup.syncNow().catch(() => undefined)} disabled={backup.busy || backup.paused} />
        ) : null}
        {backup.enabled && backup.status === "error" ? (
          <View style={styles.actionRow}>
            <ActionButton compact label="Try again" icon="refresh-outline" onPress={() => void backup.refresh()} disabled={backup.busy} />
            {backup.remote ? <ActionButton compact secondary label="Unlock" icon="key-outline" onPress={() => openPassphrase("unlock")} disabled={backup.busy} /> : null}
          </View>
        ) : null}

        {backup.enabled ? (
          <>
            <Pressable style={styles.pauseRow} onPress={() => void backup.setPaused(!backup.paused)} accessibilityRole="switch" accessibilityState={{ checked: !backup.paused }}>
              <View style={[styles.switch, !backup.paused && styles.switchOn]}><View style={[styles.switchThumb, !backup.paused && styles.switchThumbOn]} /></View>
              <Text style={styles.pauseText}>{backup.paused ? "Sync is paused" : "Pause automatic sync"}</Text>
            </Pressable>
            <TouchableOpacity style={styles.deleteCloud} onPress={() => setDeleteOpen(true)} disabled={backup.busy}>
              <Text style={styles.deleteCloudText}>Delete encrypted cloud copy</Text>
            </TouchableOpacity>
          </>
        ) : null}
        {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
        <View style={styles.recoveryNote}><Ionicons name="information-circle-outline" size={15} color={lunara.muted} /><Text style={styles.recoveryText}>{backup.canRememberKey ? "On this device, you may optionally keep only the derived key in secure storage." : "On the web, the derived key stays in this tab; enter your passphrase again after a new session."}</Text></View>
      </Card>

      <Modal visible={passphraseOpen} transparent animationType="fade" onRequestClose={() => !backup.busy && setPassphraseOpen(false)}>
        <View style={styles.overlay}>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.modalCard}>
              <View style={styles.modalIcon}><Ionicons name={passphraseMode === "setup" ? "lock-closed-outline" : "key-outline"} size={22} color={lunara.plum} /></View>
              <Text style={styles.modalTitle}>{passphraseMode === "setup" ? "Set up secure backup" : "Unlock your backup"}</Text>
              <Text style={styles.modalText}>{passphraseMode === "setup"
                ? "Choose and confirm a passphrase of at least 12 characters. Use it on another device to restore; if this account already has a cloud copy, the same passphrase unlocks it. It is never sent to Lunara."
                : "Enter the passphrase used when this encrypted backup was created. The cloud copy remains unreadable until it matches."}</Text>
              <TextInput
                style={styles.input}
                value={passphrase}
                onChangeText={setPassphrase}
                placeholder="Recovery passphrase"
                placeholderTextColor={lunara.muted}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                autoComplete="off"
                maxLength={256}
              />
              {passphraseMode === "setup" ? <TextInput
                style={styles.input}
                value={confirmation}
                onChangeText={setConfirmation}
                placeholder="Confirm passphrase"
                placeholderTextColor={lunara.muted}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                autoComplete="off"
                maxLength={256}
              /> : null}
              {backup.canRememberKey ? (
                <Pressable style={styles.checkRow} onPress={() => setRememberKey((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: rememberKey }}>
                  <View style={[styles.checkbox, rememberKey && styles.checkboxChecked]}>{rememberKey ? <Ionicons name="checkmark" size={13} color="white" /> : null}</View>
                  <Text style={styles.checkText}>Remember the derived key on this device</Text>
                </Pressable>
              ) : null}
              {passphraseMode === "setup" ? (
                <Pressable style={styles.checkRow} onPress={() => setConsent((value) => !value)} accessibilityRole="checkbox" accessibilityState={{ checked: consent }}>
                  <View style={[styles.checkbox, consent && styles.checkboxChecked]}>{consent ? <Ionicons name="checkmark" size={13} color="white" /> : null}</View>
                  <Text style={styles.checkText}>I understand this is opt-in, encrypted backup, and Lunara cannot recover a lost passphrase.</Text>
                </Pressable>
              ) : null}
              {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
              <Text style={styles.modalFootnote}>Encryption: AES-256-GCM with a passphrase-derived key. Keep the passphrase private and accessible to you.</Text>
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelButton} onPress={() => setPassphraseOpen(false)} disabled={backup.busy}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={[styles.primaryButton, (backup.busy || !canSubmit(passphraseMode, passphrase, confirmation, consent)) && styles.primaryDisabled]} onPress={() => void submitPassphrase()} disabled={backup.busy || !canSubmit(passphraseMode, passphrase, confirmation, consent)}>
                  <Text style={styles.primaryText}>{backup.busy ? "Working…" : passphraseMode === "setup" ? "Continue securely" : "Unlock"}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={deleteOpen} transparent animationType="fade" onRequestClose={() => setDeleteOpen(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIcon}><Ionicons name="trash-outline" size={22} color={lunara.plum} /></View>
            <Text style={styles.modalTitle}>Delete cloud copy?</Text>
            <Text style={styles.modalText}>This permanently removes the encrypted copy from the server and turns off sync. Cycle entries on this device will remain unchanged.</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setDeleteOpen(false)} disabled={backup.busy}><Text style={styles.cancelText}>Keep backup</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.deleteButton, backup.busy && styles.primaryDisabled]} onPress={() => void confirmDelete()} disabled={backup.busy}><Text style={styles.primaryText}>{backup.busy ? "Deleting…" : "Delete cloud copy"}</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

function canSubmit(mode: PassphraseMode, passphrase: string, confirmation: string, consent: boolean): boolean {
  try {
    validatePassphrase(passphrase);
    return mode === "unlock" || (consent && confirmation === passphrase);
  } catch {
    return false;
  }
}

function ActionButton({ label, icon, onPress, disabled, secondary, compact }: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
  compact?: boolean;
}) {
  return (
    <TouchableOpacity style={[styles.actionButton, compact && styles.actionButtonCompact, secondary && styles.actionButtonSecondary, disabled && styles.actionDisabled]} onPress={onPress} disabled={disabled}>
      <Ionicons name={icon} size={15} color={secondary ? lunara.plum : "white"} />
      <Text style={[styles.actionLabel, secondary && styles.actionLabelSecondary]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, marginBottom: lunara.spacing.section },
  topRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  icon: { height: 38, width: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: lunara.blush },
  topCopy: { flex: 1 },
  title: { color: lunara.ink, fontSize: 15, fontWeight: "800" },
  status: { color: lunara.plum, fontSize: 11, fontWeight: "800", marginTop: 3 },
  description: { color: lunara.ink, fontSize: 12, lineHeight: 18, marginTop: 14 },
  privacy: { color: lunara.muted, fontSize: 11, lineHeight: 16, marginTop: 7, marginBottom: 13 },
  actionButton: { minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 14, borderRadius: 14, backgroundColor: lunara.plum, marginTop: 5 },
  actionButtonCompact: { flex: 1, minHeight: 38, paddingHorizontal: 8, marginTop: 0 },
  actionButtonSecondary: { backgroundColor: lunara.blushSoft, borderWidth: 1, borderColor: lunara.predicted },
  actionDisabled: { opacity: 0.55 },
  actionLabel: { color: "white", fontSize: 12, fontWeight: "800", textAlign: "center" },
  actionLabelSecondary: { color: lunara.plum },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 5 },
  choiceGroup: { borderRadius: 15, padding: 12, backgroundColor: lunara.blushSoft, marginTop: 5 },
  choiceHeading: { color: lunara.plumDark, fontSize: 12, fontWeight: "900" },
  choiceText: { color: lunara.muted, fontSize: 11, lineHeight: 16, marginTop: 4, marginBottom: 10 },
  choiceButtons: { flexDirection: "row", gap: 8 },
  pauseRow: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 15, paddingVertical: 4 },
  switch: { width: 37, height: 22, borderRadius: 11, backgroundColor: lunara.line, justifyContent: "center", padding: 3 },
  switchOn: { backgroundColor: lunara.plum },
  switchThumb: { width: 16, height: 16, borderRadius: 8, backgroundColor: "white" },
  switchThumbOn: { alignSelf: "flex-end" },
  pauseText: { color: lunara.ink, fontSize: 12, fontWeight: "700" },
  deleteCloud: { paddingVertical: 10, alignSelf: "flex-start" },
  deleteCloudText: { color: lunara.muted, fontSize: 11, fontWeight: "700", textDecorationLine: "underline" },
  recoveryNote: { flexDirection: "row", alignItems: "flex-start", gap: 6, marginTop: 12 },
  recoveryText: { flex: 1, color: lunara.muted, fontSize: 10, lineHeight: 14 },
  errorText: { color: "#9A394A", fontSize: 11, lineHeight: 16, marginTop: 8 },
  overlay: { flex: 1, backgroundColor: "rgba(50,35,44,0.4)", padding: 20, justifyContent: "center" },
  modalScroll: { flexGrow: 1, justifyContent: "center", paddingVertical: 12 },
  modalCard: { backgroundColor: lunara.surface, borderRadius: lunara.radii.card, padding: 21, width: "100%", maxWidth: 440, alignSelf: "center" },
  modalIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: lunara.blush, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  modalTitle: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 24 },
  modalText: { color: lunara.muted, fontSize: 12, lineHeight: 18, marginTop: 7, marginBottom: 13 },
  input: { minHeight: 47, borderWidth: 1, borderColor: lunara.line, backgroundColor: "white", borderRadius: 13, paddingHorizontal: 12, color: lunara.ink, fontSize: 13, marginBottom: 9 },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 9, paddingVertical: 8 },
  checkbox: { height: 20, width: 20, borderRadius: 6, borderWidth: 1, borderColor: lunara.predicted, alignItems: "center", justifyContent: "center", backgroundColor: "white", marginTop: 1 },
  checkboxChecked: { backgroundColor: lunara.plum, borderColor: lunara.plum },
  checkText: { flex: 1, color: lunara.ink, fontSize: 11, lineHeight: 16 },
  modalFootnote: { color: lunara.muted, fontSize: 10, lineHeight: 14, marginTop: 5 },
  modalActions: { flexDirection: "row", gap: 9, marginTop: 17 },
  cancelButton: { flex: 1, height: 44, borderRadius: 14, justifyContent: "center", alignItems: "center", backgroundColor: lunara.blushSoft },
  cancelText: { color: lunara.plum, fontSize: 12, fontWeight: "800" },
  primaryButton: { flex: 1, height: 44, borderRadius: 14, justifyContent: "center", alignItems: "center", backgroundColor: lunara.plum },
  primaryDisabled: { opacity: 0.5 },
  primaryText: { color: "white", fontSize: 12, fontWeight: "800", textAlign: "center" },
  deleteButton: { flex: 1, height: 44, borderRadius: 14, justifyContent: "center", alignItems: "center", backgroundColor: "#9A394A" },
});
