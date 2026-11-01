import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Card, IconBubble, MiniPill, SectionHeading, Wordmark } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";
import { useCycleData } from "@/lib/cycle-data";
import { averageCycleLength, averagePeriodDuration, cycleLengths, formatShortDate, getCycleMetrics, topSymptom } from "@/lib/cycle-utils";

export default function InsightsScreen() {
  const { data } = useCycleData();
  const averageCycle = averageCycleLength(data);
  const averagePeriod = averagePeriodDuration(data);
  const symptom = topSymptom(data);
  const lengths = cycleLengths(data).slice(-6);
  const variation = lengths.length > 1 ? Math.max(...lengths) - Math.min(...lengths) : null;
  const regularityScore = variation === null ? null : Math.max(0, Math.round(100 - variation * 10));
  const regularityTitle = regularityScore === null ? "Still learning" : regularityScore >= 85 ? "Beautifully steady" : regularityScore >= 65 ? "Finding your rhythm" : "A changing rhythm";
  const regularityText = regularityScore === null ? "Record at least two complete cycles to see your personal regularity trend." : variation === 0 ? "Your recorded cycles have the same length so far." : `Your recorded cycles vary by up to ${variation} day${variation === 1 ? "" : "s"}.`;
  const logs = Object.values(data.logs);
  const averageEnergy = logs.length ? logs.reduce((sum, log) => sum + log.energy, 0) / logs.length : null;
  const energyText = averageEnergy === null ? "Log energy to see a trend" : `${averageEnergy.toFixed(1)} / 5 average energy across ${logs.length} check-in${logs.length === 1 ? "" : "s"}`;
  const metrics = getCycleMetrics(data);
  const minLength = lengths.length ? Math.min(...lengths) : 0;
  const maxLength = lengths.length ? Math.max(...lengths) : 0;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}><Wordmark compact /><Text style={styles.headerTitle}>Insights</Text><View style={styles.headerSpacer} /></View>
        <Text style={styles.intro}>Small patterns, made visible.</Text>

        <Card style={styles.heroCard}>
          <View style={styles.heroTop}><View><Text style={styles.heroEyebrow}>CYCLE REGULARITY</Text><Text style={styles.heroTitle}>{regularityTitle}</Text></View><View style={styles.scoreCircle}><Text style={styles.score}>{regularityScore ?? "—"}</Text><Text style={styles.scoreLabel}>{regularityScore === null ? "learn" : "score"}</Text></View></View>
          <Text style={styles.heroText}>{regularityText}</Text>
          {lengths.length ? <View style={styles.bars}>{lengths.map((length, index) => <View style={styles.barColumn} key={`${length}-${index}`}><View style={[styles.bar, { height: maxLength === minLength ? 48 : 24 + ((length - minLength) / (maxLength - minLength)) * 46 }, index === lengths.length - 1 && styles.barCurrent]} /><Text style={styles.barLabel}>{length}d</Text></View>)}</View> : <View style={styles.emptyTrend}><Ionicons name="analytics-outline" size={17} color="#EFC9D8" /><Text style={styles.emptyTrendText}>Your cycle-length trend will appear here.</Text></View>}
        </Card>

        <SectionHeading eyebrow="Your averages" title="Your cycle profile" />
        <View style={styles.metricsRow}>
          <Card style={styles.metricCard}><IconBubble name="repeat-outline" tone="blush" size={18} /><Text style={styles.metricNumber}>{averageCycle}</Text><Text style={styles.metricUnit}>days</Text><Text style={styles.metricLabel}>{data.cycles.length > 1 ? "Average cycle" : "Cycle setting"}</Text></Card>
          <Card style={styles.metricCard}><IconBubble name="water-outline" tone="gold" size={18} /><Text style={styles.metricNumber}>{averagePeriod}</Text><Text style={styles.metricUnit}>days</Text><Text style={styles.metricLabel}>{data.cycles.length ? "Average period" : "Period setting"}</Text></Card>
        </View>

        <SectionHeading eyebrow="What’s repeating" title="Body patterns" />
        <Card style={styles.patternCard}>
          <View style={styles.patternHeader}><IconBubble name="sparkles-outline" tone="gold" /><View style={styles.patternCopy}><Text style={styles.patternTitle}>{symptom === "No patterns yet" ? "Keep checking in" : `${symptom} appears most often`}</Text><Text style={styles.patternMeta}>{logs.length ? "Based on your private daily logs" : "Your first check-ins will build this view"}</Text></View></View>
          <View style={styles.patternRule} />
          <View style={styles.patternLine}><Text style={styles.patternLabel}>Most noticed</Text><MiniPill label={symptom} selected={symptom !== "No patterns yet"} /></View>
          <View style={styles.patternLine}><Text style={styles.patternLabel}>Energy trend</Text><Text style={styles.patternValue}>{energyText}</Text></View>
        </Card>

        <SectionHeading eyebrow="Looking ahead" title="The next 30 days" />
        <Card style={styles.aheadCard}>
          {metrics.hasCycle ? <><View style={styles.aheadItem}><View style={[styles.aheadPoint, { backgroundColor: lunara.sage }]} /><View style={styles.aheadCopy}><Text style={styles.aheadTitle}>Fertile window</Text><Text style={styles.aheadMeta}>Estimated from your cycle length</Text></View><Text style={styles.aheadDate}>{formatShortDate(metrics.fertileStart)}</Text></View><View style={styles.aheadLine} /><View style={styles.aheadItem}><View style={[styles.aheadPoint, { backgroundColor: lunara.plum }]} /><View style={styles.aheadCopy}><Text style={styles.aheadTitle}>Period forecast</Text><Text style={styles.aheadMeta}>Built from your recorded period start</Text></View><Text style={styles.aheadDate}>{formatShortDate(metrics.nextPeriod)}</Text></View></> : <View style={styles.emptyForecast}><IconBubble name="calendar-outline" tone="blush" /><View style={styles.aheadCopy}><Text style={styles.aheadTitle}>Add a period to unlock forecasts</Text><Text style={styles.aheadMeta}>Your calendar keeps the dates needed for personal estimates.</Text></View></View>}
        </Card>

        <View style={styles.disclaimer}><Ionicons name="information-circle-outline" size={15} color={lunara.muted} /><Text style={styles.disclaimerText}>Insights reflect your entries and are not medical advice.</Text></View>
        <View style={{ height: 28 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: lunara.canvas }, content: { paddingHorizontal: 20, paddingTop: 13 }, header: { height: 28, flexDirection: "row", alignItems: "center" }, headerTitle: { flex: 1, textAlign: "center", color: lunara.ink, fontFamily: lunara.serif, fontSize: 20 }, headerSpacer: { width: 23 }, intro: { color: lunara.muted, marginTop: 17, fontSize: 14, marginBottom: 20 }, heroCard: { backgroundColor: lunara.plum, marginBottom: 27, overflow: "hidden" }, heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, heroEyebrow: { color: "#EEC8D8", fontSize: 10, letterSpacing: 1.2, fontWeight: "800" }, heroTitle: { color: "white", fontFamily: lunara.serif, fontSize: 25, marginTop: 5 }, scoreCircle: { height: 57, width: 57, borderRadius: 29, backgroundColor: "#A84B73", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#C57094" }, score: { color: "white", fontFamily: lunara.serif, fontSize: 20, lineHeight: 21 }, scoreLabel: { color: "#F1CDDA", fontSize: 9, fontWeight: "700" }, heroText: { color: "#F5DFE7", fontSize: 13, lineHeight: 19, marginTop: 18, maxWidth: "88%" }, bars: { height: 85, flexDirection: "row", alignItems: "flex-end", gap: 15, marginTop: 17 }, barColumn: { alignItems: "center", gap: 5 }, bar: { width: 21, minHeight: 20, borderRadius: 9, backgroundColor: "#C87596" }, barCurrent: { backgroundColor: "#FFF6F9" }, barLabel: { color: "#EDC8D7", fontSize: 9, fontWeight: "700" }, emptyTrend: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 19, paddingVertical: 14 }, emptyTrendText: { color: "#F0CEDC", fontSize: 12 }, metricsRow: { flexDirection: "row", gap: 11, marginBottom: 27 }, metricCard: { flex: 1, padding: 15 }, metricNumber: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 29, marginTop: 13, lineHeight: 31 }, metricUnit: { color: lunara.plum, fontSize: 11, fontWeight: "800", marginTop: 1 }, metricLabel: { color: lunara.muted, fontSize: 11, marginTop: 7 }, patternCard: { marginBottom: 27 }, patternHeader: { flexDirection: "row", alignItems: "center", gap: 11 }, patternCopy: { flex: 1 }, patternTitle: { color: lunara.ink, fontSize: 15, fontWeight: "800" }, patternMeta: { color: lunara.muted, fontSize: 11, marginTop: 3 }, patternRule: { height: StyleSheet.hairlineWidth, backgroundColor: lunara.line, marginVertical: 14 }, patternLine: { minHeight: 31, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }, patternLabel: { color: lunara.muted, fontSize: 12 }, patternValue: { color: lunara.plum, fontSize: 12, fontWeight: "800", textAlign: "right", flex: 1 }, aheadCard: { paddingVertical: 4 }, aheadItem: { minHeight: 63, flexDirection: "row", alignItems: "center", gap: 10 }, aheadPoint: { width: 10, height: 10, borderRadius: 5 }, aheadCopy: { flex: 1 }, aheadTitle: { color: lunara.ink, fontSize: 14, fontWeight: "800" }, aheadMeta: { color: lunara.muted, fontSize: 11, marginTop: 3 }, aheadDate: { color: lunara.plum, fontSize: 12, fontWeight: "800" }, aheadLine: { height: StyleSheet.hairlineWidth, backgroundColor: lunara.line, marginLeft: 20 }, emptyForecast: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 11 }, disclaimer: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 4, marginTop: 15 }, disclaimerText: { flex: 1, color: lunara.muted, fontSize: 11, lineHeight: 15 },
});
