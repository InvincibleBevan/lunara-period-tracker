import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Card, ListRow, MiniPill, SectionHeading, ToggleRow, Wordmark } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";
import { useCycleData } from "@/lib/cycle-data";

const GOALS = ["Understand my patterns", "Plan ahead", "Prepare appointments", "Try to conceive"];

export default function ProfileScreen() {
  const { data, updateProfile, clearLocalData } = useCycleData();
  const [showCycleSettings, setShowCycleSettings] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const profile = data.profile;

  const toggleGoal = (goal: string) => {
    const goals = profile.goals.includes(goal) ? profile.goals.filter((item) => item !== goal) : [...profile.goals, goal];
    updateProfile({ goals });
  };

  const toggleReminder = (key: "period" | "fertile" | "daily", value: boolean) => {
    updateProfile({ reminderPreferences: { ...profile.reminderPreferences, [key]: value } });
  };

  const exportData = async () => {
    try {
      await Share.share({ title: "Lunara private data", message: JSON.stringify(data, null, 2) });
      setNotice("Your private data export is ready to share or save.");
    } catch {
      setNotice("Your device could not open the share sheet. Your data remains private here.");
    }
  };

  const erase = async () => {
    await clearLocalData();
    setDeleteOpen(false);
    setNotice("Local data cleared. Lunara has reset to its private starter state.");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}><Wordmark compact /><Text style={styles.headerTitle}>You</Text><View style={styles.headerSpacer} /></View>
        <View style={styles.profileHero}>
          <View style={styles.profileAvatar}><Text style={styles.profileAvatarText}>{profile.discreetMode ? "•" : profile.firstName.slice(0, 1)}</Text></View>
          <View style={styles.profileCopy}><Text style={styles.profileName}>{profile.discreetMode ? "Private profile" : profile.firstName}</Text><Text style={styles.profileSub}>Your cycle, your pace.</Text></View>
        </View>

        <SectionHeading eyebrow="Your rhythm" title="Cycle preferences" action={showCycleSettings ? "Done" : "Edit"} onAction={() => setShowCycleSettings((shown) => !shown)} />
        <Card style={styles.settingsCard}>
          <ListRow icon="repeat-outline" title={`${profile.cycleLength}-day cycle`} subtitle="Used for predictions" right={<Text style={styles.editRight}>{showCycleSettings ? "" : "Typical"}</Text>} />
          {showCycleSettings ? <Stepper label="Cycle length" value={profile.cycleLength} onSubtract={() => updateProfile({ cycleLength: Math.max(21, profile.cycleLength - 1) })} onAdd={() => updateProfile({ cycleLength: Math.min(45, profile.cycleLength + 1) })} suffix="days" /> : null}
          <ListRow icon="water-outline" title={`${profile.periodDuration}-day period`} subtitle="Your average duration" last={showCycleSettings} />
          {showCycleSettings ? <Stepper label="Period duration" value={profile.periodDuration} onSubtract={() => updateProfile({ periodDuration: Math.max(2, profile.periodDuration - 1) })} onAdd={() => updateProfile({ periodDuration: Math.min(10, profile.periodDuration + 1) })} suffix="days" /> : null}
        </Card>

        <SectionHeading eyebrow="What matters to you" title="Tracking goals" />
        <View style={styles.goalWrap}>{GOALS.map((goal) => <MiniPill key={goal} label={goal} selected={profile.goals.includes(goal)} onPress={() => toggleGoal(goal)} />)}</View>

        <SectionHeading eyebrow="A little nudge" title="Reminder preferences" />
        <Card style={styles.reminderCard}>
          <ToggleRow icon="calendar-outline" title="Period forecast" subtitle="A gentle heads-up before your estimate" value={profile.reminderPreferences.period} onValueChange={(value) => toggleReminder("period", value)} />
          <ToggleRow icon="leaf-outline" title="Fertile window" subtitle="Optional cycle-window check-in" value={profile.reminderPreferences.fertile} onValueChange={(value) => toggleReminder("fertile", value)} />
          <ToggleRow icon="create-outline" title="Daily check-in" subtitle="A private moment to log how you feel" value={profile.reminderPreferences.daily} onValueChange={(value) => toggleReminder("daily", value)} last />
        </Card>
        <Text style={styles.reminderNote}>Preferences are stored privately on this device. Turn off any reminder whenever you need quiet.</Text>

        <SectionHeading eyebrow="Privacy first" title="Your data, held close" />
        <Card style={styles.privacyCard}>
          <ToggleRow icon="eye-off-outline" title="Discreet presentation" subtitle="Hide your name on the Today screen" value={profile.discreetMode} onValueChange={(discreetMode) => updateProfile({ discreetMode })} />
          <ListRow icon="download-outline" title="Export private data" subtitle="Create a portable copy of your cycle entries" onPress={exportData} />
          <ListRow icon="trash-outline" title="Delete local data" subtitle="Remove entries from this device" onPress={() => setDeleteOpen(true)} last />
        </Card>
        {notice ? <View style={styles.notice}><Ionicons name="shield-checkmark-outline" size={16} color={lunara.plum} /><Text style={styles.noticeText}>{notice}</Text></View> : null}
        <View style={styles.footer}><View style={styles.footerMark}><Ionicons name="lock-closed" size={14} color={lunara.plum} /></View><Text style={styles.footerText}>Lunara is designed for private reflection, not diagnosis.</Text></View>
        <View style={{ height: 30 }} />
      </ScrollView>

      <Modal visible={deleteOpen} transparent animationType="fade" onRequestClose={() => setDeleteOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIcon}><Ionicons name="trash-outline" size={22} color={lunara.plum} /></View>
            <Text style={styles.modalTitle}>Delete local data?</Text>
            <Text style={styles.modalText}>This removes your logged cycles and notes from this device. This action cannot be undone.</Text>
            <View style={styles.modalActions}><TouchableOpacity style={styles.cancelButton} onPress={() => setDeleteOpen(false)}><Text style={styles.cancelText}>Keep data</Text></TouchableOpacity><TouchableOpacity style={styles.deleteButton} onPress={erase}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity></View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Stepper({ label, value, suffix, onSubtract, onAdd }: { label: string; value: number; suffix: string; onSubtract: () => void; onAdd: () => void }) {
  return <View style={styles.stepper}><Text style={styles.stepperLabel}>{label}</Text><View style={styles.stepperControls}><TouchableOpacity style={styles.stepperButton} onPress={onSubtract}><Ionicons name="remove" size={16} color={lunara.plum} /></TouchableOpacity><Text style={styles.stepperValue}>{value} {suffix}</Text><TouchableOpacity style={styles.stepperButton} onPress={onAdd}><Ionicons name="add" size={16} color={lunara.plum} /></TouchableOpacity></View></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: lunara.canvas },
  content: { paddingHorizontal: 20, paddingTop: 13 },
  header: { height: 28, flexDirection: "row", alignItems: "center" },
  headerTitle: { flex: 1, textAlign: "center", color: lunara.ink, fontFamily: lunara.serif, fontSize: 20 },
  headerSpacer: { width: 23 },
  profileHero: { flexDirection: "row", alignItems: "center", marginTop: 24, marginBottom: 28, gap: 13 },
  profileAvatar: { height: 58, width: 58, borderRadius: 29, backgroundColor: "#EFD8E3", borderWidth: 1, borderColor: "#E1BFCF", alignItems: "center", justifyContent: "center" },
  profileAvatarText: { color: lunara.plum, fontFamily: lunara.serif, fontSize: 27, fontWeight: "700" },
  profileCopy: { flex: 1 },
  profileName: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 24 },
  profileSub: { color: lunara.muted, marginTop: 3, fontSize: 13 },
  settingsCard: { paddingVertical: 3, marginBottom: 26 },
  editRight: { color: lunara.plum, fontSize: 11, fontWeight: "800" },
  stepper: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12, padding: 11, borderRadius: 14, backgroundColor: lunara.blushSoft },
  stepperLabel: { color: lunara.muted, fontSize: 12, fontWeight: "700" },
  stepperControls: { flexDirection: "row", alignItems: "center", gap: 9 },
  stepperButton: { height: 28, width: 28, borderRadius: 14, backgroundColor: "white", alignItems: "center", justifyContent: "center" },
  stepperValue: { color: lunara.plumDark, fontSize: 12, fontWeight: "800", minWidth: 49, textAlign: "center" },
  goalWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 26 },
  reminderCard: { paddingVertical: 3 },
  reminderNote: { color: lunara.muted, fontSize: 11, lineHeight: 16, marginTop: 9, marginBottom: 26, paddingHorizontal: 2 },
  privacyCard: { paddingVertical: 3 },
  notice: { flexDirection: "row", alignItems: "flex-start", gap: 7, backgroundColor: lunara.blushSoft, borderRadius: 14, padding: 12, marginTop: 13 },
  noticeText: { flex: 1, color: lunara.plumDark, fontSize: 12, lineHeight: 17 },
  footer: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 18, paddingHorizontal: 4 },
  footerMark: { height: 27, width: 27, borderRadius: 14, backgroundColor: lunara.blush, alignItems: "center", justifyContent: "center" },
  footerText: { flex: 1, color: lunara.muted, fontSize: 11, lineHeight: 16 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(50, 35, 44, 0.36)", padding: 25, justifyContent: "center" },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 28, padding: 22 },
  modalIcon: { height: 44, width: 44, borderRadius: 22, backgroundColor: lunara.blush, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  modalTitle: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 24 },
  modalText: { color: lunara.muted, fontSize: 13, lineHeight: 19, marginTop: 8 },
  modalActions: { flexDirection: "row", gap: 9, marginTop: 22 },
  cancelButton: { flex: 1, height: 45, borderRadius: 16, justifyContent: "center", alignItems: "center", backgroundColor: lunara.blushSoft },
  cancelText: { color: lunara.plum, fontWeight: "800", fontSize: 13 },
  deleteButton: { flex: 1, height: 45, borderRadius: 16, justifyContent: "center", alignItems: "center", backgroundColor: lunara.plum },
  deleteText: { color: "white", fontWeight: "800", fontSize: 13 },
});
