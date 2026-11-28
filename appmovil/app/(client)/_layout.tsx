import { Tabs } from "expo-router";
import { Image, Text, View } from "react-native";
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

function TabIcon({ label, focused }: { label: string; focused: boolean }) {
  return (
    <Text
      style={{
        fontSize: 10,
        fontWeight: "600",
        color: focused ? colors.accent : colors.slate,
      }}
    >
      {label}
    </Text>
  );
}

export default function ClientLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.slate,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.border,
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
          title: "Mi servicio",
          tabBarIcon: ({ focused }) => (
            <TabIcon label="HOME" focused={focused} />
          ),
          tabBarLabel: "Inicio",
        }}
      />
      <Tabs.Screen
        name="request"
        options={{
          title: "Solicitar",
          tabBarIcon: ({ focused }) => (
            <TabIcon label="REQ" focused={focused} />
          ),
          tabBarLabel: "Solicitar",
        }}
      />
      <Tabs.Screen
        name="garden"
        options={{
          title: "Mi Jardín",
          tabBarIcon: ({ focused }) => (
            <TabIcon label="GARDEN" focused={focused} />
          ),
          tabBarLabel: "Jardín",
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: "Mi plan",
          tabBarIcon: ({ focused }) => (
            <TabIcon label="PLAN" focused={focused} />
          ),
          tabBarLabel: "Plan",
        }}
      />
    </Tabs>
  );
}
