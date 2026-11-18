import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Card, IconBubble, MiniPill, pageStyles, SectionHeading, Wordmark } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";
import { useCycleData } from "@/lib/cycle-data";
import { addDays, dateToIso, formatLongDate, formatMonth, formatShortDate, getDayStatus } from "@/lib/cycle-utils";
import type { DayStatus } from "@/lib/cycle-types";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

const statusStyle = (status: DayStatus) => {
  if (status === "recorded") return { backgroundColor: lunara.plum, color: lunara.surface };
  if (status === "predicted") return { backgroundColor: lunara.predicted, color: lunara.plumDark };
  if (status === "fertile") return { backgroundColor: lunara.fertile, color: lunara.sageDark };
  if (status === "ovulation") return { backgroundColor: lunara.ovulation, color: lunara.goldDark };
  if (status === "lowerChance") return { backgroundColor: lunara.lowerChance, color: lunara.sageDark };
  return { backgroundColor: "transparent", color: lunara.ink };
};

export default function CalendarScreen() {
  const { data, updateCycle, addPeriod } = useCycleData();
  const [shownMonth, setShownMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(dateToIso(new Date()));
  const [editingId, setEditingId] = useState<string | null>(null);

  const calendarDays = useMemo(() => {
    const firstWeekday = shownMonth.getDay();
    const daysInMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + 1, 0).getDate();
    const cells: (Date | null)[] = Array.from({ length: firstWeekday }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) cells.push(new Date(shownMonth.getFullYear(), shownMonth.getMonth(), day));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [shownMonth]);

  const selectedDate = new Date(`${selected}T12:00:00`);
  const selectedStatus = getDayStatus(data, selectedDate);
  const today = dateToIso(new Date());
  const futureSelected = selected > today;
  const latestCycles = [...data.cycles].sort((a, b) => b.startDate.localeCompare(a.startDate));

  const shiftCycle = (id: string, days: number) => {
    const cycle = data.cycles.find((item) => item.id === id);
    if (!cycle) return;
    updateCycle(id, { startDate: dateToIso(addDays(cycle.startDate, days)), endDate: dateToIso(addDays(cycle.endDate, days)) });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={pageStyles.header}><Wordmark compact /><Text style={pageStyles.headerTitle}>Cycle calendar</Text><View style={pageStyles.headerSpacer} /></View>
        <Text style={pageStyles.intro}>Tap a day to see what it means.</Text>

        <Card style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <TouchableOpacity style={styles.monthArrow} onPress={() => setShownMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}><Ionicons name="chevron-back" size={19} color={lunara.plum} /></TouchableOpacity>
            <Text style={styles.monthTitle}>{formatMonth(shownMonth)}</Text>
            <TouchableOpacity style={styles.monthArrow} onPress={() => setShownMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}><Ionicons name="chevron-forward" size={19} color={lunara.plum} /></TouchableOpacity>
          </View>
          <View style={styles.weekRow}>{WEEKDAYS.map((day, index) => <Text style={styles.weekday} key={`${day}-${index}`}>{day}</Text>)}</View>
          <View style={styles.grid}>
            {calendarDays.map((date, index) => {
              if (!date) return <View style={styles.dayCell} key={`blank-${index}`} />;
              const iso = dateToIso(date);
              const status = getDayStatus(data, date);
              const visual = statusStyle(status);
              const chosen = selected === iso;
              const isToday = iso === dateToIso(new Date());
              return (
                <TouchableOpacity key={iso} onPress={() => setSelected(iso)} style={[styles.dayCell, chosen && styles.chosenCell]}>
                  <View style={[styles.dayMark, { backgroundColor: visual.backgroundColor }, isToday && styles.todayOutline]}>
                    <Text style={[styles.dayText, { color: visual.color }]}>{date.getDate()}</Text>
                  </View>
                  {status === "ovulation" ? <View style={styles.ovulationDot} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.legend}>
            <Legend color={lunara.plum} label="Logged" />
            <Legend color={lunara.predicted} label="Predicted period" />
            <Legend color={lunara.fertile} label="Fertile" />
            <Legend color={lunara.ovulation} label="Ovulation" />
            <Legend color={lunara.lowerChance} label="Lower chance*" />
          </View>
        </Card>

        <Card style={styles.selectedCard}>
          <IconBubble name={selectedStatus === "recorded" ? "water" : selectedStatus === "fertile" ? "leaf" : "calendar-outline"} tone={selectedStatus === "fertile" ? "sage" : "blush"} />
          <View style={styles.selectedCopy}>
            <Text style={styles.selectedDate}>{formatLongDate(selectedDate)}</Text>
            <Text style={styles.selectedText}>{selectedStatus === "recorded" ? (selected > today ? "Future date saved; not used in today’s estimate" : "Period recorded") : selectedStatus === "predicted" ? "Predicted period day" : selectedStatus === "fertile" ? "Estimated fertile window" : selectedStatus === "ovulation" ? "Estimated ovulation" : selectedStatus === "lowerChance" ? "Outside estimated fertile window—not a safe-day guarantee" : "Open for a private check-in"}</Text>
          </View>
          <TouchableOpacity onPress={() => router.push({ pathname: "/(tabs)/log", params: { date: selected } })}><Text style={styles.logLink}>Log</Text></TouchableOpacity>
        </Card>

        <SectionHeading eyebrow="Your record" title="Period history" action={futureSelected ? undefined : "Add"} onAction={() => { if (!futureSelected) addPeriod(selected); }} />
        {futureSelected ? <Text style={styles.historyHint}>You can record a period only for today or an earlier date.</Text> : null}
        <Card style={styles.historyCard}>
          {latestCycles.length === 0 ? <View style={styles.emptyHistory}><Text style={styles.emptyHistoryTitle}>No periods recorded yet</Text><Text style={styles.emptyHistoryText}>Choose a date above, then tap Add to start a private timeline.</Text></View> : latestCycles.map((cycle, index) => {
            const isEditing = editingId === cycle.id;
            return (
              <View key={cycle.id} style={[styles.historyItem, index < latestCycles.length - 1 && styles.historyBorder]}>
                <TouchableOpacity style={styles.historyMain} onPress={() => setEditingId(isEditing ? null : cycle.id)}>
                  <View style={styles.historyDot} />
                  <View style={styles.historyCopy}>
                    <Text style={styles.historyTitle}>{formatShortDate(cycle.startDate)} — {formatShortDate(cycle.endDate)}</Text>
                    <Text style={styles.historyMeta}>{cycle.startDate > today ? "Future date saved · not used in today’s estimate" : `Recorded period · ${Math.round((new Date(`${cycle.endDate}T12:00:00`).getTime() - new Date(`${cycle.startDate}T12:00:00`).getTime()) / 86400000) + 1} days`}</Text>
                  </View>
                  <Ionicons name={isEditing ? "chevron-up" : "chevron-down"} size={17} color={lunara.mutedLight} />
                </TouchableOpacity>
                {isEditing ? <View style={styles.editTray}>
                  <Text style={styles.editHint}>Fine-tune the recorded start date</Text>
                  <View style={styles.editControls}>
                    <TouchableOpacity style={styles.editButton} onPress={() => shiftCycle(cycle.id, -1)}><Ionicons name="remove" size={16} color={lunara.plum} /></TouchableOpacity>
                    <Text style={styles.editDate}>{formatShortDate(cycle.startDate)}</Text>
                    <TouchableOpacity disabled={cycle.startDate >= today} style={[styles.editButton, cycle.startDate >= today && styles.disabledEditButton]} onPress={() => shiftCycle(cycle.id, 1)}><Ionicons name="add" size={16} color={cycle.startDate >= today ? lunara.mutedLight : lunara.plum} /></TouchableOpacity>
                  </View>
                </View> : null}
              </View>
            );
          })}
        </Card>
        <View style={styles.footerNote}><MiniPill label="Local-only timeline" /><Text style={styles.footerText}>*Cycle estimates aren’t contraception.</Text></View>
        <View style={{ height: 28 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <View style={styles.legendItem}><View style={[styles.legendMark, { backgroundColor: color }]} /><Text style={styles.legendText}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  safe: pageStyles.safe,
  content: pageStyles.content,
  calendarCard: { padding: 18, borderWidth: 1, borderColor: lunara.borderSoft },
  monthHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 17 },
  monthArrow: { height: 34, width: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: lunara.blushSoft },
  monthTitle: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 19 },
  weekRow: { flexDirection: "row", marginBottom: 6 },
  weekday: { flex: 1, color: lunara.muted, textAlign: "center", fontSize: 11, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: { width: "14.285%", aspectRatio: 0.86, alignItems: "center", justifyContent: "center", position: "relative", borderRadius: 15 },
  chosenCell: { backgroundColor: lunara.selectionSurface },
  dayMark: { height: 35, width: 35, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  todayOutline: { borderColor: lunara.goldDark, borderWidth: 2 },
  dayText: { fontSize: 12, fontWeight: "800" },
  ovulationDot: { height: 4, width: 4, borderRadius: 2, backgroundColor: lunara.goldDark, position: "absolute", bottom: 4 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 13, borderTopColor: lunara.line, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 13, marginTop: 9 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendMark: { width: 9, height: 9, borderRadius: 5 },
  legendText: { color: lunara.muted, fontSize: 10, fontWeight: "700" },
  selectedCard: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 14, marginTop: 16, marginBottom: lunara.spacing.section },
  selectedCopy: { flex: 1 },
  selectedDate: { color: lunara.ink, fontSize: 13, fontWeight: "800" },
  selectedText: { color: lunara.muted, fontSize: 12, marginTop: 3 },
  logLink: { color: lunara.plum, fontSize: 13, fontWeight: "800" },
  historyCard: { paddingVertical: 3, paddingHorizontal: 17 },
  historyHint: { color: lunara.muted, fontSize: 11, marginTop: -12, marginBottom: 10 },
  emptyHistory: { paddingVertical: 17 },
  emptyHistoryTitle: { color: lunara.ink, fontSize: 14, fontWeight: "800" },
  emptyHistoryText: { color: lunara.muted, fontSize: 12, lineHeight: 17, marginTop: 4 },
  historyItem: { paddingVertical: 13 },
  historyBorder: { borderBottomColor: lunara.line, borderBottomWidth: StyleSheet.hairlineWidth },
  historyMain: { flexDirection: "row", alignItems: "center", gap: 10 },
  historyDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: lunara.plum },
  historyCopy: { flex: 1 },
  historyTitle: { color: lunara.ink, fontSize: 14, fontWeight: "800" },
  historyMeta: { color: lunara.muted, fontSize: 11, marginTop: 3 },
  editTray: { marginTop: 12, marginLeft: 21, backgroundColor: lunara.blushSoft, borderRadius: 14, padding: 11 },
  editHint: { color: lunara.muted, fontSize: 11, marginBottom: 9 },
  editControls: { flexDirection: "row", alignItems: "center", gap: 11 },
  editButton: { height: 30, width: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: lunara.surface },
  disabledEditButton: { opacity: 0.55 },
  editDate: { color: lunara.plumDark, fontWeight: "800", fontSize: 13, minWidth: 72, textAlign: "center" },
  footerNote: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
  footerText: { color: lunara.muted, fontSize: 11 },
});
