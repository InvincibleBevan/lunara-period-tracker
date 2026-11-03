import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HapticTab } from "@/components/haptic-tab";
import { lunara } from "@/constants/lunara";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Platform.OS === "web" ? 11 : Math.max(insets.bottom, 8);
  const tabBarHeight = 58 + bottomPadding;

  const icon = (name: keyof typeof Ionicons.glyphMap) => function LunaraTabIcon({ color }: { color: ColorValue }) {
    return <Ionicons size={21} name={name} color={color as string} />;
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: lunara.plum,
        tabBarInactiveTintColor: lunara.muted,
        tabBarButton: HapticTab,
        tabBarLabelStyle: { fontSize: lunara.type.label, fontWeight: "700", marginTop: 1 },
        tabBarStyle: {
          paddingTop: 7,
          paddingBottom: bottomPadding,
          height: tabBarHeight,
          backgroundColor: lunara.surface,
          borderTopColor: lunara.line,
          borderTopWidth: 0.7,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: icon("home-outline") }} />
      <Tabs.Screen name="calendar" options={{ title: "Calendar", tabBarIcon: icon("calendar-outline") }} />
      <Tabs.Screen name="log" options={{ title: "Log", tabBarIcon: icon("add-circle-outline") }} />
      <Tabs.Screen name="insights" options={{ title: "Trends", tabBarIcon: icon("stats-chart-outline") }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: icon("person-outline") }} />
    </Tabs>
  );
}
