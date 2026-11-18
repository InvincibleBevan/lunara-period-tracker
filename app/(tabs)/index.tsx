import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { CycleRing } from "@/components/lunara/cycle-ring";
import { Card, IconBubble, MiniPill, pageStyles, SectionHeading, Wordmark } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";
import { useCycleData } from "@/lib/cycle-data";
import { formatLongDate, formatShortDate, getCycleMetrics } from "@/lib/cycle-utils";

export default function TodayScreen() {
  const { data, ready } = useCycleData();
  const didRedirectToOnboarding = useRef(false);
  const metrics = getCycleMetrics(data);
  const hasFutureOnlyCycle = !metrics.hasCycle && data.cycles.length > 0;
  const firstName = data.profile.discreetMode ? "there" : data.profile.firstName;
  const quickLogs = [
    { label: "Mood", icon: "happy-outline" as const, tone: "blush" as const },
    { label: "Symptoms", icon: "pulse-outline" as const, tone: "gold" as const },
    { label: "Flow", icon: "water-outline" as const, tone: "sage" as const },
  ];

  useEffect(() => {
    if (ready && !data.profile.onboarded && !didRedirectToOnboarding.current) {
      didRedirectToOnboarding.current = true;
      router.replace("/onboarding");
    }
  }, [data.profile.onboarded, ready]);

  if (!ready || !data.profile.onboarded) {
    return <SafeAreaView style={styles.safe} edges={["top"]}><View style={styles.loadingState}><Wordmark /><Text style={styles.loadingText}>Preparing your private space…</Text></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Wordmark />
          <TouchableOpacity onPress={() => router.push("/(tabs)/profile")} style={styles.avatar} accessibilityLabel="Open your profile">
            <Text style={styles.avatarText}>{data.profile.discreetMode ? "•" : firstName.slice(0, 1)}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.welcomeBlock}>
          <Text style={styles.kicker}>{formatLongDate(new Date())}</Text>
          <Text style={styles.welcome}>Good evening, {firstName}.</Text>
          <Text style={styles.welcomeSub}>A soft place to notice what your body is telling you.</Text>
        </View>

        {metrics.hasCycle ? <Card style={styles.heroCard}>
          <View style={styles.heroTopline}>
            <View style={styles.phasePill}><View style={styles.phaseDot} /><Text style={styles.phaseText}>{metrics.phase} phase</Text></View>
            <Text style={styles.cycleOf}>of {data.profile.cycleLength} days</Text>
          </View>
          <View style={styles.ringArea}>
            <CycleRing day={metrics.day} cycleLength={data.profile.cycleLength} phase={metrics.phase} />
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.estimateRow}>
            <View>
              <Text style={styles.estimateLabel}>NEXT PERIOD</Text>
              <Text style={styles.estimateValue}>{formatShortDate(metrics.nextPeriod)}</Text>
            </View>
            <View style={styles.estimateRight}>
              <Text style={styles.estimateCountdown}>{metrics.daysUntilPeriod}</Text>
              <Text style={styles.estimateLabel}>DAYS AWAY</Text>
            </View>
          </View>
        </Card> : <Card style={styles.emptyCycleCard}>
          <IconBubble name="calendar-outline" tone="plum" />
          <Text style={styles.emptyCycleTitle}>{hasFutureOnlyCycle ? "Your saved period date is in the future" : "Add your last period to begin"}</Text>
          <Text style={styles.emptyCycleText}>{hasFutureOnlyCycle ? "Lunara skips future period dates in today’s estimate. Open your calendar, choose the actual first day (today or earlier), then Add." : "Choose the first day on your calendar and Lunara will start shaping your forecasts."}</Text>
          <TouchableOpacity onPress={() => router.push("/(tabs)/calendar")} style={styles.emptyCycleAction}><Text style={styles.emptyCycleActionText}>Open calendar</Text><Ionicons name="arrow-forward" size={16} color={lunara.plum} /></TouchableOpacity>
        </Card>}

        <SectionHeading eyebrow="A small check-in" title="How are you feeling?" action="See all" onAction={() => router.push("/(tabs)/log")} />
        <View style={styles.quickRow}>
          {quickLogs.map((item) => (
            <TouchableOpacity key={item.label} onPress={() => router.push("/(tabs)/log")} style={styles.quickItem} activeOpacity={0.83}>
              <IconBubble name={item.icon} tone={item.tone} />
              <Text style={styles.quickText}>{item.label}</Text>
              <Ionicons name="add" size={15} color={lunara.plum} />
            </TouchableOpacity>
          ))}
        </View>

        {metrics.hasCycle ? <Card style={styles.windowCard}>
          <View style={styles.windowIcon}><Ionicons name="calendar-outline" color={lunara.plum} size={19} /></View>
          <View style={styles.windowCopy}>
            <Text style={styles.windowEyebrow}>NEXT PERIOD</Text>
            <Text style={styles.windowTitle}>Expected {formatShortDate(metrics.nextPeriod)}</Text>
            <Text style={styles.windowSubtitle}>{metrics.daysUntilPeriod === 0 ? "Estimated today" : `${metrics.daysUntilPeriod} ${metrics.daysUntilPeriod === 1 ? "day" : "days"} away · Estimated from your cycle.`}</Text>
          </View>
        </Card> : null}

        <SectionHeading eyebrow="Cycle note" title="A gentle reminder" />
        <Card style={styles.noteCard}>
          <Text style={styles.noteQuote}>“Patterns take a few cycles to reveal themselves. Every small check-in is useful.”</Text>
          <View style={styles.noteFooter}><MiniPill label="Private by design" /><Text style={styles.noteFooterText}>Stored on this device</Text></View>
        </Card>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: pageStyles.safe,
  content: pageStyles.content,
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  avatar: { height: 38, width: 38, borderRadius: 19, backgroundColor: lunara.blush, borderWidth: 1, borderColor: lunara.predicted, alignItems: "center", justifyContent: "center" },
  avatarText: { color: lunara.plum, fontSize: 16, fontFamily: lunara.serif, fontWeight: "700" },
  welcomeBlock: { marginTop: lunara.spacing.xl, marginBottom: lunara.spacing.lg },
  kicker: { color: lunara.plum, fontSize: lunara.type.caption, letterSpacing: 1.15, fontWeight: "800", textTransform: "uppercase", marginBottom: 6 },
  welcome: { color: lunara.ink, fontSize: lunara.type.display, lineHeight: lunara.type.displayLine, fontFamily: lunara.serif },
  welcomeSub: { color: lunara.muted, fontSize: lunara.type.body, marginTop: 6, lineHeight: 20 },
  heroCard: { paddingTop: 16, paddingBottom: 17, borderWidth: 1, borderColor: lunara.borderSoft },
  heroTopline: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  phasePill: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: lunara.blushSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  phaseDot: { height: 7, width: 7, borderRadius: 4, backgroundColor: lunara.plum },
  phaseText: { color: lunara.plum, fontWeight: "800", fontSize: 12 },
  cycleOf: { color: lunara.muted, fontSize: 12, fontWeight: "600" },
  ringArea: { alignItems: "center", marginVertical: 3 },
  heroDivider: { height: StyleSheet.hairlineWidth, backgroundColor: lunara.line, marginBottom: 14 },
  estimateRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  estimateLabel: { color: lunara.muted, fontSize: 10, fontWeight: "800", letterSpacing: 1.05 },
  estimateValue: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 21, marginTop: 4 },
  estimateRight: { alignItems: "flex-end" },
  estimateCountdown: { color: lunara.plum, fontFamily: lunara.serif, fontSize: 26, lineHeight: 28 },
  quickRow: { flexDirection: "row", gap: 9, marginBottom: lunara.spacing.section },
  quickItem: { flex: 1, backgroundColor: lunara.surface, borderRadius: 20, paddingVertical: 12, alignItems: "center", gap: 6, shadowColor: lunara.plumDark, shadowOpacity: 0.04, shadowRadius: 12, elevation: 1 },
  quickText: { color: lunara.ink, fontSize: 12, fontWeight: "800" },
  windowCard: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: lunara.surfaceTint, marginBottom: lunara.spacing.section },
  windowIcon: { height: 42, width: 42, borderRadius: 21, backgroundColor: lunara.blush, alignItems: "center", justifyContent: "center" },
  windowCopy: { flex: 1 },
  windowEyebrow: { color: lunara.plum, fontWeight: "800", fontSize: lunara.type.label, letterSpacing: 1 },
  windowTitle: { color: lunara.ink, fontSize: 15, fontWeight: "800", marginTop: 3 },
  windowSubtitle: { color: lunara.muted, fontSize: 12, marginTop: 3 },
  noteCard: { backgroundColor: lunara.plum, overflow: "hidden" },
  noteQuote: { color: lunara.onPlum, fontFamily: lunara.serif, fontSize: 18, lineHeight: 26 },
  noteFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18 },
  noteFooterText: { color: lunara.onPlumMuted, fontSize: lunara.type.caption, fontWeight: "600" },
  bottomSpace: { height: 28 },
  loadingState: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { color: lunara.muted, fontSize: 13 },
  emptyCycleCard: { alignItems: "flex-start", marginBottom: lunara.spacing.section, padding: 20 },
  emptyCycleTitle: { color: lunara.ink, fontFamily: lunara.serif, fontSize: lunara.type.sectionTitle, marginTop: 16 },
  emptyCycleText: { color: lunara.muted, fontSize: 13, lineHeight: 19, marginTop: 7, maxWidth: 295 },
  emptyCycleAction: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 16, backgroundColor: lunara.blushSoft, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 14 },
  emptyCycleActionText: { color: lunara.plum, fontSize: 13, fontWeight: "800" },
});
