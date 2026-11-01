import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { CycleRing } from "@/components/lunara/cycle-ring";
import { Card, IconBubble, MiniPill, SectionHeading, Wordmark } from "@/components/lunara/primitives";
import { lunara } from "@/constants/lunara";
import { useCycleData } from "@/lib/cycle-data";
import { formatLongDate, formatShortDate, getCycleMetrics } from "@/lib/cycle-utils";

export default function TodayScreen() {
  const { data, ready } = useCycleData();
  const didRedirectToOnboarding = useRef(false);
  const metrics = getCycleMetrics(data);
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
          <Text style={styles.emptyCycleTitle}>Add your last period to begin</Text>
          <Text style={styles.emptyCycleText}>Choose the first day on your calendar and Lunara will start shaping your forecasts.</Text>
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
          <View style={styles.windowIcon}><Ionicons name="leaf-outline" color="#567059" size={19} /></View>
          <View style={styles.windowCopy}>
            <Text style={styles.windowEyebrow}>YOUR NEXT WINDOW</Text>
            <Text style={styles.windowTitle}>Fertile days begin {formatShortDate(metrics.fertileStart)}</Text>
            <Text style={styles.windowSubtitle}>Estimated from your current cycle pattern.</Text>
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
  safe: { flex: 1, backgroundColor: lunara.canvas },
  content: { paddingHorizontal: 20, paddingTop: 12 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  avatar: { height: 38, width: 38, borderRadius: 19, backgroundColor: "#F1DCE6", borderWidth: 1, borderColor: "#E7C8D5", alignItems: "center", justifyContent: "center" },
  avatarText: { color: lunara.plum, fontSize: 16, fontFamily: lunara.serif, fontWeight: "700" },
  welcomeBlock: { marginTop: 26, marginBottom: 20 },
  kicker: { color: lunara.rose, fontSize: 11, letterSpacing: 1.15, fontWeight: "800", textTransform: "uppercase", marginBottom: 6 },
  welcome: { color: lunara.ink, fontSize: 28, lineHeight: 34, fontFamily: lunara.serif },
  welcomeSub: { color: lunara.muted, fontSize: 14, marginTop: 6, lineHeight: 20 },
  heroCard: { paddingTop: 16, paddingBottom: 17, borderWidth: 1, borderColor: "#F5EDF0" },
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
  quickRow: { flexDirection: "row", gap: 9, marginBottom: 25 },
  quickItem: { flex: 1, backgroundColor: lunara.surface, borderRadius: 20, paddingVertical: 12, alignItems: "center", gap: 6, shadowColor: "#4B2838", shadowOpacity: 0.04, shadowRadius: 12, elevation: 1 },
  quickText: { color: lunara.ink, fontSize: 12, fontWeight: "800" },
  windowCard: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: "#F4F8F3", marginBottom: 27 },
  windowIcon: { height: 42, width: 42, borderRadius: 21, backgroundColor: "#E3EEE0", alignItems: "center", justifyContent: "center" },
  windowCopy: { flex: 1 },
  windowEyebrow: { color: "#66806A", fontWeight: "800", fontSize: 10, letterSpacing: 1 },
  windowTitle: { color: lunara.ink, fontSize: 15, fontWeight: "800", marginTop: 3 },
  windowSubtitle: { color: lunara.muted, fontSize: 12, marginTop: 3 },
  noteCard: { backgroundColor: lunara.plum, overflow: "hidden" },
  noteQuote: { color: "#FFF9FB", fontFamily: lunara.serif, fontSize: 18, lineHeight: 26 },
  noteFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18 },
  noteFooterText: { color: "#EBC6D6", fontSize: 11, fontWeight: "600" },
  bottomSpace: { height: 28 },
  loadingState: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { color: lunara.muted, fontSize: 13 },
  emptyCycleCard: { alignItems: "flex-start", marginBottom: 26, padding: 20 },
  emptyCycleTitle: { color: lunara.ink, fontFamily: lunara.serif, fontSize: 23, marginTop: 16 },
  emptyCycleText: { color: lunara.muted, fontSize: 13, lineHeight: 19, marginTop: 7, maxWidth: 295 },
  emptyCycleAction: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 16, backgroundColor: lunara.blushSoft, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 14 },
  emptyCycleActionText: { color: lunara.plum, fontSize: 13, fontWeight: "800" },
});
