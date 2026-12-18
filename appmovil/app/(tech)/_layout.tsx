import { Tabs, useRouter } from "expo-router";
import { Image, Pressable, Text, View } from "react-native";
import { colors } from "@/constants/theme";

const logo = require("../../assets/images/logo.png");

function HeaderLogo() {
  return (
    <View style={{ marginLeft: 14 }}>
      <Image
        source={logo}
        style={{ width: 46, height: 38 }}
        resizeMode="contain"
        accessibilityLabel="Triple G"
      />
    </View>
  );
}

function TabBadge({
  code,
  focused,
}: {
  code: string;
  focused: boolean;
}) {
  return (
    <View
      style={{
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: focused ? colors.accent : colors.border,
        backgroundColor: focused ? colors.primary : colors.ice,
      }}
    >
      <Text
        style={{
          fontSize: 9,
          fontWeight: "700",
          letterSpacing: 0.6,
          color: focused ? colors.white : colors.slate,
        }}
      >
        {code}
      </Text>
    </View>
  );
}

export default function TechLayout() {
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.slate,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
        headerStyle: { backgroundColor: colors.white },
        headerTitleStyle: {
          color: colors.primary,
          fontWeight: "600",
        },
        headerLeft: () => <HeaderLogo />,
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Work orders",
          tabBarLabel: "Orders",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="OT" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="schedule"
        options={{
          title: "Schedule",
          tabBarLabel: "Schedule",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="CAL" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="proposals"
        options={{
          title: "Proposals",
          tabBarLabel: "Proposals",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="DOC" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "My profile",
          tabBarLabel: "Profile",
          tabBarIcon: ({ focused }) => (
            <TabBadge code="USR" focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="order/[id]"
        options={{
          title: "Work order details",
          tabBarItemStyle: { display: "none" },
          headerLeft: () => (
            <Pressable
              onPress={() => router.replace("/(tech)")}
              style={{ marginLeft: 14, paddingHorizontal: 8, paddingVertical: 4 }}
            >
              <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 13 }}>
                ← Orders
              </Text>
            </Pressable>
          ),
        }}
      />
    </Tabs>
  );
}
