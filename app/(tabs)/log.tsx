import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { Card, MiniPill, PrimaryButton, SectionHeading, Wordmark } from "@/components/lunara/primitives";
import { flowColors, lunara } from "@/constants/lunara";
import { useCycleData } from "@/lib/cycle-data";
import type { CycleData, DailyLog, FlowLevel } from "@/lib/cycle-types";
import { addDays, dateToIso, formatLongDate } from "@/lib/cycle-utils";

const FLOWS: FlowLevel[] = ["None", "Spotting", "Light", "Medium", "Heavy"];
const SYMPTOMS = ["Bloating", "Cramps", "Headache", "Tender breasts", "Fatigue", "Acne"];
const MOODS = ["Low", "Tender", "Steady", "Bright", "Great"];
const ENERGY = ["Very low", "Low", "Okay", "Good", "Full"];
const PAIN = ["None", "Mild", "Noticeable", "High", "Intense"];

const baseDraft = (date: string): DailyLog => ({ date, flow: "None", symptoms: [], mood: 3, pain: 1, energy: 3, sleep: 7, sexualActivity: false, note: "" });
const isIsoDate = (value: string | string[] | undefined): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

export default function LogScreen() {
  const { data, saveLog, ready } = useCycleData();
  const params = useLocalSearchParams<{ date?: string | string[] }>();
  const today = dateToIso(new Date());
  const selected = isIsoDate(params.date) ? params.date : today;

  if (!ready) {
    return <SafeAreaView style={styles.safe} edges={["top"]}><View style={styles.loadingState}><Wordmark /><Text style={styles.loadingText}>Loading your private check-in…</Text></View></SafeAreaView>;
  }

  return <LogForm key={selected} selected={selected} data={data} saveLog={saveLog} onSelectDate={(date) => router.setParams({ date })} />;
}

function LogForm({ selected, data, saveLog, onSelectDate }: { selected: string; data: CycleData; saveLog: (date: string, patch: Partial<DailyLog>) => void; onSelectDate: (date: string) => void }) {
  const [draft, setDraft] = useState<DailyLog>(() => data.logs[selected] ?? baseDraft(selected));
  const [saved, setSaved] = useState(false);
  const week = Array.from({ length: 7 }, (_, index) => addDays(new Date(), index - 3));

  const toggleSymptom = (symptom: string) => {
    setDraft((current) => ({ ...current, symptoms: current.symptoms.includes(symptom) ? current.symptoms.filter((item) => item !== symptom) : [...current.symptoms, symptom] }));
  };
  const save = () => { saveLog(selected, draft); setSaved(true); };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.header}><Wordmark compact /><Text style={styles.headerTitle}>Daily log</Text><View style={styles.headerSpacer} /></View>
        <Text style={styles.intro}>A quiet record, just for you.</Text>
        <View style={styles.weekStrip}>
          {week.map((date) => {
            const iso = dateToIso(date);
            const active = selected === iso;
            return <TouchableOpacity key={iso} style={[styles.dayPicker, active && styles.dayPickerActive]} onPress={() => onSelectDate(iso)}>
              <Text style={[styles.dayPickerWeek, active && styles.dayPickerWeekActive]}>{date.toLocaleDateString("en-US", { weekday: "narrow" })}</Text>
              <Text style={[styles.dayPickerNumber, active && styles.dayPickerNumberActive]}>{date.getDate()}</Text>
              {data.logs[iso] ? <View style={[styles.logDot, active && styles.logDotActive]} /> : <View style={styles.logDotSpacer} />}
            </TouchableOpacity>;
          })}
        </View>
        <Text style={styles.selectedDate}>{formatLongDate(selected)}</Text>

        <SectionHeading eyebrow="Cycle details" title="Flow" />
        <View style={styles.flowRow}>{FLOWS.map((flow) => <MiniPill key={flow} label={flow} selected={draft.flow === flow} color={flowColors[flow]} onPress={() => setDraft((current) => ({ ...current, flow }))} />)}</View>
        <SectionHeading eyebrow="Notice your body" title="Symptoms" />
        <View style={styles.chipWrap}>{SYMPTOMS.map((symptom) => <MiniPill key={symptom} label={symptom} selected={draft.symptoms.includes(symptom)} onPress={() => toggleSymptom(symptom)} />)}</View>

        <Card style={styles.ratingsCard}>
          <Rating label="Mood" icon="happy-outline" value={draft.mood} captions={MOODS} onChange={(mood) => setDraft((current) => ({ ...current, mood }))} />
          <View style={styles.ratingLine} />
          <Rating label="Energy" icon="flash-outline" value={draft.energy} captions={ENERGY} onChange={(energy) => setDraft((current) => ({ ...current, energy }))} />
          <View style={styles.ratingLine} />
          <Rating label="Pain" icon="pulse-outline" value={draft.pain} captions={PAIN} onChange={(pain) => setDraft((current) => ({ ...current, pain }))} />
        </Card>

        <SectionHeading eyebrow="A little context" title="Wellbeing" />
        <Card style={styles.wellbeingCard}>
          <View style={styles.sleepRow}><View style={styles.rowTitleWrap}><Ionicons name="moon-outline" size={18} color={lunara.plum} /><Text style={styles.rowTitle}>Sleep</Text></View><View style={styles.sleepOptions}>{[6, 7, 8, 9].map((hours) => <TouchableOpacity key={hours} onPress={() => setDraft((current) => ({ ...current, sleep: hours }))} style={[styles.sleepOption, draft.sleep === hours && styles.sleepOptionActive]}><Text style={[styles.sleepText, draft.sleep === hours && styles.sleepTextActive]}>{hours}h</Text></TouchableOpacity>)}</View></View>
          <View style={styles.ratingLine} />
          <TouchableOpacity style={styles.sexRow} onPress={() => setDraft((current) => ({ ...current, sexualActivity: !current.sexualActivity }))}><View style={styles.rowTitleWrap}><Ionicons name="heart-outline" size={18} color={lunara.plum} /><View><Text style={styles.rowTitle}>Sexual activity</Text><Text style={styles.rowSubtitle}>Private, optional, and only on this device</Text></View></View><View style={[styles.check, draft.sexualActivity && styles.checkActive]}>{draft.sexualActivity ? <Ionicons name="checkmark" size={14} color="white" /> : null}</View></TouchableOpacity>
        </Card>

        <SectionHeading eyebrow="In your own words" title="Notes" />
        <Card style={styles.noteCard}><TextInput value={draft.note} onChangeText={(note) => setDraft((current) => ({ ...current, note }))} placeholder="Anything you want to remember?" placeholderTextColor="#B4A5AC" multiline textAlignVertical="top" style={styles.notesInput} /><Text style={styles.noteHint}>Only you can see this note.</Text></Card>
        <PrimaryButton label={saved ? "Saved private check-in" : "Save private check-in"} icon={saved ? "checkmark-circle" : "lock-closed-outline"} onPress={save} />
        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Rating({ label, icon, value, captions, onChange }: { label: string; icon: keyof typeof Ionicons.glyphMap; value: number; captions: string[]; onChange: (value: number) => void }) {
  return <View style={styles.rating}><View style={styles.ratingHeader}><View style={styles.rowTitleWrap}><Ionicons name={icon} size={18} color={lunara.plum} /><Text style={styles.rowTitle}>{label}</Text></View><Text style={styles.ratingCaption}>{captions[value - 1]}</Text></View><View style={styles.scale}>{Array.from({ length: 5 }, (_, index) => index + 1).map((number) => <TouchableOpacity key={number} onPress={() => onChange(number)} style={[styles.scaleDot, number <= value && styles.scaleDotActive, number === value && styles.scaleDotCurrent]}><Text style={[styles.scaleText, number <= value && styles.scaleTextActive]}>{number}</Text></TouchableOpacity>)}</View></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: lunara.canvas }, content: { paddingHorizontal: 20, paddingTop: 13 }, header: { height: 28, flexDirection: "row", alignItems: "center" }, headerTitle: { flex: 1, textAlign: "center", color: lunara.ink, fontFamily: lunara.serif, fontSize: 20 }, headerSpacer: { width: 23 }, intro: { color: lunara.muted, marginTop: 17, fontSize: 14, marginBottom: 17 }, weekStrip: { backgroundColor: "#F5EDF0", borderRadius: 22, padding: 7, flexDirection: "row", justifyContent: "space-between" }, dayPicker: { width: 38, minHeight: 59, alignItems: "center", justifyContent: "center", borderRadius: 16 }, dayPickerActive: { backgroundColor: lunara.plum }, dayPickerWeek: { color: lunara.muted, fontSize: 10, fontWeight: "800" }, dayPickerWeekActive: { color: "#EBC8D7" }, dayPickerNumber: { color: lunara.ink, fontSize: 15, fontWeight: "800", marginTop: 1 }, dayPickerNumberActive: { color: "white" }, logDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: lunara.rose, marginTop: 3 }, logDotActive: { backgroundColor: "#FFFFFF" }, logDotSpacer: { height: 7 }, selectedDate: { color: lunara.plum, fontWeight: "800", fontSize: 12, marginTop: 13, marginBottom: 25, textAlign: "center" }, flowRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 26 }, chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 26 }, ratingsCard: { paddingVertical: 5, marginBottom: 26 }, rating: { paddingVertical: 13 }, ratingHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, rowTitleWrap: { flexDirection: "row", alignItems: "center", gap: 8 }, rowTitle: { color: lunara.ink, fontWeight: "800", fontSize: 14 }, ratingCaption: { color: lunara.plum, fontSize: 12, fontWeight: "800" }, scale: { flexDirection: "row", gap: 9, marginTop: 12 }, scaleDot: { height: 29, width: 29, borderRadius: 15, backgroundColor: "#F0E7EA", alignItems: "center", justifyContent: "center" }, scaleDotActive: { backgroundColor: "#D77B9E" }, scaleDotCurrent: { backgroundColor: lunara.plum, transform: [{ scale: 1.09 }] }, scaleText: { color: lunara.muted, fontSize: 11, fontWeight: "800" }, scaleTextActive: { color: "white" }, ratingLine: { height: StyleSheet.hairlineWidth, backgroundColor: lunara.line }, wellbeingCard: { paddingVertical: 4, marginBottom: 26 }, sleepRow: { paddingVertical: 13 }, sleepOptions: { flexDirection: "row", gap: 6, marginTop: 12 }, sleepOption: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 11, backgroundColor: "#F7EFF2" }, sleepOptionActive: { backgroundColor: lunara.plum }, sleepText: { fontSize: 12, fontWeight: "800", color: lunara.muted }, sleepTextActive: { color: "white" }, sexRow: { paddingVertical: 13, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, rowSubtitle: { color: lunara.muted, fontSize: 11, marginTop: 2 }, check: { height: 22, width: 22, borderRadius: 11, borderWidth: 1.5, borderColor: "#D9C9D0", alignItems: "center", justifyContent: "center" }, checkActive: { backgroundColor: lunara.plum, borderColor: lunara.plum }, noteCard: { padding: 15, marginBottom: 17 }, notesInput: { minHeight: 92, color: lunara.ink, fontSize: 14, lineHeight: 20, padding: 0 }, noteHint: { color: lunara.muted, fontSize: 11, marginTop: 7 }, loadingState: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }, loadingText: { color: lunara.muted, fontSize: 13 },
});
