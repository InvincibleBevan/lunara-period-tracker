import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { Card, PrimaryButton, Wordmark } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";
import { useCycleData } from "@/lib/cycle-data";

const GOALS = ["Understand my patterns", "Plan ahead", "Prepare appointments", "Try to conceive"];

export default function OnboardingScreen() {
  const { data, updateProfile } = useCycleData();
  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState(data.profile.firstName);
  const [cycleLength, setCycleLength] = useState(data.profile.cycleLength);
  const [periodDuration, setPeriodDuration] = useState(data.profile.periodDuration);
  const [goals, setGoals] = useState(data.profile.goals);
  const [periodReminder, setPeriodReminder] = useState(data.profile.reminderPreferences.period);
  const [dailyReminder, setDailyReminder] = useState(data.profile.reminderPreferences.daily);

  const next = () => {
    if (step < 2) return setStep((current) => current + 1);
    updateProfile({
      firstName: firstName.trim() || "You",
      cycleLength,
      periodDuration,
      goals,
      reminderPreferences: { ...data.profile.reminderPreferences, period: periodReminder, daily: dailyReminder },
      onboarded: true,
    });
    router.back();
  };

  const toggleGoal = (goal: string) => setGoals((current) => current.includes(goal) ? current.filter((item) => item !== goal) : [...current, goal]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.top}><Wordmark /><TouchableOpacity onPress={() => router.back()} style={styles.close}><Ionicons name="close" size={19} color={lunara.plum} /></TouchableOpacity></View>
        <View style={styles.progress}>{[0, 1, 2].map((index) => <View key={index} style={[styles.progressLine, index <= step && styles.progressLineActive]} />)}</View>
        <Text style={styles.stepLabel}>SETUP {step + 1} OF 3</Text>

        {step === 0 ? <View>
          <Text style={styles.title}>Let’s make this feel like yours.</Text>
          <Text style={styles.subtitle}>Your details stay on this device and help make estimates feel more personal.</Text>
          <Card style={styles.formCard}>
            <Text style={styles.fieldLabel}>WHAT SHOULD WE CALL YOU?</Text>
            <TextInput value={firstName} onChangeText={setFirstName} placeholder="Your first name" placeholderTextColor="#AA9BA2" style={styles.nameInput} autoCapitalize="words" />
            <View style={styles.formLine} />
            <Stepper label="Typical cycle" value={cycleLength} min={21} max={45} onChange={setCycleLength} />
            <View style={styles.formLine} />
            <Stepper label="Typical period" value={periodDuration} min={2} max={10} onChange={setPeriodDuration} />
          </Card>
          <View style={styles.privateNote}><Ionicons name="lock-closed-outline" size={15} color={lunara.plum} /><Text style={styles.privateText}>No account needed. Your entries are private by default.</Text></View>
        </View> : null}

        {step === 1 ? <View>
          <Text style={styles.title}>What would you like to understand?</Text>
          <Text style={styles.subtitle}>Choose any goals that feel helpful. You can change these later.</Text>
          <View style={styles.goalStack}>{GOALS.map((goal) => {
            const selected = goals.includes(goal);
            return <TouchableOpacity key={goal} style={[styles.goalCard, selected && styles.goalCardSelected]} onPress={() => toggleGoal(goal)}>
              <View style={[styles.goalCheck, selected && styles.goalCheckSelected]}>{selected ? <Ionicons name="checkmark" size={14} color="white" /> : null}</View>
              <Text style={[styles.goalText, selected && styles.goalTextSelected]}>{goal}</Text>
            </TouchableOpacity>;
          })}</View>
          <Card style={styles.tipCard}><Ionicons name="sparkles-outline" size={20} color="#9A6925" /><Text style={styles.tipText}>The more small details you choose to record, the more useful your trends become.</Text></Card>
        </View> : null}

        {step === 2 ? <View>
          <Text style={styles.title}>A little nudge, on your terms.</Text>
          <Text style={styles.subtitle}>Set soft reminders for the moments that matter. You can pause them any time.</Text>
          <Card style={styles.reminderCard}>
            <ReminderChoice icon="calendar-outline" title="Period forecast" text="A heads-up before your expected start" value={periodReminder} onPress={() => setPeriodReminder((current) => !current)} />
            <View style={styles.formLine} />
            <ReminderChoice icon="create-outline" title="Daily check-in" text="A private moment to log how you feel" value={dailyReminder} onPress={() => setDailyReminder((current) => !current)} />
          </Card>
          <View style={styles.previewCard}><Text style={styles.previewEyebrow}>YOUR LUNARA, AT A GLANCE</Text><View style={styles.previewRow}><View style={styles.previewMoon}><View style={styles.previewCut} /></View><View><Text style={styles.previewTitle}>Calm, clear, private.</Text><Text style={styles.previewText}>Your rhythm is ready when you are.</Text></View></View></View>
        </View> : null}

        <View style={styles.actions}>{step > 0 ? <TouchableOpacity onPress={() => setStep((current) => current - 1)} style={styles.backButton}><Text style={styles.backText}>Back</Text></TouchableOpacity> : <View style={styles.backPlaceholder} />}<View style={styles.nextWrap}><PrimaryButton label={step === 2 ? "Enter Lunara" : "Continue"} icon={step === 2 ? "arrow-forward" : "arrow-forward"} onPress={next} /></View></View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <View style={styles.stepperRow}><View><Text style={styles.stepperLabel}>{label}</Text><Text style={styles.stepperHelp}>{label === "Typical cycle" ? "Start to start" : "Days of bleeding"}</Text></View><View style={styles.stepperControl}><TouchableOpacity style={styles.stepperButton} onPress={() => onChange(Math.max(min, value - 1))}><Ionicons name="remove" size={17} color={lunara.plum} /></TouchableOpacity><Text style={styles.stepperValue}>{value}<Text style={styles.stepperDays}> days</Text></Text><TouchableOpacity style={styles.stepperButton} onPress={() => onChange(Math.min(max, value + 1))}><Ionicons name="add" size={17} color={lunara.plum} /></TouchableOpacity></View></View>;
}

function ReminderChoice({ icon, title, text, value, onPress }: { icon: keyof typeof Ionicons.glyphMap; title: string; text: string; value: boolean; onPress: () => void }) {
  return <TouchableOpacity onPress={onPress} style={styles.reminderChoice}><View style={styles.reminderIcon}><Ionicons name={icon} size={20} color={lunara.plum} /></View><View style={styles.reminderCopy}><Text style={styles.reminderTitle}>{title}</Text><Text style={styles.reminderText}>{text}</Text></View><View style={[styles.reminderToggle, value && styles.reminderToggleActive]}><View style={[styles.reminderKnob, value && styles.reminderKnobActive]} /></View></TouchableOpacity>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: lunara.canvas },
  content: { flexGrow: 1, padding: 20 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  close: { height: 35, width: 35, borderRadius: 18, backgroundColor: lunara.blushSoft, alignItems: "center", justifyContent: "center" },
  progress: { flexDirection: "row", gap: 5, marginTop: 29 },
  progressLine: { flex: 1, height: 4, borderRadius: 2, backgroundColor: "#E8DCE1" },
  progressLineActive: { backgroundColor: lunara.plum },
  stepLabel: { color: lunara.rose, letterSpacing: 1.2, fontSize: 10, fontWeight: "800", marginTop: 15 },
  title: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 30, lineHeight: 36, marginTop: 10, maxWidth: 345 },
  subtitle: { color: lunara.muted, fontSize: 14, lineHeight: 20, marginTop: 9, maxWidth: 345 },
  formCard: { marginTop: 25, padding: 17 },
  fieldLabel: { color: lunara.muted, fontSize: 10, letterSpacing: 1, fontWeight: "800" },
  nameInput: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 22, paddingVertical: 9, paddingHorizontal: 0 },
  formLine: { height: StyleSheet.hairlineWidth, backgroundColor: lunara.line, marginVertical: 13 },
  stepperRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepperLabel: { color: lunara.ink, fontSize: 15, fontWeight: "800" },
  stepperHelp: { color: lunara.muted, fontSize: 11, marginTop: 2 },
  stepperControl: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepperButton: { height: 31, width: 31, borderRadius: 16, backgroundColor: lunara.blushSoft, alignItems: "center", justifyContent: "center" },
  stepperValue: { color: lunara.plumDark, fontFamily: lunara.serif, fontSize: 19, minWidth: 64, textAlign: "center" },
  stepperDays: { color: lunara.muted, fontFamily: "System", fontSize: 11, fontWeight: "700" },
  privateNote: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 15, paddingHorizontal: 4 },
  privateText: { color: lunara.muted, flex: 1, fontSize: 11, lineHeight: 16 },
  goalStack: { gap: 10, marginTop: 25 },
  goalCard: { minHeight: 57, borderRadius: 18, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#F0E5E9" },
  goalCardSelected: { backgroundColor: "#FCF0F5", borderColor: "#E9C4D5" },
  goalCheck: { height: 22, width: 22, borderRadius: 11, borderWidth: 1.5, borderColor: "#D6C6CD", alignItems: "center", justifyContent: "center" },
  goalCheckSelected: { backgroundColor: lunara.plum, borderColor: lunara.plum },
  goalText: { color: lunara.ink, fontSize: 14, fontWeight: "700" },
  goalTextSelected: { color: lunara.plum },
  tipCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: lunara.goldSoft, marginTop: 17 },
  tipText: { color: "#775721", flex: 1, fontSize: 12, lineHeight: 17 },
  reminderCard: { marginTop: 25, paddingVertical: 4 },
  reminderChoice: { minHeight: 69, flexDirection: "row", alignItems: "center", gap: 11 },
  reminderIcon: { height: 38, width: 38, borderRadius: 19, backgroundColor: lunara.blush, alignItems: "center", justifyContent: "center" },
  reminderCopy: { flex: 1 },
  reminderTitle: { color: lunara.ink, fontSize: 14, fontWeight: "800" },
  reminderText: { color: lunara.muted, fontSize: 11, marginTop: 3 },
  reminderToggle: { height: 25, width: 43, borderRadius: 14, backgroundColor: "#DFD3D8", padding: 3 },
  reminderToggleActive: { backgroundColor: "#B95E86" },
  reminderKnob: { height: 19, width: 19, borderRadius: 10, backgroundColor: "white" },
  reminderKnobActive: { alignSelf: "flex-end" },
  previewCard: { backgroundColor: lunara.plum, borderRadius: 25, padding: 19, marginTop: 21 },
  previewEyebrow: { color: "#E9C8D6", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 13, marginTop: 15 },
  previewMoon: { height: 52, width: 52, borderRadius: 26, backgroundColor: "#F2D5E1", overflow: "hidden" },
  previewCut: { height: 47, width: 47, borderRadius: 24, backgroundColor: lunara.plum, position: "absolute", top: -9, right: -10 },
  previewTitle: { color: "white", fontFamily: lunara.serif, fontSize: 20 },
  previewText: { color: "#E7C3D2", fontSize: 12, marginTop: 3 },
  actions: { marginTop: "auto", paddingTop: 27, flexDirection: "row", alignItems: "center", gap: 12 },
  backButton: { width: 66, height: 47, justifyContent: "center", alignItems: "center" },
  backPlaceholder: { width: 66 },
  backText: { color: lunara.plum, fontWeight: "800", fontSize: 14 },
  nextWrap: { flex: 1 },
});
