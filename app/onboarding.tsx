import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import { Card, pageStyles, PrimaryButton, Wordmark } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";
import { useCycleData } from "@/lib/cycle-data";
import { dateToIso, formatLongDate, formatMonth } from "@/lib/cycle-utils";

export default function OnboardingScreen() {
  const { data, updateProfile, addPeriod, ready } = useCycleData();
  const [firstName, setFirstName] = useState(data.profile.firstName);
  const [cycleLength, setCycleLength] = useState(data.profile.cycleLength);
  const [periodDuration, setPeriodDuration] = useState(data.profile.periodDuration);
  const [shownMonth, setShownMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [lastPeriodStart, setLastPeriodStart] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const today = dateToIso(new Date());

  const dates = useMemo(() => {
    const offset = shownMonth.getDay();
    const count = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + 1, 0).getDate();
    const cells: (Date | null)[] = Array.from({ length: offset }, () => null);
    for (let day = 1; day <= count; day += 1) cells.push(new Date(shownMonth.getFullYear(), shownMonth.getMonth(), day));
    while (cells.length % 7) cells.push(null);
    return cells;
  }, [shownMonth]);
  const isCurrentMonth = shownMonth.getFullYear() === new Date().getFullYear() && shownMonth.getMonth() === new Date().getMonth();

  const finish = () => {
    if (!ready || !lastPeriodStart || saving) return;
    setSaving(true);
    updateProfile({
      firstName: firstName.trim() || "You",
      cycleLength,
      periodDuration,
      onboarded: true,
    });
    if (!data.cycles.some((cycle) => cycle.startDate === lastPeriodStart)) {
      addPeriod(lastPeriodStart, periodDuration);
    }
    router.replace("/(tabs)");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.top}><Wordmark /><Text style={styles.stepLabel}>QUICK SETUP</Text></View>
        <Text style={styles.title}>Your cycle, made clearer.</Text>
        <Text style={styles.subtitle}>A few details help Lunara color your calendar and estimate what’s next. You can change them any time.</Text>

        <Card style={styles.formCard}>
          <Text style={styles.fieldLabel}>YOUR NAME</Text>
          <TextInput accessibilityLabel="Your name" value={firstName} onChangeText={setFirstName} placeholder="Enter your name" placeholderTextColor={lunara.mutedLight} style={styles.nameInput} autoCapitalize="words" maxLength={80} returnKeyType="done" />
          <Text style={styles.nameHint}>Used in your Today greeting; optional.</Text>
          <View style={styles.divider} />
          <Stepper label="Cycle length" hint="From one period start to the next" value={cycleLength} min={21} max={45} onChange={setCycleLength} />
          <View style={styles.divider} />
          <Stepper label="Period length" hint="Days your period usually lasts" value={periodDuration} min={2} max={10} onChange={setPeriodDuration} />
        </Card>

        <View style={styles.dateHeading}>
          <View style={styles.dateHeadingIcon}><Ionicons name="calendar-outline" size={17} color={lunara.plum} /></View>
          <View style={styles.dateHeadingCopy}><Text style={styles.dateTitle}>When did your last period start?</Text><Text style={styles.dateHint}>Choose its first day. This colors your cycle calendar.</Text></View>
        </View>

        <Card style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <TouchableOpacity accessibilityLabel="Previous month" style={styles.monthArrow} onPress={() => setShownMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Ionicons name="chevron-back" size={18} color={lunara.plum} /></TouchableOpacity>
            <Text style={styles.monthTitle}>{formatMonth(shownMonth)}</Text>
            <TouchableOpacity accessibilityLabel="Next month" disabled={isCurrentMonth} style={[styles.monthArrow, isCurrentMonth && styles.disabledArrow]} onPress={() => setShownMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Ionicons name="chevron-forward" size={18} color={isCurrentMonth ? lunara.mutedLight : lunara.plum} /></TouchableOpacity>
          </View>
          <View style={styles.weekRow}>{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <Text key={`${day}-${index}`} style={styles.weekday}>{day}</Text>)}</View>
          <View style={styles.grid}>{dates.map((date, index) => {
            if (!date) return <View key={`empty-${index}`} style={styles.dayCell} />;
            const iso = dateToIso(date);
            const future = iso > today;
            const selected = iso === lastPeriodStart;
            const isToday = iso === today;
            return <TouchableOpacity key={iso} disabled={future} accessibilityLabel={`${formatLongDate(iso)}${selected ? ", selected as last period start" : ""}`} accessibilityRole="button" onPress={() => setLastPeriodStart(iso)} style={styles.dayCell}>
              <View style={[styles.dayMark, isToday && styles.todayOutline, selected && styles.selectedDay]}><Text style={[styles.dayNumber, selected && styles.selectedDayNumber, future && styles.futureDay]}>{date.getDate()}</Text></View>
            </TouchableOpacity>;
          })}</View>
          <View style={styles.colorHint}><View style={styles.colorDot} /><Text style={styles.colorHintText}>Your period days will appear in plum; upcoming estimates in pink.</Text></View>
        </Card>

        <View style={styles.privacyNote}><Ionicons name="lock-closed-outline" size={14} color={lunara.plum} /><Text style={styles.privacyText}>Your cycle details stay on this device.</Text></View>
        <View style={styles.actions}><PrimaryButton label={saving ? "Opening your calendar…" : "Save and view my calendar"} icon="arrow-forward" disabled={!ready || !lastPeriodStart || saving} onPress={finish} /></View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stepper({ label, hint, value, min, max, onChange }: { label: string; hint: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <View style={styles.stepperRow}><View style={styles.stepperCopy}><Text style={styles.stepperLabel}>{label}</Text><Text style={styles.stepperHint}>{hint}</Text></View><View style={styles.stepperControl}><TouchableOpacity accessibilityLabel={`Decrease ${label}`} style={styles.stepperButton} disabled={value <= min} onPress={() => onChange(Math.max(min, value - 1))}><Ionicons name="remove" size={16} color={value <= min ? lunara.mutedLight : lunara.plum} /></TouchableOpacity><Text style={styles.stepperValue}>{value}<Text style={styles.stepperDays}> days</Text></Text><TouchableOpacity accessibilityLabel={`Increase ${label}`} style={styles.stepperButton} disabled={value >= max} onPress={() => onChange(Math.min(max, value + 1))}><Ionicons name="add" size={16} color={value >= max ? lunara.mutedLight : lunara.plum} /></TouchableOpacity></View></View>;
}

const styles = StyleSheet.create({
  safe: pageStyles.safe,
  content: { ...pageStyles.content, flexGrow: 1, paddingBottom: lunara.spacing.lg },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  stepLabel: { color: lunara.plum, letterSpacing: 1.15, fontSize: lunara.type.label, fontWeight: "800" },
  title: { color: lunara.ink, fontFamily: lunara.serif, fontSize: lunara.type.display, lineHeight: lunara.type.displayLine, marginTop: lunara.spacing.lg },
  subtitle: { color: lunara.muted, fontSize: lunara.type.body, lineHeight: 20, marginTop: 6 },
  formCard: { marginTop: 17, padding: 18 },
  fieldLabel: { color: lunara.muted, fontSize: 9, letterSpacing: 1, fontWeight: "800" },
  nameInput: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 18, paddingVertical: 7, paddingHorizontal: 0 },
  nameHint: { color: lunara.muted, fontSize: 10, marginTop: -2, marginBottom: 3 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: lunara.line, marginVertical: lunara.spacing.xs },
  stepperRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  stepperCopy: { flex: 1 },
  stepperLabel: { color: lunara.ink, fontSize: 14, fontWeight: "800" },
  stepperHint: { color: lunara.muted, fontSize: 10, marginTop: 2 },
  stepperControl: { flexDirection: "row", alignItems: "center", gap: 5 },
  stepperButton: { height: 29, width: 29, borderRadius: 15, backgroundColor: lunara.blushSoft, alignItems: "center", justifyContent: "center" },
  stepperValue: { color: lunara.plumDark, fontFamily: lunara.serif, fontSize: 17, minWidth: 58, textAlign: "center" },
  stepperDays: { color: lunara.muted, fontFamily: "System", fontSize: 10, fontWeight: "700" },
  dateHeading: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 18, marginBottom: 9 },
  dateHeadingIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: lunara.blush, alignItems: "center", justifyContent: "center" },
  dateHeadingCopy: { flex: 1 },
  dateTitle: { color: lunara.ink, fontSize: 14, fontWeight: "800" },
  dateHint: { color: lunara.muted, fontSize: 10, lineHeight: 14, marginTop: 2 },
  calendarCard: { padding: 12 },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  monthArrow: { height: 29, width: 29, borderRadius: 15, backgroundColor: lunara.blushSoft, alignItems: "center", justifyContent: "center" },
  disabledArrow: { backgroundColor: lunara.controlSurface },
  monthTitle: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 17 },
  weekRow: { flexDirection: "row", marginBottom: 3 },
  weekday: { flex: 1, color: lunara.muted, textAlign: "center", fontSize: 9, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: { width: "14.285%", aspectRatio: 1.08, alignItems: "center", justifyContent: "center" },
  dayMark: { height: 32, width: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  dayNumber: { color: lunara.ink, fontSize: 11, fontWeight: "700" },
  selectedDay: { backgroundColor: lunara.plum },
  selectedDayNumber: { color: "white", fontWeight: "900" },
  todayOutline: { borderColor: lunara.rose, borderWidth: 1.5 },
  futureDay: { color: lunara.mutedLight },
  colorHint: { flexDirection: "row", alignItems: "center", gap: 6, borderTopColor: lunara.line, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, marginTop: 4 },
  colorDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: lunara.plum },
  colorHintText: { color: lunara.muted, fontSize: 9, flex: 1 },
  privacyNote: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 11, paddingHorizontal: 3 },
  privacyText: { color: lunara.muted, fontSize: 10 },
  actions: { marginTop: 12 },
});
