import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";

import { lunara } from "@/constants/lunara";

type IconName = keyof typeof Ionicons.glyphMap;
const CHEVRON_COLOR = lunara.mutedLight;

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.wordmarkWrap}>
      <View style={styles.wordmarkMark}><View style={styles.wordmarkCut} /></View>
      {!compact && <Text style={styles.wordmark}>LUNARA</Text>}
    </View>
  );
}

export function SectionHeading({ eyebrow, title, action, onAction }: { eyebrow?: string; title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeading}>
      <View>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action ? <TouchableOpacity onPress={onAction} hitSlop={8}><Text style={styles.textAction}>{action}</Text></TouchableOpacity> : null}
    </View>
  );
}

export function IconBubble({ name, tone = "blush", size = 20 }: { name: IconName; tone?: "blush" | "sage" | "gold" | "plum"; size?: number }) {
  const colors = {
    blush: [lunara.blush, lunara.plum],
    sage: [lunara.sageSoft, lunara.sageDark],
    gold: [lunara.goldSoft, lunara.goldDark],
    plum: [lunara.plum, lunara.surface],
  } as const;
  const [backgroundColor, color] = colors[tone];
  return <View style={[styles.iconBubble, { backgroundColor }]}><Ionicons name={name} size={size} color={color} /></View>;
}

export function PrimaryButton({ label, onPress, icon, subtle = false, disabled = false }: { label: string; onPress: () => void; icon?: IconName; subtle?: boolean; disabled?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.86} disabled={disabled} accessibilityState={{ disabled }} style={[styles.primaryButton, subtle && styles.subtleButton, disabled && styles.disabledButton]}>
      {icon ? <Ionicons name={icon} size={17} color={subtle ? lunara.plum : "white"} /> : null}
      <Text style={[styles.primaryButtonText, subtle && styles.subtleButtonText]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function MiniPill({ label, selected, onPress, color = lunara.plum }: { label: string; selected?: boolean; onPress?: () => void; color?: string }) {
  const body = <Text style={[styles.miniPillText, selected && { color: "white" }]}>{label}</Text>;
  if (!onPress) return <View style={[styles.miniPill, selected && { backgroundColor: color, borderColor: color }]}>{body}</View>;
  return <TouchableOpacity activeOpacity={0.82} onPress={onPress} style={[styles.miniPill, selected && { backgroundColor: color, borderColor: color }]}>{body}</TouchableOpacity>;
}

export function ToggleRow({ icon, title, subtitle, value, onValueChange, last = false }: { icon: IconName; title: string; subtitle?: string; value: boolean; onValueChange: (value: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.toggleRow, !last && styles.divider]}>
      <IconBubble name={icon} tone="blush" size={18} />
      <View style={styles.toggleCopy}>
        <Text style={styles.toggleTitle}>{title}</Text>
        {subtitle ? <Text style={styles.toggleSubtitle}>{subtitle}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} trackColor={{ false: lunara.line, true: lunara.roseLift }} thumbColor={value ? lunara.plum : lunara.surface} />
    </View>
  );
}

export function ListRow({ icon, title, subtitle, onPress, last = false, right }: { icon: IconName; title: string; subtitle?: string; onPress?: () => void; last?: boolean; right?: ReactNode }) {
  return (
    <TouchableOpacity activeOpacity={onPress ? 0.75 : 1} onPress={onPress} disabled={!onPress} style={[styles.listRow, !last && styles.divider]}>
      <IconBubble name={icon} tone="blush" size={18} />
      <View style={styles.toggleCopy}>
        <Text style={styles.toggleTitle}>{title}</Text>
        {subtitle ? <Text style={styles.toggleSubtitle}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={CHEVRON_COLOR} /> : null)}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: lunara.surface, borderRadius: lunara.radii.card, padding: 18, shadowColor: lunara.plumDark, shadowOpacity: 0.07, shadowOffset: { width: 0, height: 9 }, shadowRadius: 22, elevation: 2 },
  wordmarkWrap: { flexDirection: "row", alignItems: "center", gap: 8 },
  wordmarkMark: { width: 23, height: 23, borderRadius: 13, backgroundColor: lunara.plum, overflow: "hidden" },
  wordmarkCut: { position: "absolute", width: 21, height: 21, borderRadius: 11, backgroundColor: lunara.canvas, top: -5, right: -4 },
  wordmark: { fontFamily: lunara.serif, color: lunara.plumDark, fontSize: 15, letterSpacing: 3.2, fontWeight: "700" },
  sectionHeading: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: lunara.spacing.sm },
  eyebrow: { color: lunara.plum, fontSize: lunara.type.caption, fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 3 },
  sectionTitle: { color: lunara.ink, fontFamily: lunara.serif, fontSize: lunara.type.sectionTitle, lineHeight: lunara.type.sectionTitleLine },
  textAction: { color: lunara.plum, fontSize: 13, fontWeight: "700", paddingBottom: 3 },
  iconBubble: { height: 38, width: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  primaryButton: { minHeight: 47, borderRadius: lunara.radii.control, paddingHorizontal: 17, backgroundColor: lunara.plum, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  subtleButton: { backgroundColor: lunara.blushSoft, borderWidth: 1, borderColor: lunara.predicted },
  disabledButton: { opacity: 0.48 },
  primaryButtonText: { color: "white", fontWeight: "800", fontSize: 14 },
  subtleButtonText: { color: lunara.plum },
  miniPill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: lunara.line, backgroundColor: lunara.surface },
  miniPillText: { color: lunara.muted, fontSize: 12, fontWeight: "700" },
  toggleRow: { minHeight: 66, paddingVertical: 11, flexDirection: "row", alignItems: "center", gap: 11 },
  listRow: { minHeight: 66, paddingVertical: 11, flexDirection: "row", alignItems: "center", gap: 11 },
  divider: { borderBottomColor: lunara.line, borderBottomWidth: StyleSheet.hairlineWidth },
  toggleCopy: { flex: 1 },
  toggleTitle: { color: lunara.ink, fontSize: 14, fontWeight: "700" },
  toggleSubtitle: { color: lunara.muted, fontSize: 12, lineHeight: 16, marginTop: 2 },
});

export const pageStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: lunara.canvas },
  content: { paddingHorizontal: lunara.spacing.page, paddingTop: lunara.spacing.pageTop },
  header: { height: 32, flexDirection: "row", alignItems: "center" },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: lunara.ink,
    fontFamily: lunara.serif,
    fontSize: lunara.type.pageTitle,
    lineHeight: lunara.type.pageTitleLine,
  },
  headerSpacer: { width: 23 },
  intro: {
    color: lunara.muted,
    marginTop: lunara.spacing.md,
    fontSize: lunara.type.body,
    lineHeight: 20,
    marginBottom: lunara.spacing.lg,
  },
});
